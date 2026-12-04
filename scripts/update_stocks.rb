# 股票页数据更新脚本
# 放置位置：仓库里的 scripts/update_stocks.rb
#
# 数据来源：雅虎财经（Yahoo Finance）的每日 K 线（开、高、低、收、成交量，按拆股调整、不按分红调整）。
#   用户 2026-12-04 同意股票页用雅虎作为“只用公开数据”原则的例外（六个市场没有公开免费的数据源）。
#   雅虎不是正式的数据接口，偶尔会限流或改格式：某只读不到时保留它原来的数据，其他照常更新。
#
# 读：data/stocks/list.json（股票清单，手动维护）
# 写：data/stocks/daily/<代码>.csv   每只一份：date,open,high,low,close,volume（指数从有数据开始，个股从 2010 年开始）
#     data/stocks/summary.json       全部股票的最新价和最近约 300 个交易日的收盘价（首页、选股扫描、自选股用）
#     data/stocks/weekly.json        全部股票每周最后一个收盘价，从有数据开始（走势对比页 compare.html 在全部历史里找相似走势用）
#     data/stocks/shiller.csv        标普 500 从 1871 年起的月度数据（Robert Shiller 整理，开放数据集 datasets/s-and-p-500，
#                                    ODC-PDDL 公共领域许可；从 GitHub 下载，不是雅虎）。读不到就保留原来的文件
#
# 第一次运行（或某只新加进清单）会下载完整历史；以后每天只下载最近一个月，接在后面。
# 如果最近一个月和已存的收盘价对不上（拆股、合股后雅虎会改写历史），就重新下载这只的完整历史。
# 不需要安装任何东西：GitHub Actions 自带 Ruby。
#
# 本地手动补下载（不是每天的自动运行）：ONLY_MISSING=1 只下载还没有文件的那几只（被限流中断后接着下），
# PAUSE=3 每只之间多等几秒（默认 1 秒）。例：ONLY_MISSING=1 PAUSE=3 ruby scripts/update_stocks.rb

require "net/http"
require "json"
require "uri"
require "date"
require "time"

DIR         = "data/stocks"
DAILY       = "#{DIR}/daily"
STOCK_START = Time.utc(2010, 1, 1).to_i
KEEP        = 300                     # summary.json 里每只留多少个收盘价
PAUSE       = (ENV["PAUSE"] || 1).to_f
UA          = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
Dir.mkdir(DAILY) unless Dir.exist?(DAILY)

LIST = JSON.parse(File.read("#{DIR}/list.json"))["symbols"]

def file_id(y)
  y.sub("^", "_")
end

def get_json(url)
  uri = URI(url)
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 20, read_timeout: 60) do |http|
    http.get(uri.request_uri, "User-Agent" => UA, "Accept" => "application/json")
  end
  [res.code.to_i, res.body]
end

class RateLimited < StandardError; end

# 雅虎的每日 K 线；query1 不行就换 query2。限流（429）时等一会儿再试一次，还不行就算这只失败（不硬来）
def fetch(y, params)
  path = "/v8/finance/chart/#{URI.encode_www_form_component(y)}?#{params}&interval=1d&events=split&includePrePost=false"
  limited = false
  4.times do |k|
    host = k.even? ? "query1.finance.yahoo.com" : "query2.finance.yahoo.com"
    begin
      code, body = get_json("https://#{host}#{path}")
      if code == 200
        j = JSON.parse(body)
        r = j.dig("chart", "result", 0) or raise "没有数据（#{j.dig('chart', 'error', 'description')}）"
        return r
      end
      warn "  #{y}：#{host} 返回 #{code}"
      if code == 429
        raise RateLimited, "雅虎限流（429）" if limited
        limited = true
        sleep 20
      else
        sleep 3
      end
    rescue RateLimited
      raise
    rescue StandardError => e
      warn "  #{y}：#{e.class} #{e.message[0, 120]}"
      sleep 3
    end
  end
  raise "下载失败"
end

# 价格只留需要的小数位（雅虎给的是 7262.60986328125 这样的浮点数）
def num(v)
  return "" if v.nil?
  v = v.to_f
  x = v.abs >= 1000 ? v.round(2) : v.abs >= 10 ? v.round(3) : v.round(4)
  s = x.to_s
  s.end_with?(".0") ? s[0..-3] : s
end

# 雅虎的结果 → [[date, open, high, low, close, volume], ...]（字符串，和文件里一样）
def rows_of(res)
  ts  = res["timestamp"] || []
  q   = res.dig("indicators", "quote", 0) || {}
  off = res.dig("meta", "gmtoffset").to_i
  by  = {}
  ts.each_with_index do |t, k|
    c = q["close"] && q["close"][k]
    next if c.nil?
    d = Time.at(t + off).utc.strftime("%F")
    o = q["open"][k] || c
    h = q["high"][k] || c
    l = q["low"][k] || c
    v = q["volume"] && q["volume"][k]
    by[d] = [d, num(o), num([h, o, c].max), num([l, o, c].min), num(c), v.to_i > 0 ? v.to_i.to_s : ""]
  end
  rows = by.values.sort_by(&:first)
  # 交易时间还没结束的话，最后一根 K 线不完整，不存
  per = res.dig("meta", "currentTradingPeriod", "regular")
  if per && rows.any?
    now = Time.now.to_i
    open_day = Time.at(per["start"].to_i + off).utc.strftime("%F")
    rows.pop if now >= per["start"].to_i && now < per["end"].to_i && rows.last[0] == open_day
  end
  rows
end

def read_rows(file)
  return [] unless File.exist?(file)
  File.readlines(file, chomp: true).drop(1).map { |l| l.split(",", -1) }.select { |c| c.size >= 5 }
end

def write_rows(file, rows)
  text = (["date,open,high,low,close,volume"] + rows.map { |r| r.join(",") }).join("\n") + "\n"
  return false if File.exist?(file) && File.read(file) == text
  File.write(file, text)
  true
end

failed, changed, full = [], 0, []
meta_of = {}
limited_in_row = 0
LIST.each_with_index do |s, idx|
  y = s["y"]
  file = "#{DAILY}/#{file_id(y)}.csv"
  old = read_rows(file)
  # 连着三只都被限流：雅虎今天不让多下载了，剩下的保留原来的数据，明天再试
  if limited_in_row >= 3
    failed << y
    next
  end
  next if ENV["ONLY_MISSING"] && !old.empty?
  begin
    sleep PAUSE if idx > 0
    if old.empty?
      res  = fetch(y, "period1=#{s['t'] == 'index' ? 0 : STOCK_START}&period2=#{Time.now.to_i + 86_400}")
      rows = rows_of(res)
      full << y
    else
      res  = fetch(y, "range=1mo")
      recent = rows_of(res)
      raise "最近一个月没有数据" if recent.empty?
      have = old.map { |r| [r[0], r[4].to_f] }.to_h
      clash = recent.any? { |r| (c = have[r[0]]) && c > 0 && (r[4].to_f / c - 1).abs > 0.02 }
      if clash
        warn "  #{y}：最近的价格和已存的对不上（可能拆股），重新下载完整历史"
        res  = fetch(y, "period1=#{s['t'] == 'index' ? 0 : STOCK_START}&period2=#{Time.now.to_i + 86_400}")
        rows = rows_of(res)
        full << y
      else
        rows = old.reject { |r| r[0] >= recent.first[0] } + recent
      end
    end
    raise "数据太少（#{rows.size} 行）" if rows.size < 50
    changed += 1 if write_rows(file, rows)
    m = res["meta"] || {}
    meta_of[y] = { "cur" => m["currency"], "name" => m["longName"] || m["shortName"], "ex" => m["fullExchangeName"] || m["exchangeName"] }
    limited_in_row = 0
  rescue RateLimited => e
    warn "#{y} 失败：#{e.message}（保留原来的数据）"
    failed << y
    limited_in_row += 1
    warn "雅虎连续限流，今天先停下，剩下的明天再试" if limited_in_row == 3
  rescue StandardError => e
    warn "#{y} 失败：#{e.message}（保留原来的数据）"
    failed << y
  end
end

# summary.json：每只的最新价、前一天收盘价、去年最后一个收盘价（算年初至今）和最近 KEEP 个收盘价（读不到的那几只用原来的文件）
old_sum = (JSON.parse(File.read("#{DIR}/summary.json"))["symbols"] rescue {}) || {}
out = {}
LIST.each do |s|
  y = s["y"]
  rows = read_rows("#{DAILY}/#{file_id(y)}.csv")
  next if rows.size < 2
  tail = rows.last(KEEP)
  vols = rows.last(20).map { |r| r[5].to_i }.select(&:positive?)
  m = meta_of[y] || (old_sum[y] || {}).slice("cur", "name", "ex")
  prev_year = rows.reverse_each.find { |r| r[0][0, 4] < rows.last[0][0, 4] }
  out[y] = {
    "file" => "#{file_id(y)}.csv", "first" => rows.first[0], "last" => rows.last[0], "n" => rows.size,
    "c" => tail.last[4].to_f, "p" => tail[-2][4].to_f,
    "y0" => prev_year && prev_year[4].to_f,
    "d0" => tail.first[0], "closes" => tail.map { |r| r[4].to_f },
    "vol20" => vols.empty? ? nil : (vols.sum / vols.size.to_f).round
  }.merge(m.compact)
end
File.write("#{DIR}/summary.json", JSON.generate({ "updated" => Time.now.utc.iso8601, "symbols" => out }) + "\n")

# ---------- 走势对比用的数据 ----------
# 标普 500 从 1871 年起的月度数据：month,close（月平均价）,real（按 CPI 换成最新一个月的购买力，即“扣除通胀”）
SHILLER = "#{DIR}/shiller.csv"
begin
  code, body = get_json("https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv")
  raise "返回 #{code}" unless code == 200
  lines = body.force_encoding("UTF-8").lines.map(&:strip).reject(&:empty?)
  head = lines.shift.split(",")
  ip, ir = head.index("SP500"), head.index("Real Price")
  raise "格式变了（#{head.first(8).join(',')}）" unless head[0] == "Date" && ip && ir
  out_rows = lines.map { |l| c = l.split(","); [c[0][0, 7], c[ip], c[ir]] }.select { |r| r[0] =~ /\A\d{4}-\d{2}\z/ && r[1].to_f > 0 && r[2].to_f > 0 }
  raise "数据太少（#{out_rows.size} 行）" if out_rows.size < 1500
  text = "month,close,real\n" + out_rows.map { |r| [r[0], num(r[1].to_f), num(r[2].to_f)].join(",") }.join("\n") + "\n"
  File.write(SHILLER, text) unless File.exist?(SHILLER) && File.read(SHILLER) == text
rescue StandardError => e
  warn "标普 1871 年起的月度数据读不到：#{e.message}（保留原来的）"
end

# 五位有效数字就够比形状了（文件小一些）
def sig5(v)
  return 0 if v <= 0
  d = [4 - Math.log10(v).floor, 0].max
  d.zero? ? v.round : v.round(d)
end
weekly = {}
LIST.each do |s|
  y = s["y"]
  rows = read_rows("#{DAILY}/#{file_id(y)}.csv")
  next if rows.size < 50
  by = {}
  rows.each do |r|
    yy, mm, dd = r[0].split("-").map(&:to_i)
    d = Date.new(yy, mm, dd)
    by[d + ((5 - d.wday) % 7)] = r[4].to_f   # 这一周的周五
  end
  first, lastw = by.keys.min, by.keys.max
  w, prev, d = [], nil, first
  while d <= lastw
    prev = by[d] || prev                       # 整周休市（比如春节）就用上一周的
    w << sig5(prev)
    d += 7
  end
  weekly[y] = { "d0" => first.iso8601, "last" => rows.last[0], "w" => w }
end
shiller = File.exist?(SHILLER) ? File.readlines(SHILLER, chomp: true).drop(1).map { |l| l.split(",") } : []
wk = { "updated" => Time.now.utc.iso8601, "symbols" => weekly }
wk["shiller"] = { "m0" => shiller[0][0], "p" => shiller.map { |r| sig5(r[1].to_f) }, "r" => shiller.map { |r| sig5(r[2].to_f) } } unless shiller.empty?
# 一只一行，每天的改动在 git 里比较小
File.write("#{DIR}/weekly.json", "{\"updated\":#{wk['updated'].to_json},\"symbols\":{\n" +
  weekly.map { |k, v| "#{k.to_json}:#{JSON.generate(v)}" }.join(",\n") + "\n}" +
  (wk["shiller"] ? ",\n\"shiller\":#{JSON.generate(wk['shiller'])}" : "") + "}\n")

puts "股票：#{LIST.size} 只，#{changed} 个文件有更新#{full.empty? ? '' : "，下载完整历史 #{full.size} 只"}#{failed.empty? ? '' : "，失败 #{failed.size} 只（#{failed.join('、')}）"}"
# 少数几只读不到不算失败（明天再试）；超过五分之一读不到，说明雅虎那边出了问题，让这一步显示失败
abort "失败太多（#{failed.size} / #{LIST.size}），可能雅虎在限流或改了格式" if failed.size > LIST.size / 5
