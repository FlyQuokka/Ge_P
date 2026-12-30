# 股票页的“基本面”：美股和日、韩、欧 ADR 的财报数字
# 放置位置：仓库里的 scripts/update_fundamentals.rb（每日第 ⑭ 步，fundamentals）
#
# 来源：美国证监会 SEC EDGAR 的 XBRL 财报数据（data.sec.gov/api/xbrl/companyfacts，公开、免费，美国政府数据）。
#   美股交季报（10-Q）和年报（10-K）：用最近四个季度合计（年报 + 今年累计 − 去年同期累计）。
#   日、韩、欧的公司在美国只交年报（20-F），只有每年的数字，金额是它们自己的货币。
#   SEC 要求自动程序在请求里写明联系邮箱：从环境变量 SEC_CONTACT 读（GitHub 上存在仓库的 Secrets 里，不写进代码）。
#   没有设置时不下载，只用今天的股价、汇率重算市盈率等。SEC 的规定是每秒不超过 10 个请求，这里每个请求之间等 1.5 秒。
# 汇率：欧洲央行每日参考汇率（ecb.europa.eu，公开数据），把日元、欧元、韩元的每股收益换成美元。
#
# 读：data/stocks/list.json（cik = SEC 公司编号；ads = 1 份 ADR 等于几股原股）、data/stocks/summary.json（最新收盘价）
# 写：data/stocks/fundamentals.json
# 每天只重新下载最久没更新的 PER_DAY 家（默认 8 家，50 家大约一周轮一遍；季报、年报一般一周内就能接上）。
# 本地手动：SEC_CONTACT=邮箱 PER_DAY=60 FORCE=1 ruby scripts/update_fundamentals.rb（全部重下）；SEC_CACHE=目录 先读这个目录里已下载的原始文件。

require "net/http"
require "json"
require "uri"
require "date"
require "time"

DIR      = "data/stocks"
OUT      = "#{DIR}/fundamentals.json"
PER_DAY  = (ENV["PER_DAY"] || 8).to_i
CONTACT  = ENV["SEC_CONTACT"].to_s.strip
CACHE    = ENV["SEC_CACHE"]
FORMS    = %w[10-K 10-K/A 10-Q 10-Q/A 20-F 20-F/A 40-F 40-F/A].freeze

LIST = JSON.parse(File.read("#{DIR}/list.json"))["symbols"].select { |s| s["cik"] }
SUM  = (JSON.parse(File.read("#{DIR}/summary.json"))["symbols"] rescue {})
OLD  = (JSON.parse(File.read(OUT)) rescue {})
old_syms = OLD["symbols"] || {}

def get(url, ua)
  uri = URI(url)
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 20, read_timeout: 120) do |http|
    http.get(uri.request_uri, "User-Agent" => ua)   # Ruby 自动要求、解开 gzip 压缩
  end
  raise "返回 #{res.code}" unless res.code == "200"
  res.body.to_s.force_encoding("UTF-8")
end

# ---------- 从 companyfacts 里取数 ----------
# 概念按优先顺序：同样新的时候用前面的（伯克希尔同时有 Revenues 和只算合同收入的 RevenueFromContract…，要用前者）
CONCEPTS = {
  "rev" => %w[us-gaap:Revenues us-gaap:RevenuesNetOfInterestExpense us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax
              us-gaap:RevenueFromContractWithCustomerIncludingAssessedTax us-gaap:SalesRevenueNet ifrs-full:Revenue ifrs-full:RevenueFromContractsWithCustomers
              ifrs-full:RevenueFromSaleOfGoods],
  # 博通、万事达近年只报 ProfitLoss（含少数股东，差别很小）
  "ni"  => %w[us-gaap:NetIncomeLoss ifrs-full:ProfitLossAttributableToOwnersOfParent us-gaap:ProfitLoss ifrs-full:ProfitLoss],
  "eps" => %w[us-gaap:EarningsPerShareDiluted ifrs-full:DilutedEarningsLossPerShare us-gaap:EarningsPerShareBasicAndDiluted
              ifrs-full:BasicAndDilutedEarningsLossPerShare us-gaap:EarningsPerShareBasic ifrs-full:BasicEarningsLossPerShare],
  "eq"  => %w[us-gaap:StockholdersEquity ifrs-full:EquityAttributableToOwnersOfParent
              us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest ifrs-full:Equity]
}.freeze

# 返回 { [start, end] => [值, 表格类型, 申报日期, 申报编号, cik] }（同一段时间取最新申报的），以及单位。
# cur：只要这个货币的（道达尔的每股收益同时有欧元和美元两套）
def series(docs, key, cur = nil)
  best = nil
  CONCEPTS[key].each_with_index do |full, rank|
    tax, name = full.split(":")
    units = Hash.new { |h, k| h[k] = {} }
    docs.each do |cik, d|
      ((d.dig("facts", tax, name) || {})["units"] || {}).each do |unit, vals|
        vals.each do |v|
          next unless FORMS.include?(v["form"])
          k = [v["start"], v["end"]]
          prev = units[unit][k]
          units[unit][k] = [v["val"].to_f, v["form"], v["filed"], v["accn"], cik] if prev.nil? || v["filed"] > prev[2]
        end
      end
    end
    units.each do |unit, by|
      next if cur && unit.split("/").first != cur
      last = by.keys.map(&:last).max
      best = [last, -rank, unit, by] if best.nil? || ([last, -rank] <=> [best[0], best[1]]) > 0
    end
  end
  best && [best[3], best[2]]
end

def days(k)
  (Date.parse(k[1]) - Date.parse(k[0])).to_i
end

# 到 e 为止 12 个月的数：有一整年的就用它；否则 = 上一个年报 + 今年累计 − 去年同期累计
# 尽量只用同一份报告（或相同拆股口径）里的数字，避免拆股前后跨报告混算（例如 NFLX 10 拆 1 导致 eps0 异常）
def twelve(by, e, kind = nil)
  dur = by.keys.select { |k| k[0] }
  k = dur.find { |x| x[1] == e && (350..380).cover?(days(x)) }
  return by[k][0] if k
  ytd = dur.select { |x| x[1] == e && days(x) < 350 }.max_by { |x| days(x) }
  return nil unless ytd
  st = Date.parse(ytd[0])
  fy = dur.find { |x| (350..380).cover?(days(x)) && ((Date.parse(x[1]) + 1) - st).to_i.abs <= 7 }
  pr = dur.find { |x| (days(x) - days(ytd)).abs <= 7 && ((Date.parse(e) - Date.parse(x[1])).to_i - 365).abs <= 10 }
  return nil unless fy && pr
  # 对每股收益（EPS）做防拆股混算保护：如果 fy 与 ytd/pr 不是同一份报告且量级突变 > 3 倍，放弃跨期拼接
  if kind == "eps"
    fy_v, ytd_v, pr_v = by[fy][0], by[ytd][0], by[pr][0]
    same_ytd_pr = by[ytd][3] == by[pr][3]
    if !same_ytd_pr && pr_v.abs > 0.01 && ytd_v.abs > 0.01
      ratio = (ytd_v / days(ytd)) / (pr_v / days(pr))
      return nil if ratio.abs > 4 || ratio.abs < 0.25
    end
    if by[fy][3] != by[ytd][3] && fy_v.abs > 0.01 && ytd_v.abs > 0.01
      ratio = (ytd_v / days(ytd)) / (fy_v / days(fy))
      return nil if ratio.abs > 4 || ratio.abs < 0.25
    end
  end
  by[fy][0] + by[ytd][0] - by[pr][0]
end

# 一年前那个对应的结束日期
def year_before(by, e)
  ends = by.keys.select { |k| k[0] }.map(&:last).uniq
  ends.select { |x| ((Date.parse(e) - Date.parse(x)).to_i - 365).abs <= 10 }.min_by { |x| ((Date.parse(e) - Date.parse(x)).to_i - 365).abs }
end

def extract(docs)
  ni_by, cur = series(docs, "ni")
  raise "没有净利润数据" unless ni_by
  # 最新的、能算出 12 个月的结束日期（季报公司是最近一个季度，年报公司是最近一个财年）
  ends = ni_by.keys.select { |k| k[0] && days(k) >= 80 }.map(&:last).uniq.sort.reverse
  e = ends.find { |x| twelve(ni_by, x) }
  raise "算不出最近 12 个月的净利润" unless e
  e0 = year_before(ni_by, e)
  src = ni_by.select { |k, _| k[1] == e && k[0] }.values.max_by { |v| v[2] }
  quarterly = src[1].start_with?("10-")
  out = { "cur" => cur, "basis" => quarterly ? "ttm" : "fy", "end" => e, "form" => src[1], "filed" => src[2],
          "url" => "https://www.sec.gov/Archives/edgar/data/#{src[4]}/#{src[3].delete('-')}/#{src[3]}-index.htm",
          "ni" => twelve(ni_by, e, "ni"), "ni0" => e0 && twelve(ni_by, e0, "ni") }
  %w[rev eps].each do |k|
    by, = series(docs, k, cur)
    next unless by
    out[k] = twelve(by, e, k)
    out["#{k}0"] = e0 && twelve(by, e0, k)
  end
  # 如果上年每股收益和净利润符号相反且上年盈利明显，多半是拆股混算，丢掉 eps0
  if out["eps0"] && out["ni0"] && out["ni0"] > 0 && out["eps0"] < 0
    out.delete("eps0")
  end
  eq_by, = series(docs, "eq", cur)
  if eq_by
    k = eq_by.keys.select { |x| x[0].nil? && x[1] <= e && (Date.parse(e) - Date.parse(x[1])).to_i <= 400 }.max_by(&:last)
    out["eq"], out["eq_end"] = eq_by[k][0], k[1] if k
  end
  %w[ni ni0 rev rev0 eq].each { |k| out[k] = out[k].round if out[k] }
  %w[eps eps0].each { |k| out[k] = out[k].round(4) if out[k] }
  out.reject { |_, v| v.nil? }
end

# ---------- 汇率：1 美元兑多少当地货币 ----------
def fx_now(ua)
  x = get("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", ua)
  r = x.scan(/currency='([A-Z]{3})' rate='([\d.]+)'/).map { |c, v| [c, v.to_f] }.to_h
  raise "汇率格式变了" unless r["USD"] && r["JPY"] && r["KRW"]
  { "date" => x[/time='([\d-]+)'/, 1], "USD" => 1.0, "EUR" => (1 / r["USD"]).round(6),
    "JPY" => (r["JPY"] / r["USD"]).round(4), "KRW" => (r["KRW"] / r["USD"]).round(3) }
end

# ---------- 下载 ----------
ua = "Ge_P stock pages #{CONTACT}"
fx = begin
  fx_now("Ge_P stock pages (github.com/FlyQuokka/Ge_P)")
rescue StandardError => e
  warn "汇率读不到：#{e.message}（用上次的）"
  OLD["fx"]
end

today = Date.today.to_s
syms = old_syms.dup
todo = LIST.sort_by { |s| (syms[s["y"]] || {})["fetched"].to_s }
todo = todo.reject { |s| (syms[s["y"]] || {})["fetched"] == today } unless ENV["FORCE"]
todo = todo.first(PER_DAY)
tries = fails = ok = 0
if CONTACT.empty?
  warn "没有设置 SEC_CONTACT（GitHub 仓库的 Secrets），今天不下载财报，只用新的股价重算"
else
  todo.each do |s|
    break if fails >= 2   # 连着两次读不到就停，明天再试（不硬来）
    y = s["y"]
    begin
      docs = Array(s["cik"]).map do |cik|
        cache = CACHE && "#{CACHE}/CIK#{format('%010d', cik)}.json"
        text = if cache && File.exist?(cache) then File.read(cache)
               else
                 sleep 1.5 if tries > 0
                 tries += 1
                 t = get("https://data.sec.gov/api/xbrl/companyfacts/CIK#{format('%010d', cik)}.json", ua)
                 File.write(cache, t) if cache
                 t
               end
        [cik, JSON.parse(text)]
      end
      syms[y] = extract(docs).merge("fetched" => today)
      fails = 0
      ok += 1
    rescue StandardError => e
      warn "#{y} 财报读不到：#{e.message}（保留原来的）"
      fails += 1
    end
  end
end

# ---------- 用最新的股价、汇率算市盈率、市净率、增长 ----------
LIST.each do |s|
  f = syms[s["y"]] or next
  r = SUM[s["y"]] || {}
  ads = (s["ads"] || 1).to_f
  rate = fx && fx[f["cur"]]
  f["ads"] = s["ads"] if s["adr"]
  f["px"], f["px_date"] = r["c"], r["last"]
  f["fx"] = rate if f["cur"] != "USD"
  grow = ->(a, b) { a && b && b > 0 ? (a.to_f / b - 1).round(4) : nil }
  f["rev_yoy"] = grow.call(f["rev"], f["rev0"])
  f["ni_yoy"]  = grow.call(f["ni"], f["ni0"])
  f["margin"]  = f["rev"] && f["ni"] && f["rev"] > 0 ? (f["ni"].to_f / f["rev"]).round(4) : nil
  if rate && f["eps"] && r["c"]
    eps_usd = f["eps"] * ads / rate                 # 每份 ADR（美股是每股）的收益，美元
    f["eps_usd"] = eps_usd.round(4)
    f["pe"] = eps_usd > 0 ? (r["c"] / eps_usd).round(2) : nil
    sh = f["ni"] && f["eps"] != 0 ? f["ni"] / f["eps"] : nil   # 用净利润 ÷ 每股收益估股数
    f["pb"] = sh && sh > 0 && f["eq"] && f["eq"] > 0 ? (r["c"] / (f["eq"] / sh * ads / rate)).round(2) : nil
  else
    %w[eps_usd pe pb].each { |k| f.delete(k) }
  end
  f.reject! { |_, v| v.nil? }
end
syms.select! { |y, _| LIST.any? { |s| s["y"] == y } }

File.write(OUT, "{\"updated\":#{Time.now.utc.iso8601.to_json},\"fx\":#{JSON.generate(fx)},\"symbols\":{\n" +
  syms.sort.map { |k, v| "#{k.to_json}:#{JSON.generate(v)}" }.join(",\n") + "\n}}\n")
puts "基本面：#{syms.size} / #{LIST.size} 家有数据；今天向 SEC 请求 #{tries} 次#{fails > 0 ? "，最后 #{fails} 次失败" : ''}"
# 今天要下载的一家都没成功，这一步才算失败（连续 3 天失败会发邮件提醒）
abort "SEC 的财报一家都没读到" if !CONTACT.empty? && !todo.empty? && ok.zero?
# 没设联系邮箱也算失败：股价照样重算了，但财报不会再更新；连续 3 天会发邮件提醒去补上 Secret
abort "缺少 SEC_CONTACT：请在 GitHub 仓库 Settings → Secrets and variables → Actions 里添加" if CONTACT.empty?
