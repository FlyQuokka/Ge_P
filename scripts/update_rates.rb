# encoding: utf-8
# 利率页数据更新脚本（2026-12-09 加入）
# 放置位置：仓库里的 scripts/update_rates.rb，由 .github/workflows/update-data.yml 每天运行（第 ⑰ 步，要排在第 ⑯ 步国债之后）
#
# 地区（12 个）：AU 澳洲  US 美国  EA 欧元区（1999 起）  DE 德国（1948–1998 是德国央行的利率）  GB 英国  JP 日本  CN 中国
#                CA 加拿大  NZ 新西兰  CH 瑞士  KR 韩国  HK 香港
#
# 生成的文件（都在 data/rates/ 里）：
#   policy_daily.csv  各央行政策利率每次变动一行（date,area,rate；rate 空着 = 从这天起没有政策利率，例如日本 2001–2006 年）。
#                     国际清算银行 BIS（WS_CBPOL，每日）；欧元区用欧洲央行的存款便利利率（ECB 数据库）。脚本自己用，网页不读
#   monthly.csv       每月一行：XXpol 政策利率（当月每天的平均）、XXcpi 通胀（消费物价同比 %，BIS）、XX10 10 年期国债月平均（OECD）
#                     美国 1954 年 7 月以前、英国 1939 年以前的政策利率来自 early.csv
#   quarterly.csv     每季一行：XXgdp 实际 GDP 比上一季 %（OECD；欧元区用欧盟统计局）、XXhp 扣除通胀后的房价比一年前 %（BIS）
#   au_mortgage.csv   澳洲银行标准浮动房贷利率（自住），每月，1959 年起（澳储行表 F5）
#   early.csv         更早的政策利率（不会再变，只在文件不存在时下载一次）：美国纽约联储贴现率 1914–1969、英格兰银行利率 1836–1939
#                     （美国国家经济研究局 NBER 宏观历史数据库，经 FRED）
#   summary.json      每个地区：现在的利率和上一次变动、最近几次变动、加息 / 降息周期、衰退期、最高最低、最新通胀和 10 年期
#
# 平时只下载最近 70 天的每日利率；policy_daily.csv 不存在、或每月 1 号，整份重新下载一次。
# 每一项单独处理；某一项失败时保留它原来的数据，其他照常更新，最后报告哪些失败了。
# 被网站挡住（403、429、验证码）时不重试、不绕过。

require "net/http"
require "json"
require "uri"
require "date"
require "time"

DIR              = "data/rates"
FAILED           = []
FAILED_DETAILS   = []
STEP_HTTP_ERRORS = []
Dir.mkdir(DIR) unless Dir.exist?(DIR)
UA = "Ge_P-data-updater/1.0 (+https://github.com/FlyQuokka/Ge_P)"
TODAY = Date.today

AREAS = %w[AU US EA DE GB JP CN CA NZ CH KR HK]
# 在 BIS 里的代码（欧元区不用 BIS，用欧洲央行的存款便利利率）
BIS_POL = %w[AU US DE GB JP CN CA NZ CH KR HK]
# 从哪天起是正式的目标利率（之前是市场利率，天天在变，不算加息 / 降息周期）。见 BIS 的说明 cbpol_doc.pdf
TARGET_SINCE = {
  "AU" => "1990-01-23", "US" => "1985-12-19", "EA" => "1999-01-01", "DE" => "1948-07-01", "GB" => "1946-01-01",
  "JP" => "1946-01-01", "CN" => "1996-01-01", "CA" => "1994-06-01", "NZ" => "1999-03-17", "CH" => "1946-01-01",
  "KR" => "1999-05-06", "HK" => "1998-09-07"
}
CPI_AREA = { "EA" => "XM" }                       # 其他地区 BIS 代码就是自己
OECD = { "AU" => "AUS", "US" => "USA", "DE" => "DEU", "GB" => "GBR", "JP" => "JPN", "CN" => "CHN", "CA" => "CAN",
         "NZ" => "NZL", "CH" => "CHE", "KR" => "KOR" }
# 美国 1947 年以前没有季度 GDP：用美国国家经济研究局（NBER）认定的衰退期（月份，高峰的下一个月 → 谷底）
US_NBER_EARLY = [["1913-02", "1914-12"], ["1918-09", "1919-03"], ["1920-02", "1921-07"], ["1923-06", "1924-07"], ["1926-11", "1927-11"],
                 ["1929-09", "1933-03"], ["1937-06", "1938-06"], ["1945-03", "1945-10"]]

def download(url, timeout: 180)
  uri = URI(url)
  tries = 0
  hops = 0
  why = nil
  while tries < 3
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 30, read_timeout: timeout) do |http|
        req = Net::HTTP::Get.new(uri.request_uri)
        req["User-Agent"] = UA
        http.request(req)
      end
      if res.is_a?(Net::HTTPRedirection) && hops < 5
        uri = URI.join(uri.to_s, res["location"])
        hops += 1
        next
      end
      return res.body.force_encoding("UTF-8") if res.is_a?(Net::HTTPSuccess)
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

# 读一个简单的 CSV（没有引号里的逗号），返回 [表头, 每行的数组]
def table(text)
  lines = text.sub(/\A﻿/, "").strip.split(/\r?\n/)
  head = lines.shift.split(",").map(&:strip)
  [head, lines.map { |l| l.split(",", -1) }]
end

def read_csv(path)
  return [[], []] unless File.exist?(path)
  table(File.read(path, encoding: "UTF-8"))
end

def fmt(v, d = 3)
  return "" if v.nil?
  s = v.round(d).to_s
  s.sub(/\.0+\z/, "").sub(/(\.\d*?)0+\z/, '\1')
end

# ---------- 1. 政策利率：每次变动一行 ----------
POL_FILE = "#{DIR}/policy_daily.csv"
pol = Hash.new { |h, k| h[k] = [] }   # area => [[date, rate or nil], ...]（只有变动的那天）
asof = {}                              # area => 最后一个有数的日子
if File.exist?(POL_FILE)
  _, rows = read_csv(POL_FILE)
  rows.each { |d, a, r| pol[a] << [d, num(r)] }
end
old_summary = (JSON.parse(File.read("#{DIR}/summary.json")) rescue {})
(old_summary["areas"] || {}).each { |a, s| asof[a] = s["asof"] if s["asof"] }

# 把一串每天的值（[[date, v or nil], ...]，按日期排好）变成“变动点”。空着超过 60 天才算“没有政策利率”（周末、假日、偶尔缺一个月不算）
def to_changes(days, prev = :none)
  out = []
  last = prev
  gap_from = nil
  last_day = nil
  days.each do |d, v|
    if v.nil?
      gap_from ||= d
      next
    end
    # 有的地区没有政策利率的那几年干脆没有数据行（例如日本）：和上一个有数的日子隔了 60 天以上也算
    gap_from ||= (Date.parse(last_day) + 1).to_s if last_day && (Date.parse(d) - Date.parse(last_day)).to_i > 60
    if gap_from && last != :none && !last.nil? && (Date.parse(d) - Date.parse(gap_from)).to_i > 60
      out << [gap_from, nil]
      last = nil
    end
    gap_from = nil
    # 小于 0.005 个百分点的变化不算（BIS 的澳洲等数据偶尔有 5.501、7.249 这样的小数尾巴）
    if last == :none || last.nil? || (v - last).abs >= 0.005
      out << [d, v]
      last = v
    end
    last_day = d
  end
  [out, last_day]
end

def bis_daily(areas, start = nil)
  url = "https://stats.bis.org/api/v1/data/WS_CBPOL/D.#{areas.join('+')}?format=csv&detail=dataonly"
  url += "&startPeriod=#{start}" if start
  text = download(url, timeout: 300) or raise "BIS #{areas.join('+')} 下载失败"
  head, rows = table(text)
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  raise "BIS 的表头变了" unless ia && it && iv
  by = Hash.new { |h, k| h[k] = [] }
  rows.each { |c| by[c[ia]] << [c[it], num(c[iv])] }
  by.each_value { |v| v.sort_by!(&:first) }
  by
end

full = !File.exist?(POL_FILE) || TODAY.day == 1 || ENV["RATES_FULL"] == "1"
step("政策利率（BIS 每日）") do
  # 整份下载：文件不存在、每月 1 号，或者某个地区还没有数据（例如上次整份下载时它失败了）
  whole = full ? BIS_POL : BIS_POL.select { |a| pol[a].empty? }
  whole.each do |a|
    days = bis_daily([a])[a] or raise "BIS 没有 #{a}"
    raise "#{a} 天数太少" if days.size < 1000
    ch, last = to_changes(days)
    pol[a] = ch
    asof[a] = last
    puts "  #{a}：#{days.first[0]} 起 #{ch.size} 次变动，最新 #{last} #{ch.last[1]}"
    sleep 1
  end
  unless full || (BIS_POL - whole).empty?
    start = (TODAY - 70).to_s
    by = bis_daily(BIS_POL - whole, start)
    raise "最近 70 天只有 #{by.size} 个地区" if by.size < (BIS_POL - whole).size - 2
    by.each do |a, days|
      next if whole.include?(a)
      keep = pol[a].select { |d, _| d < start }
      prev = keep.empty? ? :none : keep.last[1]
      ch, last = to_changes(days, prev)
      pol[a] = keep + ch
      asof[a] = last if last
    end
  end
end

step("欧元区：欧洲央行存款便利利率") do
  text = download("https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.DFR.LEV?format=csvdata&detail=dataonly") or raise "下载失败"
  head, rows = table(text)
  it, iv = %w[TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  days = rows.map { |c| [c[it], num(c[iv])] }.select { |_, v| v }.sort_by(&:first)
  raise "欧洲央行只有 #{days.size} 个变动" if days.size < 50
  # 这张表只在利率改的那天有一行，所以不能用“隔了 10 天”判断空档：直接取变动点
  ch = []
  days.each { |d, v| ch << [d, v] if ch.empty? || (ch.last[1] - v).abs > 1e-9 }
  pol["EA"] = ch
  asof["EA"] = TODAY.to_s
end

# BIS 的每日数据要晚一到两周才收录新的日子。澳洲和美国用本国来源补上 BIS 之后的那几天，当天改的利率当天就能看到：
#   澳洲：澳储行表 F1（每日）的现金利率目标；美国：美联储目标区间的上下限（FRED 的 DFEDTARU、DFEDTARL），取中点，和 BIS 一样。
# 下一次 BIS 收录了这些日子，就用 BIS 的。补不上只提醒，不算失败（BIS 的数据还在）。
def top_up(pol, asof, a, days)
  return if pol[a].empty? || asof[a].nil?
  newer = days.select { |d, v| v && d > asof[a] }.sort_by(&:first)
  return if newer.empty?
  ch, last = to_changes(newer, pol[a].last[1].nil? ? :none : pol[a].last[1])
  pol[a] += ch
  puts "  #{a}：补上 #{newer.first[0]} 到 #{last}#{ch.empty? ? '（没有变）' : "，变动 #{ch.map { |d, v| "#{d} #{v}" }.join('、')}"}"
  asof[a] = last
end

begin
  text = download("https://www.rba.gov.au/statistics/tables/csv/f1-data.csv") or raise "下载失败"
  lines = text.delete_prefix([0xFEFF].pack("U")).split(/\r?\n/).map { |l| l.split(",") }
  ids = lines.find { |c| c[0] == "Series ID" } or raise "表格格式变了"
  i = ids.index("FIRMMCRTD") or raise "找不到现金利率目标"
  days = lines.map do |c|
    next unless c[0].to_s =~ /\A(\d{2})-([A-Za-z]{3})-(\d{4})\z/ && (m = Date::ABBR_MONTHNAMES.index($2.capitalize))
    [format("%s-%02d-%s", $3, m, $1), num(c[i])]
  end.compact
  top_up(pol, asof, "AU", days)
rescue => e
  warn "  澳洲现金利率（澳储行表 F1）没补上：#{e.message}"
end

begin
  start = (TODAY - 70).to_s
  text = download("https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFEDTARU,DFEDTARL&cosd=#{start}") or raise "下载失败"
  head, rows = table(text)
  raise "表头变了：#{head.join(',')}" unless head.size >= 3 && head[1] == "DFEDTARU" && head[2] == "DFEDTARL"
  days = rows.map { |c| u, l = num(c[1]), num(c[2]); [c[0], u && l ? ((u + l) / 2).round(4) : nil] }
  top_up(pol, asof, "US", days)
rescue => e
  warn "  美联储目标区间（FRED）没补上：#{e.message}"
end

if pol.values.any? { |v| !v.empty? }
  lines = ["date,area,rate"]
  AREAS.each { |a| pol[a].each { |d, r| lines << "#{d},#{a},#{fmt(r, 4)}" } }
  File.write(POL_FILE, lines.join("\n") + "\n")
end

# 变动点 → 每月平均（按日历天数加权；没有政策利率的日子不算）
def monthly_avg(changes, last_day)
  return {} if changes.empty?
  out = {}
  sum = Hash.new(0.0)
  cnt = Hash.new(0)
  changes.each_with_index do |(d, v), i|
    next if v.nil?
    from = Date.parse(d)
    to = i + 1 < changes.size ? Date.parse(changes[i + 1][0]) - 1 : Date.parse(last_day || d)
    (from..to).each do |day|
      m = day.strftime("%Y-%m")
      sum[m] += v
      cnt[m] += 1
    end
  end
  sum.each_key { |m| out[m] = (sum[m] / cnt[m]).round(3) }
  out
end

# ---------- 2. 每月：政策利率、通胀、10 年期 ----------
MON_FILE = "#{DIR}/monthly.csv"
monthly = Hash.new { |h, k| h[k] = {} }
head, rows = read_csv(MON_FILE)
rows.each { |c| head.each_with_index { |h, i| next if i.zero?; v = num(c[i]); monthly[c[0]][h] = v if v } }

def setcol(monthly, col, pairs)
  monthly.each_value { |h| h.delete(col) }
  pairs.each { |m, v| monthly[m][col] = v }
end

EARLY = "#{DIR}/early.csv"
step("更早的政策利率（NBER，经 FRED；只下载一次）") do
  next if File.exist?(EARLY)
  got = {}
  { "US" => "M13009USM156NNBR", "GB" => "M13013GBM156NNBR" }.each do |a, id|
    text = download("https://fred.stlouisfed.org/graph/fredgraph.csv?id=#{id}") or raise "FRED #{id} 下载失败"
    _, rs = table(text)
    got[a] = rs.map { |d, v| [d[0, 7], num(v)] }.select { |_, v| v }
    raise "#{id} 太少" if got[a].size < 300
    sleep 1
  end
  months = (got["US"] + got["GB"]).map(&:first).uniq.sort
  us = got["US"].to_h
  gb = got["GB"].to_h
  File.write(EARLY, "month,US,GB\n" + months.map { |m| "#{m},#{fmt(us[m])},#{fmt(gb[m])}" }.join("\n") + "\n")
end

step("每月平均政策利率") do
  AREAS.each do |a|
    next if pol[a].empty?
    avg = monthly_avg(pol[a], asof[a])
    pairs = avg.to_a
    if File.exist?(EARLY) && %w[US GB].include?(a)
      eh, er = read_csv(EARLY)
      i = eh.index(a)
      first = avg.keys.min
      er.each { |c| v = num(c[i]); pairs << [c[0], v] if v && c[0] < first }
    end
    setcol(monthly, "#{a}pol", pairs)
  end
end

step("通胀（BIS）") do
  codes = AREAS.map { |a| CPI_AREA[a] || a }.uniq
  text = download("https://stats.bis.org/api/v1/data/WS_LONG_CPI/M.#{codes.join('+')}.771?format=csv&detail=dataonly") or raise "下载失败"
  head, rows = table(text)
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = [] }
  rows.each { |c| v = num(c[iv]); by[c[ia]] << [c[it], v.round(2)] if v }
  raise "只有 #{by.size} 个地区" if by.size < codes.size - 1
  AREAS.each { |a| p = by[CPI_AREA[a] || a]; setcol(monthly, "#{a}cpi", p) unless p.empty? }
end

step("10 年期国债（OECD 长期利率）") do
  keys = OECD.values.join("+")
  text = download("https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_FINMARK,/#{keys}.M.IRLT.PA.....?format=csvfile") or raise "下载失败"
  head, rows = table(text)
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = {} }
  rows.each { |c| v = num(c[iv]); by[c[ia]][c[it]] = v.round(3) if v }
  raise "只有 #{by.size} 个国家" if by.size < OECD.size - 1
  # 日本 1989 年以前、中国 2014 年以前，以及各主要国家 OECD 尚未发布但国债页已有月均值的最新月份，用 data/bonds/monthly.csv 补上
  bh, br = read_csv("data/bonds/monthly.csv")
  { "JP" => "JP10d", "CN" => "CN10d", "AU" => "AU10d", "DE" => "DE10d", "GB" => "GB10d", "US" => "US10d" }.each do |a, col|
    i = bh.index(col) or next
    h = by[OECD[a]]
    first = h.keys.min
    last  = h.keys.max
    br.each do |c|
      v = num(c[i])
      next unless v
      h[c[0]] = v if (%w[JP CN].include?(a) && (first.nil? || c[0] < first)) || (last && c[0] > last)
    end
  end
  OECD.each { |a, o| setcol(monthly, "#{a}10", by[o].to_a) unless by[o].empty? }
  setcol(monthly, "EA10", by["DEU"].select { |m, _| m >= "1999-01" }.to_a)   # 欧元区没有统一的国债：用德国 10 年期（基准）
end

if monthly.any?
  cols = AREAS.flat_map { |a| ["#{a}pol", "#{a}cpi", "#{a}10"] }.select { |c| monthly.any? { |_, h| h.key?(c) } }
  months = monthly.keys.select { |m| cols.any? { |c| monthly[m][c] } }.sort
  File.write(MON_FILE, "month,#{cols.join(',')}\n" + months.map { |m| "#{m}," + cols.map { |c| fmt(monthly[m][c]) }.join(",") }.join("\n") + "\n")
end

# ---------- 3. 每季：GDP、房价 ----------
Q_FILE = "#{DIR}/quarterly.csv"
quarterly = Hash.new { |h, k| h[k] = {} }
head, rows = read_csv(Q_FILE)
rows.each { |c| head.each_with_index { |h, i| next if i.zero?; v = num(c[i]); quarterly[c[0]][h] = v if v } }

step("实际 GDP（OECD 季度）") do
  keys = OECD.values.join("+")
  text = download("https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NAMAIN1@DF_QNA_EXPENDITURE_GROWTH_OECD,/Q..#{keys}.S1..B1GQ......G1.?format=csvfile") or raise "下载失败"
  head, rows = table(text)
  ia, it, iv, ij = %w[REF_AREA TIME_PERIOD OBS_VALUE ADJUSTMENT].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = {} }
  rows.each { |c| v = num(c[iv]); by[c[ia]][c[it]] = v.round(2) if v && (ij.nil? || c[ij] == "Y") }
  raise "只有 #{by.size} 个国家" if by.size < OECD.size - 1
  OECD.each { |a, o| setcol(quarterly, "#{a}gdp", by[o].to_a) unless by[o].empty? }
end

step("欧元区实际 GDP（欧盟统计局）") do
  text = download("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/namq_10_gdp?geo=EA20&unit=CLV_PCH_PRE&s_adj=SCA&na_item=B1GQ&format=JSON&lang=EN") or raise "下载失败"
  j = JSON.parse(text)
  idx = j["dimension"]["time"]["category"]["index"].invert
  pairs = j["value"].map { |k, v| [idx[k.to_i], v.to_f.round(2)] }.select(&:first).sort
  raise "只有 #{pairs.size} 个季度" if pairs.size < 100
  setcol(quarterly, "EAgdp", pairs)
end

step("房价（BIS，扣除通胀，比一年前）") do
  codes = AREAS.map { |a| a == "EA" ? "XM" : a }
  text = download("https://stats.bis.org/api/v1/data/WS_SPP/Q.#{codes.join('+')}.R.771?format=csv&detail=dataonly") or raise "下载失败"
  head, rows = table(text)
  ia, it, iv = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = [] }
  rows.each { |c| v = num(c[iv]); by[c[ia]] << [c[it], v.round(2)] if v }
  raise "只有 #{by.size} 个地区" if by.size < codes.size - 2
  AREAS.each { |a| p = by[a == "EA" ? "XM" : a]; setcol(quarterly, "#{a}hp", p) unless p.empty? }
end

if quarterly.any?
  cols = AREAS.flat_map { |a| ["#{a}gdp", "#{a}hp"] }.select { |c| quarterly.any? { |_, h| h.key?(c) } }
  qs = quarterly.keys.select { |q| cols.any? { |c| quarterly[q][c] } }.sort
  File.write(Q_FILE, "quarter,#{cols.join(',')}\n" + qs.map { |q| "#{q}," + cols.map { |c| fmt(quarterly[q][c], 2) }.join(",") }.join("\n") + "\n")
end

# ---------- 4. 澳洲银行标准浮动房贷利率（澳储行 F5） ----------
step("澳洲房贷利率（澳储行 F5）") do
  text = download("https://www.rba.gov.au/statistics/tables/csv/f5-data.csv") or raise "下载失败"
  lines = text.sub(/\A﻿/, "").split(/\r?\n/)
  hi = lines.index { |l| l.start_with?("Series ID") } or raise "找不到 Series ID 行"
  ids = lines[hi].split(",")
  i = ids.index("FILRHLBVS") or raise "找不到标准浮动房贷利率 FILRHLBVS"
  out = []
  lines[(hi + 1)..-1].each do |l|
    c = l.split(",")
    v = num(c[i])
    d = (Date.strptime(c[0], "%d-%b-%Y") rescue nil)
    out << [d.strftime("%Y-%m"), v] if d && v
  end
  raise "只有 #{out.size} 个月" if out.size < 700
  File.write("#{DIR}/au_mortgage.csv", "month,svr\n" + out.map { |m, v| "#{m},#{fmt(v)}" }.join("\n") + "\n")
end

# ---------- 5. 汇总：现在、周期、衰退 ----------
def months_between(a, b)
  (Date.parse(b) - Date.parse(a)).to_f / 30.4375
end

# 加息 / 降息周期：同一个方向的连续变动算一轮（中间暂停不算结束），方向反过来或者没有政策利率了就结束
def cycles(changes, since)
  list = changes.select { |d, _| d >= since }
  # 维持不到 10 天且很快反向折回的毛刺不算一次变动（例如香港 2022 年 12 月按同业拆息公式算出、只用了一两天的 4.28%、4.34%），
  # 但同方向连续加息 / 降息（如加拿大 1994–95 年、美联储 2008-01-22 紧急降息）要保留，不能一刀切删掉。
  loop do
    kept = []
    removed = false
    list.each_with_index do |(d, v), i|
      prev_v = kept.last && kept.last[1]
      nxt = list[i + 1]
      if v && prev_v && nxt && nxt[1] && (Date.parse(nxt[0]) - Date.parse(d)).to_i < 10 &&
         (v - prev_v) * (nxt[1] - v) < 0
        removed = true
        next
      end
      kept << [d, v]
    end
    list = kept
    break unless removed
  end
  out = []
  cur = nil
  prev = nil
  list.each do |d, v|
    if v.nil? || prev.nil?
      out << cur if cur
      cur = nil
      prev = v
      next
    end
    diff = v - prev
    next if diff.abs < 0.005   # 去掉小波动后，前后可能是同一个数
    dir = diff > 0 ? 1 : -1
    if cur && cur["dir"] == dir
      cur["end"] = d
      cur["to"] = v
      cur["n"] += 1
    else
      out << cur if cur
      cur = { "dir" => dir, "start" => d, "end" => d, "from" => prev, "to" => v, "n" => 1 }
    end
    prev = v
  end
  out << cur if cur
  out.each do |c|
    c["size"] = (c["to"] - c["from"]).round(3)
    c["months"] = months_between(c["start"], c["end"]).round(1)
    c["from"] = c["from"].round(3)
    c["to"] = c["to"].round(3)
  end
  out
end

def quarter_months(q)   # "2008-Q3" → ["2008-07", "2008-09"]
  y, n = q.split("-Q").map(&:to_i)
  [format("%04d-%02d", y, n * 3 - 2), format("%04d-%02d", y, n * 3)]
end

# 衰退：实际 GDP 连续两个季度（或以上）比上一季下降
def recessions(qs)
  out = []
  run = []
  qs.each do |q, v|
    if v < 0
      run << q
    else
      out << [run.first, run.last] if run.size >= 2
      run = []
    end
  end
  out << [run.first, run.last] if run.size >= 2
  out.map { |a, b| { "from" => quarter_months(a)[0], "to" => quarter_months(b)[1], "q" => [a, b] } }
end

step("汇总") do
  summary = { "updated" => Time.now.utc.iso8601, "areas" => {} }
  AREAS.each do |a|
    s = {}
    ch = pol[a]
    unless ch.empty?
      last = ch.last
      s["asof"] = asof[a]
      if last[1].nil?
        s["rate"] = nil
      else
        s["rate"] = last[1]
        s["since"] = last[0]
        s["prev"] = ch[-2][1] if ch.size > 1 && !ch[-2][1].nil?
      end
      target = ch.select { |d, _| d >= TARGET_SINCE[a] }
      s["recent"] = target.last(14)
      cy = cycles(ch, TARGET_SINCE[a])
      s["cycles"] = cy
      s["target_since"] = TARGET_SINCE[a]
    end
    pm = monthly.keys.sort.map { |m| [m, monthly[m]["#{a}pol"]] }.select { |_, v| v }
    if pm.any?
      hi = pm.max_by { |_, v| v }
      lo = pm.min_by { |_, v| v }
      s["first_month"] = pm.first[0]
      s["max"] = { "m" => hi[0], "v" => hi[1] }
      s["min"] = { "m" => lo[0], "v" => lo[1] }
    end
    %w[cpi 10].each do |k|
      v = monthly.keys.sort.reverse.find { |m| monthly[m]["#{a}#{k}"] }
      s[k == "10" ? "y10" : k] = { "m" => v, "v" => monthly[v]["#{a}#{k}"] } if v
    end
    hpq = quarterly.keys.sort.reverse.find { |q| quarterly[q]["#{a}hp"] }
    s["hp"] = { "q" => hpq, "v" => quarterly[hpq]["#{a}hp"] } if hpq
    gq = quarterly.keys.sort.map { |q| [q, quarterly[q]["#{a}gdp"]] }.select { |_, v| v }
    if gq.any?
      s["gdp_from"] = gq.first[0]
      s["gdp_to"] = gq.last[0]
      s["recessions"] = recessions(gq)
    end
    s["recessions_early"] = US_NBER_EARLY.map { |f, t| { "from" => f, "to" => t } } if a == "US"
    # 首页卡片的小图：澳洲最近 10 年的月平均
    s["spark"] = pm.last(120).map { |m, v| [m, v.round(3)] } if a == "AU" && pm.any?
    summary["areas"][a] = s
  end
  File.write("#{DIR}/summary.json", JSON.generate(summary) + "\n")
  ar = summary["areas"]
  puts "汇总：澳洲 #{ar['AU']['rate']}%（#{ar['AU']['since']} 起），美国 #{ar['US']['rate']}%，欧元区 #{ar['EA']['rate']}%，日本 #{ar['JP']['rate']}%"
end

if ENV["RUNNER_TEMP"] && !FAILED_DETAILS.empty?
  File.write(File.join(ENV["RUNNER_TEMP"], "ge_p_err_rates.txt"), FAILED_DETAILS.join("、"))
end
abort "这些项目失败，已保留旧数据：#{FAILED.join('、')}" unless FAILED.empty?
puts "全部完成"
