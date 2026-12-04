# 股票页和走势对比页的数据更新脚本
# 放置位置：仓库里的 scripts/update_stocks.rb
#
# 数据来源：东方财富（push2his.eastmoney.com）公开行情接口的每日 K 线（开、高、低、收、成交量），不用登录。
#   用户 2026-12-04 同意股票页和走势对比页用东方财富作为“只用公开数据”原则的例外（六个市场没有公开免费的数据源；
#   原来用的雅虎财经拒绝一切自动下载，换掉了）。它不是正式的数据接口：某只读不到时保留它原来的数据，其他照常更新，
#   不绕过任何限制。东方财富的服务器经常直接断开连接，所以每次请求最多试 8 次，越等越久；
#   连着五只都下载不到就停下，剩下的明天再试。
#
# 价格怎么调整：
#   东方财富只有“不复权”和“前/后复权”。它的复权是加法式的（后复权 = 原价 × F + C：F 只在拆股、送转、配股时变，
#   C 在每次分红时变），前复权早年会变成负数，不能直接用。所以个股下载“不复权”和“后复权”两份，
#   从两者涨跌的比例找出拆股、送转的日子和比例，自己只按拆股、送转调整（和雅虎的 close 一样：不按分红调整）。
#   指数不用调整。A 股的成交量单位是“手”，乘 100 换成股。
#   日、韩、欧本地上市的个股东方财富没有，清单里用这些公司在美国上市的 ADR（美元价，adr = true）。
#
# 读：data/stocks/list.json（股票清单，手动维护；em = 东方财富代码）
# 写：data/stocks/daily/<代码>.csv   每只一份：date,open,high,low,close,volume（指数从有数据开始，个股从 2010 年开始）
#     data/stocks/summary.json       全部股票的最新价和最近约 300 个交易日的收盘价（首页、选股扫描、自选股用）
#     data/stocks/weekly.json        全部股票每周最后一个收盘价，从有数据开始（走势对比页 compare.html 在全部历史里找相似走势用）
#     data/stocks/shiller.csv        标普 500 从 1871 年起的月度数据（Robert Shiller 整理，开放数据集 datasets/s-and-p-500，
#                                    ODC-PDDL 公共领域许可；从 GitHub 下载）。读不到就保留原来的文件
#
# 第一次运行（或某只新加进清单）下载完整历史；以后每天只下载最近 90 天，接在后面。
# 最近的价格和已存的对不上（新的拆股、送转，或者东方财富改了历史）就重新下载这只的完整历史，重新算调整。
# 不需要安装任何东西：GitHub Actions 自带 Ruby。
#
# 本地手动补下载（不是每天的自动运行）：ONLY_MISSING=1 只下载还没有文件的那几只（中断后接着下），
# PAUSE=3 每只之间多等几秒（默认 1 秒）。例：ONLY_MISSING=1 PAUSE=3 ruby scripts/update_stocks.rb

require "net/http"
require "json"
require "uri"
require "date"
require "time"

DIR       = "data/stocks"
DAILY     = "#{DIR}/daily"
STOCK_BEG = "20100101"
KEEP      = 300                     # summary.json 里每只留多少个收盘价
PAUSE     = (ENV["PAUSE"] || 1).to_f
UA        = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
Dir.mkdir(DAILY) unless Dir.exist?(DAILY)

CFG     = JSON.parse(File.read("#{DIR}/list.json"))
LIST    = CFG["symbols"]
MARKETS = CFG["markets"]

# 各市场的收盘时间（当地时间，多留十几分钟）：还没收盘的那根 K 线不完整，不存。ADR 按美股的时间
CLOSE = { "US" => ["America/New_York", "16:15"], "CN" => ["Asia/Shanghai", "15:15"], "HK" => ["Asia/Hong_Kong", "16:25"],
          "JP" => ["Asia/Tokyo", "15:45"], "KR" => ["Asia/Seoul", "15:45"], "EU" => ["Europe/Berlin", "17:55"] }
# 东方财富代码前面的市场号 → 交易所
EXCH = { "105" => "NASDAQ", "106" => "NYSE", "107" => "NYSE American", "1" => "SSE", "0" => "SZSE", "116" => "HKEX" }

Bar = Struct.new(:d, :o, :c, :h, :l, :v)

def file_id(y)
  y.sub("^", "_")
end

def local_now(tz)
  old = ENV["TZ"]
  ENV["TZ"] = tz
  Time.now.strftime("%F %H:%M")
ensure
  ENV["TZ"] = old
end

def get_json(url)
  uri = URI(url)
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 20, read_timeout: 60) do |http|
    http.get(uri.request_uri, "User-Agent" => UA, "Accept" => "application/json")
  end
  [res.code.to_i, res.body]
end

class NoData < StandardError; end

WAITS = [0, 3, 5, 8, 12, 18, 25, 30]   # 每次重试前等几秒
$tries = $drops = 0

# 东方财富的日 K：fqt 0 = 不复权，2 = 后复权；beg = 从哪天起（"0" = 有数据开始）。
# 连接被断开（很常见，A 股交易时间更多）就等一会儿再试，最多 8 次，越等越久；返回“没有数据”不再试
def fetch(em, fqt, beg)
  url = "https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=#{em}&fields1=f1,f2,f3" \
        "&fields2=f51,f52,f53,f54,f55,f56&klt=101&fqt=#{fqt}&beg=#{beg}&end=20500101"
  err = nil
  WAITS.each do |w|
    sleep w
    $tries += 1
    begin
      code, body = get_json(url)
      raise "返回 #{code}" unless code == 200
      d = JSON.parse(body)["data"]
      raise NoData, "没有数据" unless d && d["klines"].is_a?(Array) && !d["klines"].empty?
      return d
    rescue NoData
      raise
    rescue StandardError => e
      err = e
      $drops += 1
    end
  end
  raise "下载失败（#{err.class}：#{err.message.to_s[0, 80]}）"
end

# "2026-12-03,349.485,346.850,349.485,343.720,33543945"（日期、开、收、高、低、量）→ Bar
def parse(data)
  data["klines"].map do |l|
    x = l.split(",")
    Bar.new(x[0], x[1].to_f, x[2].to_f, x[3].to_f, x[4].to_f, x[5].to_f)
  end.select { |b| b.c > 0 }
end

# 价格的最小变动单位（看最近的价格有几位小数）
def tick_of(data)
  dec = data["klines"].last(50).map { |l| c = l.split(",")[2]; i = c.index("."); i ? c.size - i - 1 : 0 }.max || 2
  10.0**-dec
end

def drop_open_bar(bars, s)
  tz, cl = CLOSE[s["adr"] ? "US" : s["m"]] || CLOSE["US"]
  now = local_now(tz)
  bars.pop if bars.any? && bars.last.d == now[0, 10] && now[11, 5] < cl
  bars
end

# 一段日子 [a, b] 里 F 的估计：跨 1–5 天、原价变动够大的那些对 (i, j) 的 Δ后复权 / Δ原价，取中位数
# （分红那天 C 会变，混进来的少数几对被中位数排除；变动太小的对，四舍五入的误差太大，不用）
def f_level(r, h, a, b, tick)
  s = []
  (a...b).each do |i|
    ((i + 1)..[i + 5, b].min).each do |j|
      dr = r[j] - r[i]
      next if dr.abs < [15 * tick, 0.01 * r[i]].max
      s << (h[j] - h[i]) / dr
    end
  end
  return nil if s.size < 5
  s.sort!
  s[s.size / 2]
end

# 找拆股、送转：后复权 = 原价 × F + C，平常 F 不变。某天原价和后复权的涨跌差了 4% 以上就是候选
# （拆股、送转、大额分红，或者 C 很大时的大涨大跌）；比较这天之前和之后的 F，变了 3% 以上才算拆股或送转，比例 = 新 F / 旧 F。
# 先处理差得最多的；最后每个都用截在相邻拆股处的前后窗口再算一遍比例。
# 返回 [[除权那天的下标, 比例], ...]（比例 > 1：一股变多股，之前的价格要除以它；< 1：合股）
def splits_of(r, h, tick)
  n = r.size
  lq = Array.new(n, 0.0)
  (1...n).each { |i| lq[i] = Math.log((r[i] / r[i - 1]) / (h[i] / h[i - 1])) }
  acc = {}
  est = lambda do |e|
    prev = acc.keys.select { |k| k < e }.max || 0
    nxt  = acc.keys.select { |k| k > e }.min || n
    fb = f_level(r, h, [prev, e - 60].max, e - 1, tick)
    fa = f_level(r, h, e, [nxt - 1, e + 60].min, tick)
    if fb && fa && fb > 0 && fa > 0 then fa / fb
    elsif lq[e].abs > 0.15 then Math.exp(-lq[e])     # 前后的日子太少（刚上市、刚拆股）：大比例的拆股直接用当天的差
    end
  end
  (1...n).select { |i| lq[i].abs > 0.04 }.sort_by { |i| -lq[i].abs }.each do |e|
    next if acc.keys.any? { |k| (k - e).abs <= 3 }
    x = est.call(e)
    acc[e] = x if x && Math.log(x).abs > 0.03
  end
  acc.keys.sort.map { |e| [e, est.call(e) || acc[e]] }.select { |_, x| Math.log(x).abs > 0.02 }
end

# 价格只留需要的小数位
def num(v)
  return "" if v.nil?
  v = v.to_f
  x = v.abs >= 1000 ? v.round(2) : v.abs >= 10 ? v.round(3) : v.round(4)
  s = x.to_s
  s.end_with?(".0") ? s[0..-3] : s
end

# 下载一只从 beg 起的日 K，按拆股、送转调整 → [[date, open, high, low, close, volume], ...]（字符串，和文件里一样）, 拆股列表
def build(s, beg)
  em = s["em"]
  adj = !(s["t"] == "index" && em !~ /\A10[5-7]\./)     # 个股和 ETF 要按拆股调整；指数不用
  d0 = fetch(em, 0, beg)
  raw = drop_open_bar(parse(d0), s)
  f = Array.new(raw.size, 1.0)
  ev = []
  if adj && raw.size > 1
    sleep 0.5
    hm = {}
    parse(fetch(em, 2, beg)).each { |b| hm[b.d] = b.c }
    ok = raw.each_index.select { |i| hm[raw[i].d].to_f > 0 }
    raise "后复权和不复权的日子对不上（#{ok.size} / #{raw.size}）" if ok.size < raw.size * 0.95
    splits_of(ok.map { |i| raw[i].c }, ok.map { |i| hm[raw[i].d] }, tick_of(d0)).each do |k, x|
      e = ok[k]
      (0...e).each { |i| f[i] *= x }
      ev << [raw[e].d, x]
    end
  end
  mult = em =~ /\A[01]\./ ? 100 : 1                      # A 股（沪、深）的成交量是“手”
  rows = raw.each_with_index.map do |b, i|
    c = b.c / f[i]
    o = b.o > 0 ? b.o / f[i] : c
    hi = b.h > 0 ? b.h / f[i] : c
    lo = b.l > 0 ? b.l / f[i] : c
    v = (b.v * f[i] * mult).round
    [b.d, num(o), num([hi, o, c].max), num([lo, o, c].min), num(c), v > 0 ? v.to_s : ""]
  end
  [rows, ev]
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

failed, changed, full, splits, jumps = [], 0, [], [], []
meta_of = {}
failed_in_row = 0
LIST.each_with_index do |s, idx|
  y = s["y"]
  file = "#{DAILY}/#{file_id(y)}.csv"
  old = read_rows(file)
  next if ENV["ONLY_MISSING"] && !old.empty?
  # 连着五只都下载不到：东方财富今天不让下载了，剩下的保留原来的数据，明天再试（不硬来）
  if failed_in_row >= 5
    failed << y
    next
  end
  begin
    sleep PAUSE if idx > 0
    rows = nil
    unless old.empty?
      recent, = build(s, (Date.parse(old.last[0]) - 90).strftime("%Y%m%d"))
      # 前 25 天只用来找拆股，不比较（拆股太靠前的话，前面的日子不够判断）；后面的每天都要和已存的收盘价对得上
      raise "最近 90 天的数据太少（#{recent.size} 行）" if recent.size < 30
      check = recent.drop(25)
      have = old.map { |r| [r[0], r[4].to_f] }.to_h
      if check.any? { |r| (c = have[r[0]]) && c > 0 && (r[4].to_f / c - 1).abs > 0.01 }
        warn "  #{y}：最近的价格和已存的对不上（可能拆股、送转），重新下载完整历史"
      else
        rows = old.reject { |r| r[0] >= check.first[0] } + check
      end
    end
    if rows.nil?
      rows, ev = build(s, s["t"] == "index" || s["full"] ? "0" : STOCK_BEG)
      full << y
      ev.each { |d, x| splits << "#{y} #{d} #{x >= 1 ? "1 拆 #{x.round(3)}" : "#{(1 / x).round(3)} 合 1"}" }
    end
    raise "数据太少（#{rows.size} 行）" if rows.size < 50
    # 调整后单日涨跌超过 40% 的个股日子列出来，方便检查拆股有没有漏掉（只是提醒，不改数据）
    if s["t"] == "stock"
      rows.each_cons(2) { |a, b| jumps << "#{y} #{b[0]} #{((b[4].to_f / a[4].to_f - 1) * 100).round}%" if a[4].to_f > 0 && (b[4].to_f / a[4].to_f - 1).abs > 0.4 }
    end
    changed += 1 if write_rows(file, rows)
    meta_of[y] = { "cur" => s["cur"] || (MARKETS[s["m"]] || {})["cur"], "ex" => EXCH[s["em"].split(".")[0]] }
    failed_in_row = 0
  rescue StandardError => e
    warn "#{y} 失败：#{e.message}（保留原来的数据）"
    failed << y
    failed_in_row += 1
    warn "连着五只下载不到，今天先停下，剩下的明天再试" if failed_in_row == 5
  end
end
puts "请求东方财富 #{$tries} 次，其中 #{$drops} 次被断开或出错（断开后会等一会儿再试）"
puts "拆股、送转（这次重新下载完整历史的那些）：#{splits.join('；')}" unless splits.empty?
warn "调整后单日涨跌超过 40%（请检查）：#{jumps.uniq.join('；')}" unless jumps.empty?

# summary.json：每只的最新价、前一天收盘价、去年最后一个收盘价（算年初至今）和最近 KEEP 个收盘价（读不到的那几只用原来的文件）
old_sum = (JSON.parse(File.read("#{DIR}/summary.json"))["symbols"] rescue {}) || {}
out = {}
LIST.each do |s|
  y = s["y"]
  rows = read_rows("#{DAILY}/#{file_id(y)}.csv")
  next if rows.size < 2
  tail = rows.last(KEEP)
  vols = rows.last(20).map { |r| r[5].to_i }.select(&:positive?)
  m = meta_of[y] || (old_sum[y] || {}).slice("cur", "ex")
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
# 少数几只读不到不算失败（明天再试）；超过五分之一读不到，说明东方财富那边出了问题，让这一步显示失败
abort "失败太多（#{failed.size} / #{LIST.size}），可能东方财富在限流或改了格式" if failed.size > LIST.size / 5
