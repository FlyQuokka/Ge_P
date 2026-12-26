# 国债页数据更新脚本（2026-12-09 加入）
# 放置位置：仓库里的 scripts/update_bonds.rb，由 .github/workflows/update-data.yml 每天运行（第 ⑯ 步）
#
# 生成的文件（都在 data/bonds/ 里）：
#   daily/US.csv … daily/AU.csv  各国每天的国债收益率，每个期限一列（date,0.25,1,2,5,10,20,30…，单位 %），每天合并、越积越长
#       US 美国财政部（每日收益率曲线；历史用 FRED 的同一组数）  DE 德国央行（Svensson 曲线）
#       GB 英格兰银行（零息收益率曲线）  JP 日本财务省  CN 财政部—中债国债收益率曲线  AU 澳洲储备银行（表 F2）
#       法国、意大利、希腊没有免费的每日官方数据，只有下面 monthly.csv 里的月平均
#   monthly.csv   每月一行：各国 10 年期月平均（OECD / 欧洲央行口径，经 FRED 下载）、用每日数算的 2 / 10 / 30 年期月平均、
#                 央行政策利率（BIS，月底）、通胀（BIS，同比 %）
#   recent.csv    最近 6 年每天的 2 / 10 / 30 年期（网页 1 年、5 年的图用）
#   curves.json   各国收益率曲线：最新、1 年前、5 年前
#   summary.json  各国 2 / 10 / 30 年期：最新、1 年前、近一年最高最低，以及“近一年的高点是多少年来最高”
#   fiscal.json   国际货币基金组织（IMF）：政府债务、赤字、基本赤字、收入、开支（占 GDP %），1980 年起，含 IMF 的预测
#   us.json       美国：每个财年的收入和利息、国债总额、谁持有美债（财政部 TIC）、美联储和日本央行的资产
#
# 每一项单独处理；某一项失败时保留它原来的数据，其他照常更新，最后报告哪些失败了。
# 被网站挡住（403、429、验证码）时不重试、不绕过。不需要安装任何东西：GitHub Actions 自带 Ruby 和 unzip。

require "net/http"
require "json"
require "uri"
require "date"
require "time"
require "tmpdir"

DIR              = "data/bonds"
DAILY            = "#{DIR}/daily"
FAILED           = []
FAILED_DETAILS   = []
STEP_HTTP_ERRORS = []
[DIR, DAILY].each { |d| Dir.mkdir(d) unless Dir.exist?(d) }
UA = "Ge_P-data-updater/1.0 (+https://github.com/FlyQuokka/Ge_P)"   # 老实写明是谁（FRED、IMF 会挡假冒浏览器的请求）
TODAY = Date.today

# 下载：成功返回内容；被拒绝（4xx）马上放弃；网络问题、5xx 最多试 3 次
def download(url, post: false, binary: false, timeout: 120)
  uri = URI(url)
  tries = 0
  hops = 0
  why = nil
  while tries < 3
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 30, read_timeout: timeout) do |http|
        req = post ? Net::HTTP::Post.new(uri.request_uri) : Net::HTTP::Get.new(uri.request_uri)
        req["User-Agent"] = UA
        http.request(req)
      end
      if res.is_a?(Net::HTTPRedirection) && hops < 5
        uri = URI.join(uri.to_s, res["location"])
        hops += 1
        next
      end
      return binary ? res.body : res.body.force_encoding("UTF-8") if res.is_a?(Net::HTTPSuccess)
      code = res.code.to_i
      why = "HTTP #{code}"
      if code >= 400 && code < 500
        warn "  #{code}（#{code == 429 ? '限流' : '被拒绝或找不到'}），不重试：#{url}"
        STEP_HTTP_ERRORS << "#{uri.host} #{why}"
        return nil
      end
      warn "  #{code}：#{url}"
    rescue StandardError => e
      why = e.class.to_s
      warn "  下载出错 #{e.class}：#{url}"
    end
    tries += 1
    sleep 5 if tries < 3
  end
  STEP_HTTP_ERRORS << "#{uri.host} #{why}" if why
  nil
end

def step(name)
  STEP_HTTP_ERRORS.clear
  yield
rescue StandardError => e
  warn "#{name} 失败：#{e.message}"
  FAILED << name
  FAILED_DETAILS << (STEP_HTTP_ERRORS.empty? ? name : "#{name}（#{STEP_HTTP_ERRORS.last}）")
end

def num(v)
  s = v.to_s.strip.delete('"')
  s =~ /\A-?\d+(\.\d+)?(E-?\d+)?\z/i ? s.to_f : nil
end

def tkey(t)   # 期限的写法：0.25、0.5、1、2…
  f = t.to_f
  f == f.round ? f.round.to_s : f.to_s
end

# ---------- 每日文件：读、合并、写 ----------
def read_daily(cc)
  path = "#{DAILY}/#{cc}.csv"
  rows = {}
  return rows unless File.exist?(path)
  lines = File.readlines(path).map(&:strip)
  head = lines.shift.split(",")[1..-1]
  lines.each do |l|
    c = l.split(",", -1)
    h = {}
    head.each_with_index { |t, i| v = num(c[i + 1]); h[t] = v if v }
    rows[c[0]] = h unless h.empty?
  end
  rows
end

def write_daily(cc, rows, tenors)
  rows = rows.reject { |_, h| h.nil? || h.empty? }
  raise "#{cc} 没有数据" if rows.empty?
  out = ["date," + tenors.join(",")]
  rows.keys.sort.each do |d|
    h = rows[d]
    out << ([d] + tenors.map { |t| h[t].nil? ? "" : format("%.4g", h[t].round(4)) }).join(",")
  end
  File.write("#{DAILY}/#{cc}.csv", out.join("\n") + "\n")
end

def merge!(rows, fresh, replace: false)
  fresh.each do |d, h|
    next if h.empty?
    if replace
      rows[d] = h.dup
    else
      (rows[d] ||= {}).merge!(h)
    end
  end
  rows
end

def last_date(rows)
  rows.keys.max
end

def check_fresh!(cc, rows, max_days = 21)
  d = last_date(rows) or raise "#{cc} 没有数据"
  age = (TODAY - Date.parse(d)).to_i
  raise "#{cc} 最新的数据是 #{d}，已经 #{age} 天没有新数" if age > max_days
end

# ---------- 读 Excel（.xlsx 其实是压缩包，里面是 XML） ----------
def xlsx_sheet(path, name)
  read = ->(inner) { IO.popen(["unzip", "-p", path, inner], &:read).force_encoding("UTF-8") }
  wb   = read.("xl/workbook.xml")
  rels = read.("xl/_rels/workbook.xml.rels")
  rid  = wb[/<sheet [^>]*name="#{Regexp.escape(name)}"[^>]*r:id="([^"]+)"/, 1] or raise "找不到这一页：#{name}"
  tgt  = rels[/Id="#{rid}"[^>]*Target="([^"]+)"/, 1] || rels[/Target="([^"]+)"[^>]*Id="#{rid}"/, 1]
  xml  = read.("xl/" + tgt.sub(%r{^/?xl/}, ""))
  xml.scan(/<row [^>]*>(.*?)<\/row>/m).map do |(r)|
    h = {}
    r.scan(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/m) do |col, attrs, inner|
      # 跳过非数值单元格（t="s" 共享字符串索引、错误值、布尔等；英格兰银行缺数时会存成共享字符串，不能把索引号当收益率）
      t = attrs[/\bt="([^"]+)"/, 1]
      next if t && t != "n"
      v = inner.to_s[/<v>([^<]*)<\/v>/, 1]
      h[col] = v if v
    end
    h
  end
end

# 英格兰银行收益率曲线表「4. spot curve」：一行期限（年），下面每天一行（第一列是 Excel 日期）
GB_TENORS = %w[0.5 1 2 5 10 20 25 30]   # 2016 年以前英格兰银行的曲线只到 25 年
def boe_spot(path)
  rows = begin
    xlsx_sheet(path, "4. spot curve")
  rescue RuntimeError
    xlsx_sheet(path, "4. nominal spot curve")   # 2004 年以前的文件叫这个名字
  end
  head = rows.find { |r| r["B"] == "0.5" && r["C"] == "1" } or raise "英格兰银行表格的格式变了"
  cols = {}
  head.each { |c, v| cols[c] = tkey(v) if c != "A" && GB_TENORS.include?(tkey(v)) }
  out = {}
  rows.each do |r|
    next unless r["A"].to_s =~ /\A\d{5}(\.0+)?\z/
    d = (Date.new(1899, 12, 30) + r["A"].to_f.to_i).iso8601
    h = {}
    cols.each { |c, t| v = num(r[c]); h[t] = v if v }
    out[d] = h unless h.empty?
  end
  out
end

# ============================================================
#  一、各国每日收益率
# ============================================================

# ---------- 美国：财政部每日收益率曲线（历史用 FRED 的同一组数，1962 年起） ----------
US_TENORS = %w[0.25 1 2 5 10 20 30]
step("美国国债收益率（财政部、FRED）") do
  rows = read_daily("US")
  if rows.size < 10000
    { "0.25" => "DGS3MO", "1" => "DGS1", "2" => "DGS2", "5" => "DGS5", "10" => "DGS10", "20" => "DGS20", "30" => "DGS30" }.each do |t, id|
      csv = download("https://fred.stlouisfed.org/graph/fredgraph.csv?id=#{id}") or raise "FRED #{id} 下载失败"
      csv.lines.drop(1).each do |l|
        d, v = l.strip.split(",")
        v = num(v)
        (rows[d] ||= {})[t] = v if v && d =~ /\A\d{4}-\d{2}-\d{2}\z/
      end
      sleep 1
    end
  end
  map = { "3 Mo" => "0.25", "1 Yr" => "1", "2 Yr" => "2", "5 Yr" => "5", "10 Yr" => "10", "20 Yr" => "20", "30 Yr" => "30" }
  years = [TODAY.year]
  years.unshift(TODAY.year - 1) if TODAY.yday < 20 || (last_date(rows) || "0") < "#{TODAY.year}-01-01"
  got = 0
  years.each do |y|
    csv = download("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/#{y}/all?type=daily_treasury_yield_curve&field_tdr_date_value=#{y}&page&_format=csv")
    next unless csv
    lines = csv.lines.map(&:strip)
    head = lines.shift.split(",").map { |x| x.delete('"') }
    idx = {}
    head.each_with_index { |h, i| idx[i] = map[h] if map[h] }
    raise "财政部表格的列变了" if idx.size < 6
    fresh = {}
    lines.each do |l|
      c = l.split(",")
      next unless c[0] =~ %r{\A(\d{2})/(\d{2})/(\d{4})\z}
      d = "#{$3}-#{$1}-#{$2}"
      h = {}
      idx.each { |i, t| v = num(c[i]); h[t] = v if v }
      fresh[d] = h
      got += 1
    end
    merge!(rows, fresh)
  end
  raise "财政部的每日收益率读不到" if got.zero?
  check_fresh!("US", rows)
  write_daily("US", rows, US_TENORS)
  puts "美国：#{rows.size} 天，最新 #{last_date(rows)} 10 年期 #{rows[last_date(rows)]['10']}%"
end

# ---------- 德国：德国央行（Bundesbank）上市联邦证券的 Svensson 收益率曲线，1997 年起 ----------
DE_TENORS = %w[1 2 5 10 20 30]
step("德国国债收益率（德国央行）") do
  rows = read_daily("DE")
  key = DE_TENORS.map { |t| format("R%02dXX", t.to_i) }.join("+")
  start = rows.size > 5000 ? "&startPeriod=#{(Date.parse(last_date(rows)) - 20).iso8601}" : ""
  csv = download("https://api.statistiken.bundesbank.de/rest/data/BBSIS/D.I.ZST.ZI.EUR.S1311.B.A604.#{key}.R.A.A._Z._Z.A?format=csv&lang=en#{start}") or raise "下载失败"
  lines = csv.lines.map(&:strip)
  head = lines.first.split(",")
  cols = {}
  head.each_with_index { |h, i| t = h[/\.R(\d\d)XX\.R\.A\.A\._Z\._Z\.A\z/, 1]; cols[i] = t.to_i.to_s if t }
  raise "表头里找不到期限" if cols.size < 4
  fresh = {}
  lines.each do |l|
    c = l.split(",")
    next unless c[0] =~ /\A\d{4}-\d{2}-\d{2}\z/
    h = {}
    cols.each { |i, t| v = num(c[i]); h[t] = v if v }
    fresh[c[0]] = h
  end
  merge!(rows, fresh)
  check_fresh!("DE", rows)
  write_daily("DE", rows, DE_TENORS)
  puts "德国：#{rows.size} 天，最新 #{last_date(rows)} 10 年期 #{rows[last_date(rows)]['10']}%"
end

# ---------- 英国：英格兰银行的零息收益率曲线（Bloomberg 报价估算），1979 年起 ----------
# 平时只下载“本月”的小文件（约 0.3 MB）；第一次、或者中间缺了几天（例如月初），才下载历史压缩包（约 39 MB）
step("英国国债收益率（英格兰银行）") do
  rows = read_daily("GB")
  base = "https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves"
  Dir.mktmpdir do |tmp|
    zip = download("#{base}/latest-yield-curve-data.zip", binary: true) or raise "下载本月文件失败"
    File.binwrite("#{tmp}/latest.zip", zip)
    system("unzip", "-o", "-q", "#{tmp}/latest.zip", "GLC Nominal daily data current month.xlsx", "-d", tmp) or raise "解压失败"
    latest = boe_spot("#{tmp}/GLC Nominal daily data current month.xlsx")
    first_new = latest.keys.min
    gap = rows.empty? || first_new.nil? || (Date.parse(first_new) - Date.parse(last_date(rows))).to_i > 5
    if gap
      puts "英国：补历史（下载压缩包）"
      arc = download("#{base}/glcnominalddata.zip", binary: true, timeout: 600) or raise "下载历史压缩包失败"
      File.binwrite("#{tmp}/arc.zip", arc)
      names = IO.popen(["unzip", "-Z1", "#{tmp}/arc.zip"], &:read).split("\n").select { |n| n =~ /GLC Nominal daily data_.*\.xlsx\z/ }
      names = names.select { |n| n.include?("present") } unless rows.empty?   # 只缺最近几天时，只读最新那一个
      names.each do |n|
        system("unzip", "-o", "-q", "#{tmp}/arc.zip", n, "-d", tmp) or raise "解压失败：#{n}"
        merge!(rows, boe_spot("#{tmp}/#{n}"), replace: true)
      end
    end
    merge!(rows, latest, replace: true)
  end
  check_fresh!("GB", rows)
  write_daily("GB", rows, GB_TENORS)
  puts "英国：#{rows.size} 天，最新 #{last_date(rows)} 10 年期 #{rows[last_date(rows)]['10'].round(3)}%，30 年期 #{rows[last_date(rows)]['30'].round(3)}%"
end

# ---------- 日本：财务省（MOF）国债收益率，1974 年起（10 年期 1986 年起、30 年期 1999 年起） ----------
JP_TENORS = %w[1 2 5 10 20 30 40]
def mof_rows(csv)
  lines = csv.force_encoding("BINARY").encode("UTF-8", invalid: :replace, undef: :replace).lines.map(&:strip)
  hi = lines.index { |l| l.start_with?("Date,") } or raise "财务省表格格式变了"
  head = lines[hi].split(",")
  cols = {}
  head.each_with_index { |h, i| t = h[/\A(\d+)Y\z/, 1]; cols[i] = t if t && JP_TENORS.include?(t) }
  out = {}
  lines[(hi + 1)..-1].each do |l|
    c = l.split(",")
    next unless c[0] =~ %r{\A(\d{4})/(\d{1,2})/(\d{1,2})\z}
    d = Date.new($1.to_i, $2.to_i, $3.to_i).iso8601
    h = {}
    cols.each { |i, t| v = num(c[i]); h[t] = v if v }
    out[d] = h unless h.empty?
  end
  out
end
step("日本国债收益率（财务省）") do
  rows = read_daily("JP")
  base = "https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate"
  cur = download("#{base}/jgbcme.csv") or raise "下载本月数据失败"
  latest = mof_rows(cur)
  first_new = latest.keys.min
  if rows.empty? || first_new.nil? || (Date.parse(first_new) - Date.parse(last_date(rows))).to_i > 5
    all = download("#{base}/historical/jgbcme_all.csv", timeout: 300) or raise "下载历史数据失败"
    merge!(rows, mof_rows(all))
  end
  merge!(rows, latest)
  check_fresh!("JP", rows)
  write_daily("JP", rows, JP_TENORS)
  puts "日本：#{rows.size} 天，最新 #{last_date(rows)} 10 年期 #{rows[last_date(rows)]['10']}%，30 年期 #{rows[last_date(rows)]['30']}%"
end

# ---------- 中国：财政部—中债国债收益率曲线（中央国债登记结算公司编制，财政部网站同样发布），2006 年 3 月起 ----------
CN_TENORS = %w[0.25 1 2 5 10 30]
step("中国国债收益率（中债）") do
  rows = read_daily("CN")
  start = rows.size > 3000 ? (Date.parse(last_date(rows)) - 15).iso8601 : "2006-03-01"
  bj = (Time.now.utc + 8 * 3600).to_date.iso8601
  body = download("https://yield.chinabond.com.cn/cbweb-czb-web/czb/czbQueryYz?zblx=yz&gjqx=#{CN_TENORS.join(',')}&startTime=#{start}&endTime=#{bj}&locale=cn_ZH&qxmc=1", post: true) or raise "下载失败"
  list = JSON.parse(body)
  fresh = {}
  list.each do |s|
    name = s["ycDefName"].to_s
    t = name =~ /(\d+)月/ ? tkey($1.to_f / 12) : name[/(\d+)年/, 1]
    next unless t && CN_TENORS.include?(t)
    (s["seriesData"] || []).each do |ms, v|
      d = (Time.at(ms / 1000 + 8 * 3600).utc.to_date).iso8601
      val = num(v)
      (fresh[d] ||= {})[t] = val if val
    end
  end
  raise "没读到数" if fresh.empty?
  merge!(rows, fresh)
  check_fresh!("CN", rows)
  write_daily("CN", rows, CN_TENORS)
  puts "中国：#{rows.size} 天，最新 #{last_date(rows)} 10 年期 #{rows[last_date(rows)]['10']}%"
end

# ---------- 澳洲：澳洲储备银行表 F2（2013 年 5 月起每日）；更早只有月平均（见 monthly.csv） ----------
AU_TENORS = %w[2 3 5 10]
step("澳洲国债收益率（澳储行 F2）") do
  rows = read_daily("AU")
  csv = download("https://www.rba.gov.au/statistics/tables/csv/f2-data.csv") or raise "下载失败"
  lines = csv.sub("﻿", "").lines.map(&:strip)
  ids = lines.find { |l| l.start_with?("Series ID") } or raise "找不到 Series ID 那一行"
  cols = {}
  ids.split(",").each_with_index { |h, i| t = h[/\AFCMYGBAG(\d+)D\z/, 1]; cols[i] = t if t && AU_TENORS.include?(t) }
  raise "列变了" if cols.size < 4
  mons = %w[Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec]
  fresh = {}
  lines.each do |l|
    c = l.split(",")
    next unless c[0] =~ /\A(\d{2})-([A-Za-z]{3})-(\d{4})\z/
    d = Date.new($3.to_i, mons.index($2) + 1, $1.to_i).iso8601
    h = {}
    cols.each { |i, t| v = num(c[i]); h[t] = v if v }
    fresh[d] = h
  end
  merge!(rows, fresh)
  check_fresh!("AU", rows)
  write_daily("AU", rows, AU_TENORS)
  puts "澳洲：#{rows.size} 天，最新 #{last_date(rows)} 10 年期 #{rows[last_date(rows)]['10']}%"
end

# ============================================================
#  二、每月：10 年期月平均（OECD）、政策利率、通胀
# ============================================================
COUNTRIES = %w[US DE FR IT GR GB JP CN AU]
DAILY_CC  = %w[US DE GB JP CN AU]
mpath = "#{DIR}/monthly.csv"
monthly = {}   # 月份 => { 列名 => 数 }
if File.exist?(mpath)
  ls = File.readlines(mpath).map(&:strip)
  hd = ls.shift.split(",")
  ls.each { |l| c = l.split(",", -1); h = {}; hd.each_with_index { |k, i| next if i.zero?; v = num(c[i]); h[k] = v if v }; monthly[c[0]] = h }
end
setcol = lambda do |col, pairs|
  monthly.each_value { |h| h.delete(col) }
  pairs.each { |m, v| (monthly[m] ||= {})[col] = v }
end

step("各国 10 年期月平均（OECD，经 FRED）") do
  (COUNTRIES - ["CN"]).each do |cc|
    csv = download("https://fred.stlouisfed.org/graph/fredgraph.csv?id=IRLTLT01#{cc}M156N") or raise "FRED #{cc} 下载失败"
    pairs = csv.lines.drop(1).map { |l| d, v = l.strip.split(","); v = num(v); [d[0, 7], v.round(3)] if v }.compact
    raise "#{cc} 月份太少" if pairs.size < 300
    setcol.("#{cc}10m", pairs)
    sleep 1
  end
end

step("政策利率（BIS）") do
  csv = download("https://stats.bis.org/api/v1/data/WS_CBPOL/M.US+XM+GB+JP+CN+AU?format=csv&detail=dataonly&startPeriod=1950-01") or raise "下载失败"
  lines = csv.strip.split(/\r?\n/)
  head = lines.shift.split(",")
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = [] }
  lines.each { |l| c = l.split(","); v = num(c[iv]); by[c[ia]] << [c[it], v] if v }
  raise "数据太少" if by.size < 6
  by.each { |area, pairs| setcol.("#{area}pol", pairs) }
end

step("通胀（BIS）") do
  csv = download("https://stats.bis.org/api/v1/data/WS_LONG_CPI/M.#{COUNTRIES.join('+')}.771?format=csv&detail=dataonly&startPeriod=1950-01") or raise "下载失败"
  lines = csv.strip.split(/\r?\n/)
  head = lines.shift.split(",")
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = [] }
  lines.each { |l| c = l.split(","); v = num(c[iv]); by[c[ia]] << [c[it], v.round(2)] if v }
  raise "数据太少" if by.size < 8
  by.each { |area, pairs| setcol.("#{area}cpi", pairs) }
end

# 用每日数算月平均（2 / 10 / 30 年期）
daily = {}
DAILY_CC.each { |cc| daily[cc] = read_daily(cc) }
DAILY_CC.each do |cc|
  %w[2 10 30].each do |t|
    acc = Hash.new { |h, k| h[k] = [] }
    daily[cc].each { |d, h| acc[d[0, 7]] << h[t] if h[t] }
    next if acc.empty?
    setcol.("#{cc}#{t}d", acc.map { |m, a| [m, (a.sum / a.size).round(3)] })
  end
end
cols = []
COUNTRIES.each do |cc|
  pol = %w[DE FR IT GR].include?(cc) ? nil : "#{cc}pol"
  cols += ["#{cc}10m", "#{cc}2d", "#{cc}10d", "#{cc}30d", pol, "#{cc}cpi"].compact
end
cols << "XMpol"
cols.select! { |c| monthly.any? { |_, h| h[c] } }
out = ["month," + cols.join(",")]
monthly.keys.sort.each do |m|
  next unless m =~ /\A\d{4}-\d{2}\z/
  h = monthly[m]
  next if cols.none? { |c| h[c] }
  out << ([m] + cols.map { |c| h[c].nil? ? "" : h[c].to_s }).join(",")
end
File.write(mpath, out.join("\n") + "\n")
puts "monthly.csv：#{out.size - 1} 个月，#{cols.size} 列"

# ============================================================
#  三、给网页用的：最近 6 年每日、收益率曲线、“多少年来最高”
# ============================================================
cut = (TODAY << 72).iso8601
rc = []
DAILY_CC.each { |cc| %w[2 10 30].each { |t| rc << [cc, t] if daily[cc].any? { |_, h| h[t] } } }
dates = DAILY_CC.flat_map { |cc| daily[cc].keys.select { |d| d >= cut } }.uniq.sort
rout = ["date," + rc.map { |cc, t| "#{cc}#{t}" }.join(",")]
dates.each do |d|
  vals = rc.map { |cc, t| v = (daily[cc][d] || {})[t]; v.nil? ? "" : format("%.4g", v.round(4)) }
  rout << ([d] + vals).join(",") unless vals.all?(&:empty?)
end
File.write("#{DIR}/recent.csv", rout.join("\n") + "\n")
puts "recent.csv：#{rout.size - 1} 天"

# 收益率曲线：最新、约 1 年前、约 5 年前（找那一天或之前最近的一天）
curves = {}
DAILY_CC.each do |cc|
  ds = daily[cc].keys.sort
  next if ds.empty?
  pick = lambda do |target|
    i = ds.rindex { |d| d <= target && daily[cc][d].size >= 3 }
    i && { "date" => ds[i], "y" => daily[cc][ds[i]] }
  end
  latest = pick.(ds.last)
  next unless latest
  ld = Date.parse(latest["date"])
  curves[cc] = { "now" => latest, "y1" => pick.((ld << 12).iso8601), "y5" => pick.((ld << 60).iso8601) }.compact
end
File.write("#{DIR}/curves.json", JSON.generate({ "updated" => Time.now.utc.iso8601, "curves" => curves }) + "\n")

# “近一年的高点是多少年来最高”：从一年前往回找，最近一次 ≥ 这个数是什么时候；
# 每日数据用完以后接着在月平均（OECD）里找（月平均会把短暂的高点抹平，所以标出“按月平均”）
def since(series, before, value)
  hit = series.reverse.find { |d, v| d < before && v >= value - 1e-9 }
  hit && { "date" => hit[0], "value" => hit[1] }
end
summary = {}
COUNTRIES.each do |cc|
  m10 = monthly.keys.sort.map { |m| v = monthly[m]["#{cc}10m"]; [m, v] if v }.compact
  %w[10 30 2].each do |t|
    ser = daily[cc] ? daily[cc].keys.sort.map { |d| v = daily[cc][d][t]; [d, v] if v }.compact : []
    freq = "daily"
    if ser.size < 250
      next unless t == "10" && m10.size > 24
      ser = m10
      freq = "monthly"
    end
    last = ser.last
    ld = freq == "daily" ? Date.parse(last[0]) : Date.parse(last[0] + "-01")
    wstart = (freq == "daily" ? (ld << 12) : (ld << 11)).iso8601[0, freq == "daily" ? 10 : 7]
    win = ser.select { |d, _| d >= wstart }
    hi = win.max_by { |_, v| v }
    lo = win.min_by { |_, v| v }
    ago = ser.reverse.find { |d, _| d <= (freq == "daily" ? (ld << 12).iso8601 : (ld << 12).iso8601[0, 7]) }
    s = { "freq" => freq, "first" => ser.first[0], "latest" => { "date" => last[0], "value" => last[1] },
          "y1ago" => ago && { "date" => ago[0], "value" => ago[1] },
          "hi1y" => { "date" => hi[0], "value" => hi[1] }, "lo1y" => { "date" => lo[0], "value" => lo[1] } }
    # 30 年期的历史不够长时，更早的用相近的期限接着找（英国 2016 年以前用 25 年期，日本 1999 年以前用 20 年期）
    #（英国 1997 年等一些年份曲线只到 20 年，所以 25 年期没有时再用 20 年期）
    alts = { "GB30" => %w[25 20], "JP30" => %w[20] }["#{cc}#{t}"] || []
    alt_ser = alts.empty? ? [] : daily[cc].keys.sort.map { |d| a = alts.find { |x| daily[cc][d][x] }; [d, daily[cc][d][a], a] if a && d < ser.first[0] }.compact
    [["hiSince", hi[1]], ["latestSince", last[1]]].each do |key, val|
      hit = since(ser, wstart, val)
      src = freq
      if !hit && freq == "daily" && t == "10" && m10.any?
        hit = since(m10, ser.first[0][0, 7], val)
        src = "monthly" if hit
      end
      if !hit && alt_ser.any?
        h2 = alt_ser.reverse.find { |d, v, _| d < ser.first[0] && v >= val - 1e-9 }
        hit = h2 && { "date" => h2[0], "value" => h2[1] }
        src = "alt#{h2[2]}" if h2
      end
      first = ser.first[0]
      first = m10.first[0] if t == "10" && freq == "daily" && m10.any? && m10.first[0] < first[0, 7]
      first = alt_ser.first[0] if alt_ser.any?
      s[key] = hit ? hit.merge("src" => src) : { "none" => true, "first" => first }
    end
    mn = ser.min_by { |_, v| v }
    mx = ser.max_by { |_, v| v }
    s["min"] = { "date" => mn[0], "value" => mn[1] }
    s["max"] = { "date" => mx[0], "value" => mx[1] }
    # 首页卡片的小走势图：最近一年，每 3 天取一个点
    if t == "10" && freq == "daily"
      yr = ser.select { |d, _| d >= (ld << 12).iso8601 }
      s["spark"] = yr.each_with_index.select { |_, k| k % 3 == 0 || k == yr.size - 1 }.map { |(d, v), _| [d, v] }
    end
    (summary[cc] ||= {})[t] = s
  end
end
# 特拉斯“迷你预算”前后英国 30 年期和 10 年期每天的数（核对视频里“四天从 3.6% 涨到 5.1%”的说法）
episodes = { "truss" => (daily["GB"] || {}).keys.sort.select { |d| d >= "2022-09-15" && d <= "2022-10-17" }.map { |d| [d, daily["GB"][d]["30"], daily["GB"][d]["10"]] } }
File.write("#{DIR}/summary.json", JSON.generate({ "updated" => Time.now.utc.iso8601, "summary" => summary, "episodes" => episodes }) + "\n")
puts "summary.json：" + summary.map { |cc, h| "#{cc} #{h.dig('10', 'latest', 'value')}" }.join("，")

# ============================================================
#  四、债务：IMF（各国）和美国财政部、FRED、TIC（美国）
# ============================================================
IMF_CC = { "USA" => "US", "DEU" => "DE", "FRA" => "FR", "ITA" => "IT", "GRC" => "GR", "GBR" => "GB", "JPN" => "JP", "CHN" => "CN", "AUS" => "AU" }
IMF_IND = { "debt" => "GGXWDG_NGDP", "balance" => "GGXCNL_G01_GDP_PT", "primary" => "GGXONLB_G01_GDP_PT",
            "revenue" => "GGR_G01_GDP_PT", "spending" => "G_X_G01_GDP_PT",
            # 总赤字的另一个口径（世界经济展望），1980 年起，比上面财政监测报告的口径更早（法国 1990 年起），只用来看更早的年份
            "balance_weo" => "GGXCNL_NGDP" }
step("政府债务等（IMF）") do
  old = (JSON.parse(File.read("#{DIR}/fiscal.json")) rescue {})
  data = old["data"] || {}
  labels = old["sources"] || {}
  meta = (JSON.parse(download("https://www.imf.org/external/datamapper/api/v1/indicators") || "{}")["indicators"] rescue nil) || {}
  bad = []
  IMF_IND.each do |key, ind|
    sleep 1
    body = download("https://www.imf.org/external/datamapper/api/v1/#{ind}/#{IMF_CC.keys.join('/')}")
    vals = (JSON.parse(body)["values"][ind] rescue nil) if body
    if vals.nil? || vals.size < 5
      bad << ind
      next
    end
    IMF_CC.each do |iso, cc|
      next unless vals[iso]
      (data[cc] ||= {})[key] = vals[iso].map { |y, v| [y, v.to_f.round(2)] }.sort.to_h
    end
    labels[key] = [ind, (meta[ind] || {})["source"] || (meta[ind] || {})["dataset"]].compact.join(" · ")
  end
  File.write("#{DIR}/fiscal.json", JSON.pretty_generate({ "updated" => Time.now.utc.iso8601, "sources" => labels, "data" => data }) + "\n")
  raise "这些指标没读到：#{bad.join('、')}" unless bad.empty?
  puts "IMF：#{data.keys.join(' ')}；法国债务 2026 #{data.dig('FR', 'debt', '2026')}%"
end

us_path = "#{DIR}/us.json"
us = (JSON.parse(File.read(us_path)) rescue {})

def fred_series(id)
  csv = download("https://fred.stlouisfed.org/graph/fredgraph.csv?id=#{id}") or raise "FRED #{id} 下载失败"
  out = csv.lines.drop(1).map { |l| d, v = l.strip.split(","); v = num(v); [d, v] if v }.compact
  raise "FRED #{id} 数据太少" if out.size < 20
  sleep 1
  out
end

step("美国财政收入、利息、国债（FRED、财政部）") do
  # 每个财年（10 月 1 日到次年 9 月 30 日）：
  # 注意：FRED 的 FYOINT 在 2014 财年及以前是白宫预算局（OMB）口径的「净利息」（Net Interest），
  # 2015 财年起切换为财政部口径的「全部利息」（Gross Interest，含付给社保等政府信托基金的利息）；
  # 所以 2014 及以前归入 net_interest，与 2015 财年起财政部 MTS 表 9 的 Net Interest 接成同口径长曲线，
  # 2015 财年起的 FYOINT 单独作为 gross_interest（全部利息），避免 2015 年出现口径切换造成的假跳升。
  rec = fred_series("FYFR").map { |d, v| [d[0, 4], (v / 1000).round(1)] }.to_h
  int = fred_series("FYOINT").map { |d, v| [d[0, 4], (v / 1000).round(1)] }.to_h
  fy = rec.keys.select { |y| int[y] }.sort.map do |y|
    yi = y.to_i
    row = { "fy" => yi, "receipts" => rec[y] }
    if yi < 2015
      row["net_interest"] = int[y]
    else
      row["gross_interest"] = int[y]
    end
    row
  end
  # 净利息（全部利息减去政府信托基金收到的利息等，预算里的 Net Interest），财政部月度报表 MTS 表 9，2015 财年起
  body = download("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/mts/mts_table_9?filter=classification_desc:eq:Net%20Interest,record_calendar_month:eq:09&fields=record_date,current_fytd_rcpt_outly_amt&page%5Bsize%5D=100")
  if body
    net = JSON.parse(body)["data"].map { |r| [r["record_date"][0, 4].to_i, (r["current_fytd_rcpt_outly_amt"].to_f / 1e9).round(1)] }.to_h
    fy.each { |r| r["net_interest"] = net[r["fy"]] if r["fy"] >= 2015 && net[r["fy"]] }
    raise "净利息读不到" if net.size < 5
  else
    FAILED << "美国净利息（财政部 MTS）"
  end
  us["fy"] = fy
  us["debt_q"] = fred_series("GFDEBTN").map { |d, v| [d[0, 7], (v / 1000).round(1)] }          # 国债总额，十亿美元，季度
  us["debt_gdp_q"] = fred_series("GFDEGDQ188S").map { |d, v| [d[0, 7], v.round(2)] }           # 国债总额占 GDP %
  us["public_q"] = fred_series("FYGFDPUN").map { |d, v| [d[0, 7], (v / 1000).round(1)] }       # 公众持有（不含政府账户），十亿美元
  us["foreign_q"] = fred_series("FDHBFIN").map { |d, v| [d[0, 7], v.round(1)] }                # 外国和国际投资者，十亿美元
  us["fed_q"] = fred_series("FDHBFRBN").map { |d, v| [d[0, 7], v.round(1)] }                   # 美联储，十亿美元
  pen = download("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page%5Bsize%5D=1")
  if pen
    r = JSON.parse(pen)["data"][0]
    us["penny"] = { "date" => r["record_date"], "total" => (r["tot_pub_debt_out_amt"].to_f / 1e9).round(1),
                    "public" => (r["debt_held_public_amt"].to_f / 1e9).round(1), "intragov" => (r["intragov_hold_amt"].to_f / 1e9).round(1) }
  else
    FAILED << "每日国债总额（财政部）"
  end
  puts "美国：#{fy.last['fy']} 财年收入 #{fy.last['receipts']}，全部利息 #{fy.last['gross_interest']}，净利息 #{fy.last['net_interest']}（十亿美元）；国债总额 #{us.dig('penny', 'total')}（#{us.dig('penny', 'date')}）"
end

step("美联储和日本央行资产（FRED）") do
  tre = fred_series("TREAST").to_h
  us["fed_w"] = fred_series("WALCL").map { |d, a| [d, (a / 1000).round(1), tre[d] && (tre[d] / 1000).round(1)] }   # 总资产、其中美国国债，十亿美元
  us["boj_m"] = fred_series("JPNASSETS").map { |d, v| [d[0, 7], (v / 10000).round(1)] }   # 亿日元 → 万亿日元
end

# 谁持有美债：财政部 TIC「Major Foreign Holders of Treasury Securities」（月底，十亿美元）
HOLDER = { /\AJapan\z/ => "JP", /\AChina, Mainland\z/ => "CN", /\AUnited Kingdom\z/ => "GB", /\ACayman Islands\z/ => "KY",
           /\ABelgium\z/ => "BE", /\ALuxembourg\z/ => "LU", /\ACanada\z/ => "CA", /\AGrand Total\z/ => "total",
           /\A(Of Which: Foreign Official|For\. Official|Foreign Official)\z/ => "official" }
def tic_parse(text, hist)
  out = Hash.new { |h, k| h[k] = {} }
  months = nil
  mon = %w[Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec]
  lines = text.lines.map { |l| l.chomp.split("\t").map { |x| x.strip.delete('"') } }
  lines.each_with_index do |c, i|
    if c[0] == "Country"
      if hist
        names = lines[i - 1].reject(&:empty?)
        years = c[1..-1].reject(&:empty?)
        months = names.zip(years).map { |n, y| mon.index(n[0, 3]) && y ? format("%s-%02d", y, mon.index(n[0, 3]) + 1) : nil }
      else
        months = c[1..-1].map { |x| x =~ /\A\d{4}-\d{2}\z/ ? x : nil }
      end
      next
    end
    next unless months && c[0]
    key = HOLDER.find { |re, _| c[0] =~ re }
    next unless key
    vals = hist ? c[1..-1].reject(&:empty?) : c[1..-1]
    months.each_with_index { |m, k| v = num(vals[k]); out[m][key[1]] = v if m && v }
  end
  out
end
step("谁持有美债（财政部 TIC）") do
  base = "https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents"
  hold = {}
  (us["holders"] || []).each { |r| hold[r["m"]] = r.reject { |k, _| k == "m" } }
  his = download("#{base}/mfhhis01.txt")
  tic_parse(his, true).each { |m, h| (hold[m] ||= {}).merge!(h) } if his
  cur = download("#{base}/slt_table5.txt") or raise "下载最新表失败"
  fresh = tic_parse(cur, false)
  raise "最新表读不到数" if fresh.size < 6
  fresh.each { |m, h| (hold[m] ||= {}).merge!(h) }
  us["holders"] = hold.keys.sort.map { |m| { "m" => m }.merge(hold[m]) }
  l = us["holders"].last
  puts "TIC：#{us['holders'].size} 个月，最新 #{l['m']}：日本 #{l['JP']}，英国 #{l['GB']}，中国 #{l['CN']}，开曼 #{l['KY']}，外国官方 #{l['official']}"
end

us["updated"] = Time.now.utc.iso8601
File.write(us_path, JSON.generate(us) + "\n")

if ENV["RUNNER_TEMP"] && !FAILED_DETAILS.empty?
  File.write(File.join(ENV["RUNNER_TEMP"], "ge_p_err_bonds.txt"), FAILED_DETAILS.join("、"))
end
abort "这些项目失败，已保留旧数据：#{FAILED.join('、')}" unless FAILED.empty?
puts "全部完成"
