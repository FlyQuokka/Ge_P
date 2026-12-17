# 股票页和走势对比页的数据更新脚本
# 放置位置：仓库里的 scripts/update_stocks.rb
#
# 数据来源（都是公开网页用的行情接口，不用登录；不是正式的数据接口）：
#   新浪财经：美股（含日、韩、欧公司在美国上市的 ADR、QQQ、美股三大指数）、A 股和 A 股指数、日经 / KOSPI / 欧洲斯托克 50 / DAX / CAC 40
#   腾讯财经：港股和恒生指数、国企指数、恒生科技
#   2026-12-04：雅虎拒绝一切自动请求，东方财富断开 GitHub 服务器的一切请求，用户先后同意换东方财富、再换新浪 + 腾讯（通达信的服务器不给第三方程序 K 线）。
#   历史数据大部分是 2026-12-04 从东方财富下载的（新浪、腾讯有的只给最近几年），以后每天只把新的日子接在后面。
#   规矩：请求少、慢（每只之间等 1.5 秒），被拒绝就停，不换 IP、不伪装来源、不解密加密的数据；读不到时保留原来的数据。
#
# 价格怎么调整（和雅虎的 close 一样：按拆股、送转调整，不按分红调整）：
#   美股：新浪的复权因子文件里 f 变的那天就是拆股日，比例 = 新 f / 旧 f。
#   A 股：新浪的后复权因子（分红、送转都在里面）一次涨 8% 以上的算送转，比例取到不超过它的 0.05 的倍数（去掉同一天的现金分红）。
#   港股：腾讯的“不复权”和“前复权”（加法式：前复权 = 原价 × F + C，F 只在拆股、送转时变）两份比较，F 变了 3% 以上才算拆股。
#   指数不用调整。
#
# 读：data/stocks/list.json（股票清单，手动维护；src = 从哪里下载）
# 写：data/stocks/daily/<代码>.csv   每只一份：date,open,high,low,close,volume（指数从有数据开始，个股从 2010 年开始）
#     data/stocks/summary.json       全部股票的最新价和最近约 300 个交易日的收盘价（首页、选股扫描、自选股用）；hol = 这段时间里没有收盘价的工作日，网页靠它还原每个收盘价的日期
#     data/stocks/weekly.json        全部股票每周最后一个收盘价，从有数据开始（走势对比页 compare.html 在全部历史里找相似走势用）
#     data/stocks/shiller.csv        标普 500 从 1871 年起的月度数据（Robert Shiller 整理，开放数据集 datasets/s-and-p-500，
#                                    ODC-PDDL 公共领域许可；从 GitHub 下载）。读不到就保留原来的文件
#     data/stocks/rates.json         美、中、港、日、韩、欧元区（1999 年以前是德国、法国）央行的政策利率，每月一个数
#                                    （国际清算银行 BIS 的公开数据 WS_CBPOL；走势对比页的“背景因素”用）。读不到就保留原来的文件
#
# 已经有文件的：下载最近约 130 天，和已存的收盘价比（重叠的日子要对得上）；如果中间有新的拆股、送转，已存的价格整体按比例换算；
#   个股对不上就重新下载完整历史，指数对不上就保留原来的（新浪、腾讯的指数历史比已存的短，不能整个换掉）。
# 还没有文件的：下载完整历史。某个来源连着五只都读不到就停下那个来源，剩下的明天再试。
# 不需要安装任何东西：GitHub Actions 自带 Ruby。
#
# 本地手动补下载：ONLY_MISSING=1 只下载还没有文件的那几只；ONLY=AAPL,0700.HK 只更新这几只；PAUSE=3 每只之间多等几秒（默认 1.5 秒）。

require "net/http"
require "json"
require "uri"
require "date"
require "time"

DIR       = "data/stocks"
DAILY     = "#{DIR}/daily"
STOCK_BEG = "2010-01-01"
RECENT    = 130                     # 每天下载最近多少天（日历日）
KEEP      = 300                     # summary.json 里每只留多少个收盘价
PAUSE     = (ENV["PAUSE"] || 1.5).to_f
ONLY      = ENV["ONLY"] && ENV["ONLY"].split(",")
UA        = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
Dir.mkdir(DAILY) unless Dir.exist?(DAILY)

CFG     = JSON.parse(File.read("#{DIR}/list.json"))
LIST    = CFG["symbols"]
MARKETS = CFG["markets"]

# 各市场的收盘时间（当地时间，多留十几分钟）：还没收盘的那根 K 线不完整，不存。ADR 按美股的时间
CLOSE = { "US" => ["America/New_York", "16:15"], "CN" => ["Asia/Shanghai", "15:15"], "HK" => ["Asia/Hong_Kong", "16:25"],
          "JP" => ["Asia/Tokyo", "15:45"], "KR" => ["Asia/Seoul", "15:45"], "EU" => ["Europe/Berlin", "17:55"] }
# 东方财富代码前面的市场号 → 交易所（只用来在页面上显示）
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

# ---------- 下载 ----------
class NotFound < StandardError; end
WAITS = [0, 3, 8, 15]   # 每次重试前等几秒（最多试 4 次）
$tries = $drops = 0

def http_get(url)
  err = nil
  WAITS.each do |w|
    sleep w
    $tries += 1
    begin
      uri = URI(url)
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 20, read_timeout: 60) do |http|
        http.get(uri.request_uri, "User-Agent" => UA)
      end
      return res.body.to_s.force_encoding("UTF-8") if res.code == "200"
      raise NotFound, "没有这个代码（404）" if res.code == "404"
      err = RuntimeError.new("返回 #{res.code}")
    rescue NotFound
      raise
    rescue StandardError => e
      err = e
    end
    $drops += 1
  end
  raise "下载失败（#{err.class}：#{err.message.to_s[0, 80]}）"
end

# 新浪美股：完整历史的日 K（不复权）。返回的是 /*...*/ var _X=([{d,o,h,l,c,v},...]);
def sina_us_bars(sym)
  body = http_get("https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/var%20_#{sym.gsub(/[^A-Za-z0-9]/, '')}=/US_MinKService.getDailyK?symbol=#{URI.encode_www_form_component(sym)}")
  a = JSON.parse(body[body.index("(") + 1...body.rindex(")")])
  raise "没有数据" unless a.is_a?(Array) && !a.empty?
  a.map { |x| Bar.new(x["d"], x["o"].to_f, x["c"].to_f, x["h"].to_f, x["l"].to_f, x["v"].to_f) }
end

# 新浪的复权因子文件：var X= {"total":..,"data":[{"d":日期,"f":因子,...}]} /* 签名 */ → [[日期, f], ...]（从早到晚）
def sina_factors(url)
  body = http_get(url)
  j = JSON.parse(body[body.index("{")..body.rindex("}")])
  (j["data"] || []).map { |x| [x["d"], x["f"].to_f] }.select { |_, f| f > 0 }.sort_by(&:first)
end

# 美股：f 变的那天就是拆股（合股）的日子，比例 = 新 f / 旧 f（苹果 2020-08-31 是 1 / 0.25 = 4）。没有因子文件 = 没拆过股
def sina_us_splits(sym)
  d = sina_factors("https://finance.sina.com.cn/us_stock/company/reinstatement/#{URI.encode_www_form_component(sym)}_qfq.js")
  (1...d.size).map { |i| [d[i][0], d[i][1] / d[i - 1][1]] }.select { |_, x| (x - 1).abs > 0.001 }
rescue NotFound
  []
end

# 新浪 A 股：最近 n 根日 K（不复权，成交量是股）
def sina_cn_bars(sym, n)
  a = JSON.parse(http_get("https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=#{sym}&scale=240&ma=no&datalen=#{n}"))
  raise "没有数据" unless a.is_a?(Array) && !a.empty?
  a.map { |x| Bar.new(x["day"], x["open"].to_f, x["close"].to_f, x["high"].to_f, x["low"].to_f, x["volume"].to_f) }
end

# A 股：后复权因子一次涨 8% 以上的算送转（10 送 1 = 1.1）；比例取到不超过它的 0.05 的倍数，去掉同一天的现金分红（一般不到 7%）
def sina_cn_splits(sym)
  d = sina_factors("https://finance.sina.com.cn/realstock/company/#{sym}/hfq.js")
  ev = []
  (1...d.size).each do |i|
    x = d[i][1] / d[i - 1][1]
    if x >= 1.08
      g = ((x / 0.05) + 0.02).floor * 0.05
      ev << [d[i][0], x / g <= 1.07 ? g.round(2) : x]
    elsif x <= 0.92
      ev << [d[i][0], x]
    end
  end
  ev
end

# 新浪全球指数：最近 n 根日 K（最多给 1000 根）
def sina_gi_bars(sym, n)
  a = JSON.parse(http_get("https://gi.finance.sina.com.cn/hq/daily?symbol=#{sym}&num=#{n}")).dig("result", "data")
  raise "没有数据" unless a.is_a?(Array) && !a.empty?
  a.map { |x| Bar.new(x["d"], x["o"].to_f, x["c"].to_f, x["h"].to_f, x["l"].to_f, x["v"].to_f) }
end

# 腾讯港股：kind = raw 不复权 / qfq 前复权 / idx 指数。每次最多 640 根，按两年一段取（[日期, 开, 收, 高, 低, 量, ...]）
def tx_bars(code, kind, beg, fin)
  out = {}
  d, last = Date.parse(beg), Date.parse(fin)
  while d <= last
    e = [d >> 24, last].min
    url = { "raw" => "https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param=#{code},day,#{d},#{e},640",
            "qfq" => "https://web.ifzq.gtimg.cn/appstock/app/hkfqkline/get?param=#{code},day,#{d},#{e},640,qfq",
            "idx" => "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=#{code},day,#{d},#{e},640,qfq" }[kind]
    v = JSON.parse(http_get(url)).dig("data", code)
    rows = v.is_a?(Hash) ? (v["qfqday"] || v["day"] || []) : []
    rows.each do |x|
      out[x[0]] = Bar.new(x[0], x[1].to_f, x[2].to_f, x[3].to_f, x[4].to_f, x[5].to_f) if x[0] >= d.to_s && x[0] <= e.to_s
    end
    d = e + 1
    sleep 1 if d <= last
  end
  raise "没有数据" if out.empty?
  out.values.sort_by(&:d)
end

def drop_open_bar(bars, s)
  tz, cl = CLOSE[s["adr"] ? "US" : s["m"]] || CLOSE["US"]
  now = local_now(tz)
  bars.pop if bars.any? && bars.last.d == now[0, 10] && now[11, 5] < cl
  bars
end

# ---------- 港股找拆股（东方财富那时验证过的方法） ----------
# 一段日子 [a, b] 里 F 的估计：跨 1–5 天、原价变动够大的那些对 (i, j) 的 Δ复权价 / Δ原价，取中位数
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

# 复权价 = 原价 × F + C，平常 F 不变。某天两者涨跌差了 4% 以上是候选；前后的 F 变了 3% 以上才算拆股，比例 = 新 F / 旧 F
# 返回 [[除权那天的下标, 比例], ...]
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
    elsif lq[e].abs > 0.15 then Math.exp(-lq[e])
    end
  end
  (1...n).select { |i| lq[i].abs > 0.04 }.sort_by { |i| -lq[i].abs }.each do |e|
    next if acc.keys.any? { |k| (k - e).abs <= 3 }
    x = est.call(e)
    acc[e] = x if x && Math.log(x).abs > 0.03
  end
  acc.keys.sort.map { |e| [e, est.call(e) || acc[e]] }.select { |_, x| Math.log(x).abs > 0.02 }
end

# ---------- 拼成文件里的行 ----------
def num(v)
  return "" if v.nil?
  v = v.to_f
  x = v.abs >= 1000 ? v.round(2) : v.abs >= 10 ? v.round(3) : v.round(4)
  s = x.to_s
  s.end_with?(".0") ? s[0..-3] : s
end

def row_of(b, f)
  c = b.c / f
  o = b.o > 0 ? b.o / f : c
  hi = b.h > 0 ? b.h / f : c
  lo = b.l > 0 ? b.l / f : c
  v = (b.v * f).round
  [b.d, num(o), num([hi, o, c].max), num([lo, o, c].min), num(c), v > 0 ? v.to_s : ""]
end

# 下载一只。since = nil：完整历史（个股从 2010 年，指数从有数据开始）；否则只要 since 以后的。
# 返回 [行（按拆股调整到最新的股数）, 这段时间里的拆股 [[日期, 比例], ...]]
def build(s, since)
  kind, code = s["src"].split(":", 2)
  adj = s["t"] == "stock" || s["full"]          # 个股和 ETF（QQQ）要按拆股调整；指数不用
  beg = since || (s["t"] == "index" || s["full"] ? "1900-01-01" : STOCK_BEG)
  fin = (Date.today + 1).to_s
  n = since ? [((Date.today - Date.parse(since)).to_i * 0.75).ceil + 10, 1000].min : 10_000   # 新浪按“最近几根”给
  bars, ev = case kind
             when "sina_us"
               b = sina_us_bars(code)
               [b, adj ? (sleep 0.5; sina_us_splits(code)) : []]
             when "sina_cn"
               b = sina_cn_bars(code, n)
               [b, adj ? (sleep 0.5; sina_cn_splits(code)) : []]
             when "sina_gi"
               [sina_gi_bars(code, n), []]
             when "tx_hki"
               [tx_bars(code, "idx", since || "1990-01-01", fin), []]
             when "tx_hk"
               raw = tx_bars(code, "raw", beg, fin)
               found = []
               if adj
                 sleep 0.5
                 qm = tx_bars(code, "qfq", beg, fin).map { |b| [b.d, b.c] }.to_h
                 ok = raw.each_index.select { |i| qm.key?(raw[i].d) && raw[i].c > 0 }
                 raise "前复权和不复权的日子对不上（#{ok.size} / #{raw.size}）" if ok.size < raw.size * 0.95
                 h = ok.map { |i| qm[raw[i].d] }
                 lift = [0, -h.min].max + h.map(&:abs).sort[h.size / 2]   # 前复权早年可能是负数；整体加一个常数不影响找拆股
                 splits_of(ok.map { |i| raw[i].c }, h.map { |x| x + lift }, 0.001).each { |k, x| found << [raw[ok[k]].d, x] }
               end
               [raw, found]
             else
               raise "不认识的来源 #{s['src']}"
             end
  # list.json 里手动补的拆股（来源没记录的，比如新韩金融 2012-10-15 的 ADR 1 拆 2）；来源前后三天内已经有的不重复算
  if adj && s["splits"]
    s["splits"].each { |d, x| ev += [[d, x.to_f]] unless ev.any? { |e, _| (Date.parse(e) - Date.parse(d)).abs <= 3 } }
    ev = ev.sort_by(&:first)
  end
  bars = bars.select { |b| b.c > 0 && b.d >= beg }.sort_by(&:d).uniq(&:d)
  bars = drop_open_bar(bars, s)
  raise "没有数据" if bars.empty?
  f = Array.new(bars.size, 1.0)
  used = []
  ev.each do |d, x|
    e = bars.index { |b| b.d >= d }
    next if e.nil? || e.zero?
    (0...e).each { |i| f[i] *= x }
    used << [bars[e].d, x]
  end
  rows = bars.each_with_index.map { |b, i| row_of(b, f[i]) }
  # 下载完整历史时：调整后还有一天跌到四成以下或涨到 2.5 倍以上，多半是来源没记录的拆股（比如新浪没有伯克希尔的拆股文件），
  # 那天以前的价格不对，只留那天以后的（每天的更新不这样做，等来源补上拆股记录后会自动换算）
  if since.nil? && adj
    cut = (1...rows.size).select { |i| (x = rows[i][4].to_f / rows[i - 1][4].to_f) < 0.4 || x > 2.5 }.max
    if cut
      warn "  #{s['y']}：#{rows[cut][0]} 单日变成 #{(rows[cut][4].to_f / rows[cut - 1][4].to_f).round(3)} 倍，疑似没记录的拆股，只留这天以后的"
      rows = rows.drop(cut)
    end
  end
  [rows, used]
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

# 已存的行整体乘以 k（新的拆股、送转以后，以前的价格要换算成现在的股数）
def rescale(r, k)
  v = r[5].to_s.empty? ? "" : (r[5].to_f / k).round.to_s
  [r[0], num(r[1].to_f * k), num(r[2].to_f * k), num(r[3].to_f * k), num(r[4].to_f * k), v]
end

class Mismatch < StandardError; end

# 把最近下载的接到已存的后面：重叠的日子收盘价要对得上（允许两天例外）；整体差一个比例 = 中间有新的拆股、送转，已存的按比例换算
def merge(old, recent, s)
  have = old.map { |r| [r[0], r[4].to_f] }.to_h
  ks = recent.map { |r| (c = have[r[0]]) && c > 0 ? r[4].to_f / c : nil }.compact
  raise Mismatch, "和已存的数据重叠的日子太少（#{ks.size} 天）" if ks.size < 5
  k = ks.sort[ks.size / 2]
  off = ks.count { |x| (x / k - 1).abs > 0.015 }
  raise Mismatch, "和已存的数据对不上（#{off} / #{ks.size} 天差 1.5% 以上）" if off > 2
  note = nil
  # 已存的、但来源这次没给的日子（来源还没更新到那天，或者那天的数据坏了，比如 2026-12-05 新浪的 KOSPI 12-04 收盘价变成 0）：保留已存的，不删
  last = recent.last[0]
  tail = old.select { |r| r[0] > last }
  if (k - 1).abs > 0.005
    raise Mismatch, "和已存的数据整体差 #{((k - 1) * 100).round(1)}%" unless s["t"] == "stock" || s["full"]
    # 来源最新一天以后的已存日子：价格离来源最新收盘价近（已经是拆股后的）就不换算，离“没换算的”近才换算
    lc = recent.last[4].to_f
    old = old.map { |r| r[0] > last && ((x = r[4].to_f / lc) - 1).abs < (x - 1 / k).abs ? r : rescale(r, k) }
    note = "以前的价格乘以 #{k.round(5)}（新的拆股、送转）"
  end
  got = recent.map { |r| [r[0], true] }.to_h
  gap = old.count { |r| r[0] >= recent.first[0] && r[0] <= last && !got[r[0]] }
  kept = tail.size + gap
  note = [note, "来源缺 #{kept} 天（#{(old.select { |r| r[0] >= recent.first[0] && !got[r[0]] }.map(&:first)).join('、')}），保留已存的"].compact.join("；") if kept > 0
  rows = old.reject { |r| r[0] >= recent.first[0] && (got[r[0]] || false) } + recent
  [rows.sort_by(&:first), note]
end

# ---------- 逐只更新 ----------
failed, changed, full, splits, jumps, notes = [], 0, [], [], [], []
meta_of = {}
failed_in_row = Hash.new(0)
LIST.each_with_index do |s, idx|
  y = s["y"]
  next if ONLY && !ONLY.include?(y)
  kind = s["src"].to_s.split(":").first
  file = "#{DAILY}/#{file_id(y)}.csv"
  old = read_rows(file)
  next if ENV["ONLY_MISSING"] && !old.empty?
  # 同一个来源连着五只都读不到：它今天不让下载了，这个来源剩下的保留原来的数据，明天再试（不硬来）
  if failed_in_row[kind] >= 5
    failed << y
    next
  end
  begin
    sleep PAUSE if idx > 0
    rows = nil
    unless old.empty?
      recent, = build(s, (Date.parse(old.last[0]) - RECENT).to_s)
      begin
        rows, note = merge(old, recent, s)
        notes << "#{y}：#{note}" if note
      rescue Mismatch => e
        raise "#{e.message}，保留原来的" unless s["t"] == "stock" || s["full"]
        warn "  #{y}：#{e.message}，重新下载完整历史"
      end
    end
    if rows.nil?
      rows, ev = build(s, nil)
      # 重新下载的历史比已存的短（来源的历史不够长，或者疑似拆股被截掉了）：不换，保留原来的
      raise "重新下载的历史从 #{rows.first[0]} 开始，比已存的（#{old.first[0]}）短" if !old.empty? && rows.first[0] > (Date.parse(old.first[0]) + 10).to_s
      full << y
      ev.each { |d, x| splits << "#{y} #{d} #{x >= 1 ? "1 拆 #{x.round(3)}" : "#{(1 / x).round(3)} 合 1"}" }
    end
    raise "数据太少（#{rows.size} 行）" if rows.size < 50
    # 调整后单日涨跌超过 40% 的个股日子列出来，方便检查拆股有没有漏掉（只是提醒，不改数据）
    if s["t"] == "stock"
      rows.last(full.last == y ? rows.size : RECENT).each_cons(2) do |a, b|
        jumps << "#{y} #{b[0]} #{((b[4].to_f / a[4].to_f - 1) * 100).round}%" if a[4].to_f > 0 && (b[4].to_f / a[4].to_f - 1).abs > 0.4
      end
    end
    changed += 1 if write_rows(file, rows)
    meta_of[y] = { "cur" => s["cur"] || (MARKETS[s["m"]] || {})["cur"], "ex" => s["em"] && EXCH[s["em"].split(".")[0]] }
    failed_in_row[kind] = 0
  rescue StandardError => e
    warn "#{y} 失败：#{e.message}（保留原来的数据）"
    failed << y
    failed_in_row[kind] += 1
    warn "#{kind} 连着五只读不到，这个来源今天先停下，剩下的明天再试" if failed_in_row[kind] == 5
  end
end
puts "请求 #{$tries} 次，其中 #{$drops} 次失败后重试"
puts "拆股、送转（这次下载完整历史的那些）：#{splits.join('；')}" unless splits.empty?
# 合并时的说明：可能是按新的拆股、送转换算了以前的价格，也可能是来源缺了几天、保留了已存的（2026-12-06 改了标题，以前只写前一种）
puts "和已存的数据合并时（新的拆股、送转换算，或来源缺的日子保留已存的）：#{notes.join('；')}" unless notes.empty?
warn "调整后单日涨跌超过 40%（请检查）：#{jumps.uniq.join('；')}" unless jumps.empty?

# 收盘价对应的日期（2026-12-16 加入）：d0 到 last 之间「没有收盘价的工作日」（节假日、停牌）。
# 网页（assets/tradedays.js）用 d0、last 和这张表还原 closes 里每个收盘价是哪一天，首页归一化走势和走势对比页的相关性矩阵按日期对齐要用。
def missing_weekdays(dates)
  have = dates.to_h { |d| [d, true] }
  d, last = Date.iso8601(dates.first), Date.iso8601(dates.last)
  out = []
  while d <= last
    out << d.iso8601 unless d.saturday? || d.sunday? || have[d.iso8601]
    d += 1
  end
  out
rescue ArgumentError, TypeError, NoMethodError   # 日期格式不对：不写这张表（网页会按工作日估算并标“约”），不影响其他数据
  nil
end

# summary.json：每只的最新价、前一天收盘价、去年最后一个收盘价（算年初至今）和最近 KEEP 个收盘价（读不到的那几只用原来的文件）
old_sum =(JSON.parse(File.read("#{DIR}/summary.json"))["symbols"] rescue {}) || {}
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
    "d0" => tail.first[0], "hol" => missing_weekdays(tail.map(&:first)), "closes" => tail.map { |r| r[4].to_f },
    "vol20" => vols.empty? ? nil : (vols.sum / vols.size.to_f).round
  }.merge(m.compact)
end
File.write("#{DIR}/summary.json", JSON.generate({ "updated" => Time.now.utc.iso8601, "symbols" => out }) + "\n")

# ---------- 走势对比用的数据 ----------
# 标普 500 从 1871 年起的月度数据：month,close（月平均价）,real（按 CPI 换成最新一个月的购买力，即“扣除通胀”）
SHILLER = "#{DIR}/shiller.csv"
begin
  body = http_get("https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv")
  lines = body.lines.map(&:strip).reject(&:empty?)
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

# 各市场央行的政策利率（每月一个数；走势对比页把选的这段和相似时期的利率周期放在一起比）：国际清算银行 BIS 的公开数据，一次请求
# 地区：US 美联储、CN 中国人民银行、HK 香港金管局、JP 日本银行、KR 韩国银行、XM 欧洲央行（1999 年起）、DE 德国央行和 FR 法国央行（1998 年以前）
RATES = "#{DIR}/rates.json"
RATE_AREAS = %w[US CN HK JP KR XM DE FR]
begin
  body = http_get("https://stats.bis.org/api/v1/data/WS_CBPOL/M.#{RATE_AREAS.join('+')}?format=csv&detail=dataonly&startPeriod=1960-01")
  lines = body.lines.map(&:strip).reject(&:empty?)
  head = lines.shift.to_s.split(",")
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  raise "格式变了（#{head.first(6).join(',')}）" unless ia && it && iv
  by = Hash.new { |h, k| h[k] = {} }
  lines.each do |l|
    c = l.split(",")
    next if c[iv].to_s.empty? || c[iv] == "NaN" || c[it].to_s !~ /\A\d{4}-\d{2}\z/
    by[c[ia]][c[it]] = c[iv].to_f.round(4)
  end
  areas = RATE_AREAS.map do |a|
    ms = by[a].keys.sort
    raise "#{a} 只有 #{ms.size} 个月" if ms.size < 100
    y0, m0 = ms.first.split("-").map(&:to_i)
    y1, m1 = ms.last.split("-").map(&:to_i)
    r = (0..((y1 - y0) * 12 + m1 - m0)).map { |k| t = y0 * 12 + m0 - 1 + k; by[a][format("%04d-%02d", t / 12, t % 12 + 1)] }
    [a, { "m0" => ms.first, "r" => r }]
  end
  # 不写日期：数字没变就不改文件（git 里没有每天的改动）
  text = "{\"src\":\"BIS WS_CBPOL, monthly\",\"areas\":{\n" + areas.map { |a, v| "#{a.to_json}:#{JSON.generate(v)}" }.join(",\n") + "\n}}\n"
  File.write(RATES, text) unless File.exist?(RATES) && File.read(RATES) == text
  puts "政策利率（BIS）：" + areas.map { |a, v| k = v["r"].rindex { |x| !x.nil? }; t = v["m0"].split("-").map(&:to_i); t = t[0] * 12 + t[1] - 1 + k; "#{a} #{v['r'][k]}%（#{format('%04d-%02d', t / 12, t % 12 + 1)}）" }.join("，")
rescue StandardError => e
  warn "政策利率（BIS）读不到：#{e.message}（保留原来的）"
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
# 少数几只读不到不算失败（明天再试）；超过五分之一读不到，说明新浪或腾讯那边出了问题，让这一步显示失败
abort "失败太多（#{failed.size} / #{LIST.size}），可能新浪或腾讯在限流或改了格式" if failed.size > LIST.size / 5
