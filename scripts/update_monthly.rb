# 每月房价数据更新脚本
# 放置位置：仓库里的 scripts/update_monthly.rb
#
# 作用：读取 realestate.com.au 旗下 PropTrack 的 Home Price Index（每月初发布上个月的数据），
#       1) 把各城市的数据写入 data/monthly.csv（已有的月份会被覆盖，没有的会新增）
#       2) 把"年度涨幅"的完整月度历史写入 data/annual_growth.csv（每次整份重写）
#
# 两个来源：
#   A. PropTrack 网页 (https://www.proptrack.com.au/home-price-index/) 嵌入的 4 个图表。
#      2026-11 起这几个图表不再更新（停在 2026-10），但年度涨幅的历史（2015 年起）还是从这里来。
#   B. realestate.com.au 每月的房价报告文章（2026-12-06 加入），例如
#      https://www.realestate.com.au/insights/realestate-com-au-home-price-report-november-2026/
#      文章里嵌入的 Flourish 故事（story）里有三张表：全部住宅 / 独立屋 / 公寓。
#      只有我们的数据落后时才去读（每月一两次请求）；文章还没发布时网站回 404，明天再试。
# 每月 7 号以后还没有上个月的数据，本步骤算失败（连续失败 3 天，首页显示提醒、GitHub 发邮件），
# 但已经读到的数据照样保存。
#
# 不需要安装任何东西，GitHub Actions 自带 Ruby。（也要能在 Ruby 2.6 上运行）

require "net/http"
require "openssl"
require "json"
require "uri"
require "date"

# A. PropTrack 页面里 4 个图表的编号（Flourish 图表）
CHARTS = {
  "growth"   => 9981590,  # 各首府城市年度涨幅，按月，2015 年至今
  "dwelling" => 9981562,  # 全部住宅：月度涨幅 / 年度涨幅 / 中位价
  "house"    => 9981587,  # 独立屋
  "unit"     => 9981583   # 公寓
}

# B. 每月房价报告文章，和文章里三张表的名字（例如 "November 2026 Home price growth by GCCSA for dwellings"）
REPORT_URL  = "https://www.realestate.com.au/insights/realestate-com-au-home-price-report-%s-%d/"
REPORT_LIST = "https://www.realestate.com.au/insights/"
TABLE_TYPES = { "dwellings" => "dwelling", "houses" => "house", "units" => "unit" }

# PropTrack 表格里的名称 → 我们 CSV 里用的名称
REGIONS = {
  "Perth" => "Perth", "Sydney" => "Sydney", "Melbourne" => "Melbourne",
  "Brisbane" => "Brisbane", "Adelaide" => "Adelaide", "Hobart" => "Hobart",
  "Darwin" => "Darwin", "ACT" => "Canberra", "Canberra" => "Canberra",
  "Capital Cities" => "Capital cities", "National" => "National"
}

MONTHLY_FILE = "data/monthly.csv"
GROWTH_FILE  = "data/annual_growth.csv"
HEADER = "month,region,type,median,monthly_pct,annual_pct"
GRACE_DAYS = 7   # 每月几号以后还没有上个月的数据就算失败

# 下载一个网页：成功返回内容；404 / 410（还没发布、不存在）返回 nil；
# 被挡住（403 / 429 等）立即报错，不重试、不绕过；网络问题和 5xx 隔 5 秒重试，最多 5 次
def download(url)
  uri = URI(url)
  last = nil
  5.times do
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 30, read_timeout: 60) do |http|
        http.get(uri.request_uri, "User-Agent" => "Mozilla/5.0")
      end
      case res
      when Net::HTTPSuccess then return res.body.force_encoding("UTF-8").scrub
      when Net::HTTPRedirection
        uri = URI.join(uri.to_s, res["location"])
        next
      when Net::HTTPNotFound, Net::HTTPGone then return nil
      when Net::HTTPClientError then raise "网站拒绝了请求（#{res.code}）：#{url}"
      end
      last = "HTTP #{res.code}"
    rescue Timeout::Error, SystemCallError, IOError, OpenSSL::SSL::SSLError, SocketError => e
      last = e.class.name
    end
    sleep 5
  end
  raise "下载失败（#{last}）：#{url}"
end

# 网页源码里有一行 "_Flourish_data = {...}," ，把这段 JSON 取出来
def extract(html, name)
  line = html[/^\s*(?:var )?#{name} = (\{.*\})[,;]?\s*$/, 1]
  raise "页面格式变了：找不到 #{name}" unless line
  JSON.parse(line)
end

# 从 text 的第 i 个字节（"{" 或 "["）开始，找到配对的括号，返回这一段（会跳过引号里的字符）
def balanced(text, i)
  s = text.b
  depth = 0
  in_str = esc = false
  (i...s.bytesize).each do |j|
    c = s.getbyte(j)
    if in_str
      if esc then esc = false
      elsif c == 92 then esc = true     # \
      elsif c == 34 then in_str = false # "
      end
    elsif c == 34 then in_str = true
    elsif c == 123 || c == 91 then depth += 1   # { [
    elsif c == 125 || c == 93                   # } ]
      depth -= 1
      return s.byteslice(i, j - i + 1).force_encoding("UTF-8") if depth.zero?
    end
  end
  nil
end

# 匹配结束处的字节位置（Ruby 2.6 没有 MatchData#byteoffset）
def byte_end(md)
  md.pre_match.bytesize + md[0].bytesize
end

def pct(text)
  Float(text.to_s.strip.delete("%+"))
end

def next_month(month)
  y, m = month.split("-").map(&:to_i)
  (Date.new(y, m, 1) >> 1).strftime("%Y-%m")
end

# 一张表（每行 [名称, 月度变化, 年度变化, 中位价]）→ 我们的 10 行
def table_rows(month, type, table)
  rows = []
  table.each do |r|
    name, monthly, annual, median = r["columns"]
    region = REGIONS[name.to_s.delete("*").strip]
    next unless region
    value = Integer(median.to_s.delete("$, "))
    raise "中位价不合理：#{name} #{median}" unless value.between?(100_000, 5_000_000)
    rows << [month, region, type, value, pct(monthly), pct(annual)]
  end
  rows
end

# ---------- A. PropTrack 网页的 4 个图表 ----------
def read_charts
  html   = download("https://flo.uri.sh/visualisation/#{CHARTS['growth']}/embed") or raise "图表 #{CHARTS['growth']} 不见了"
  cities = extract(html, "_Flourish_data_column_names")["data"]["value"]
  growth = extract(html, "_Flourish_data")["data"].map do |r|
    _d, m, y = r["label"].split("/").map(&:to_i)        # 例如 "01/10/2026" = 2026 年 10 月
    [format("%04d-%02d", y, m), r["value"].map { |v| pct(v) }]
  end
  growth.sort_by!(&:first)
  raise "年度涨幅数据太少" if growth.size < 100 || !cities.include?("Perth")
  month, values = growth.last

  rows = []
  %w[dwelling house unit].each do |type|
    page = download("https://flo.uri.sh/visualisation/#{CHARTS[type]}/embed") or raise "图表 #{CHARTS[type]} 不见了"
    rows.concat(table_rows(month, type, extract(page, "_Flourish_data")["rows"]))
  end
  raise "表格里城市不全" unless rows.size == 30

  # 安全检查：表格和年度涨幅图必须是同一个月的数据（用 Perth 的年度涨幅核对）
  perth_table = rows.find { |r| r[1] == "Perth" && r[2] == "dwelling" }[5]
  perth_chart = values[cities.index("Perth")]
  if (perth_table - perth_chart).abs > 0.05
    raise "表格(#{perth_table}%)和走势图(#{perth_chart}%)不是同一个月的数据"
  end
  { month: month, cities: cities, growth: growth, rows: rows }
end

# ---------- B. realestate.com.au 每月的房价报告文章 ----------
# 返回这个月的 30 行；文章还没发布返回 nil
def report_rows(month)
  y, m = month.split("-").map(&:to_i)
  mname = Date::MONTHNAMES[m]
  html = download(format(REPORT_URL, mname.downcase, y))
  unless html
    # 万一文章网址的写法变了：在报告目录页里找这个月的房价报告
    list = download(REPORT_LIST) || ""
    path = list[%r{/insights/[a-z0-9-]*home-price-report[a-z0-9-]*-#{mname.downcase}-#{y}[a-z0-9-]*/?}]
    html = path && download(URI.join(REPORT_LIST, path).to_s)
  end
  return nil unless html

  # 文章里的 Flourish 故事：data-src="story/3871640?…" 或 public.flourish.studio/story/3871640/…
  stories = html.scan(%r{(?:flourish\.studio|data-src=\\?")(?:/|\\u002F)?story(?:/|\\u002F)(\d+)}).flatten.uniq
  raise "#{mname} #{y} 的报告里找不到图表" if stories.empty?
  tables = {}
  stories.each do |id|
    page = download("https://flo.uri.sh/story/#{id}/embed") or next
    names = {}
    page.to_enum(:scan, /new Flourish\.Visualisation\((\d+),\s*\d+,\s*\{/).each do
      md = Regexp.last_match
      obj = balanced(page, byte_end(md) - 1) rescue nil   # 匹配的最后一个字符就是 "{"
      names[md[1]] = (JSON.parse(obj)["name"] rescue nil)
    end
    page.to_enum(:scan, /(\d+): \{"rows": \(function\(array, column_names, metadata, timestamps\)\{.*?\}\)\(/).each do
      md = Regexp.last_match
      name = names[md[1]].to_s.strip
      kind = name[/\b#{mname}\s+#{y}\b.*\bGCCSA\b.*\b(dwellings|houses|units)\b/i, 1]
      next unless kind
      tables[TABLE_TYPES[kind.downcase]] = JSON.parse(balanced(page, byte_end(md)))
    end
    break if tables.size == 3
  end
  missing = TABLE_TYPES.values - tables.keys
  raise "#{mname} #{y} 的报告里缺这几张表：#{missing.join(', ')}" unless missing.empty?

  rows = []
  %w[dwelling house unit].each { |type| rows.concat(table_rows(month, type, tables[type])) }
  raise "#{mname} #{y} 的报告表格里城市不全（#{rows.size} 行）" unless rows.size == 30
  rows
end

# ---------- 主程序 ----------
today    = Date.today
expected = (today << 1).strftime("%Y-%m")     # 今天应该能拿到的最新月份（上个月）
failed   = false

old   = File.exist?(MONTHLY_FILE) ? File.readlines(MONTHLY_FILE, chomp: true).drop(1).reject(&:empty?) : []
fresh = {}   # 月份 → 这次读到的 30 行

chart = nil
begin
  chart = read_charts
  fresh[chart[:month]] = chart[:rows]
  puts "PropTrack 图表：最新 #{chart[:month]}"
rescue StandardError => e
  puts "PropTrack 图表读不到（#{e.message}），保留已存的数据"
end

have = (old.map { |l| l[0, 7] } + fresh.keys).max
month = have ? next_month(have) : expected
while month <= expected
  begin
    rows = report_rows(month)
  rescue StandardError => e
    puts "#{month} 的房价报告读不到（#{e.message}），保留已存的数据"
    failed = true
    break
  end
  unless rows
    puts "#{month} 的房价报告还没发布（realestate.com.au 回 404），明天再试"
    break
  end
  fresh[month] = rows
  perth = rows.find { |r| r[1] == "Perth" && r[2] == "dwelling" }
  puts "从 realestate.com.au 的房价报告读到 #{month}：30 行，Perth 全部住宅 $#{perth[3]}（月 #{perth[4]}%，年 #{perth[5]}%）"
  month = next_month(month)
end

# ---------- 写入 data/monthly.csv ----------
kept = old.reject { |line| fresh.key?(line[0, 7]) }
all  = (kept + fresh.values.flatten(1).map { |r| r.join(",") }).sort
File.write(MONTHLY_FILE, ([HEADER] + all).join("\n") + "\n")

# ---------- 写入 data/annual_growth.csv ----------
# 图表有的月份用图表；图表之后的月份，用每月报告里各城市「全部住宅」的年度涨幅接上
if chart
  cities, growth = chart[:cities], chart[:growth]
elsif File.exist?(GROWTH_FILE)
  lines  = File.readlines(GROWTH_FILE, chomp: true).reject(&:empty?)
  cities = lines.first.split(",").drop(1)
  growth = lines.drop(1).map { |l| a = l.split(","); [a[0], a.drop(1).map { |v| Float(v) }] }
end
if growth
  annual = Hash.new { |h, k| h[k] = {} }
  all.each do |line|
    mon, region, type, _median, _monthly, ann = line.split(",")
    annual[mon][region] = Float(ann) if type == "dwelling"
  end
  annual.keys.sort.each do |mon|
    next unless mon > growth.last[0]
    vals = cities.map { |c| annual[mon][c] }
    growth << [mon, vals] unless vals.include?(nil)
  end
  lines = ["month," + cities.join(",")] + growth.map { |mon, vals| ([mon] + vals).join(",") }
  File.write(GROWTH_FILE, lines.join("\n") + "\n")
end

latest = all.map { |l| l[0, 7] }.max
perth  = all.find { |l| l.start_with?("#{latest},Perth,dwelling,") }.to_s.split(",")[3]
puts "完成：最新月份 #{latest}，Perth 全部住宅中位价 $#{perth}"

if latest.nil? || latest < expected
  if today.day > GRACE_DAYS
    puts "注意：今天 #{today}，还没有 #{expected} 的数据（PropTrack 可能又换了发布方式，要看看）。网页显示的是 #{latest} 的数据。"
    failed = true
  elsif !failed
    puts "#{expected} 的数据还没出（每月初发布，#{GRACE_DAYS} 号以后还没有才算失败）"
  end
end
exit 1 if failed
