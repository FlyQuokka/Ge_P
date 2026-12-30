# 汇率页数据更新脚本（每日汇率本身由 update_commodities.rb 下载，在 data/commodities/fx_daily.csv）
# 放置位置：仓库里的 scripts/update_fx.rb
#
# 生成 2 个文件（都在 data/fx/ 里）：
#   policy_rates.csv  四家央行的政策利率，每次变动记一行（date,bank,rate）               —— 国际清算银行 BIS（WS_CBPOL）
#                     bank：AU 澳洲储备银行 / US 美联储（目标区间中值）/ CN 中国人民银行 / XM 欧洲央行
#   calendar.json     接下来约 13 个月的议息日期和公布时间（UTC）                         —— 各央行官网的会议日程
#                     澳储行、美联储、欧洲央行从官网读；中国 LPR 按规则算（每月 20 日 9:00，遇周末顺延）
#
# 每一项单独处理；某一项失败时保留它原来的内容，其他照常更新，最后报告哪些失败了。
# 不需要安装任何东西：GitHub Actions 自带 Ruby。

require "net/http"
require "json"
require "uri"
require "date"
require "time"

DIR              = "data/fx"
FAILED           = []
FAILED_DETAILS   = []
STEP_HTTP_ERRORS = []
Dir.mkdir(DIR) unless Dir.exist?(DIR)

def download(url)
  uri = URI(url)
  why = nil
  5.times do
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 30, read_timeout: 120) do |http|
        http.get(uri.request_uri, "User-Agent" => "Mozilla/5.0")
      end
      if res.is_a?(Net::HTTPRedirection)
        uri = URI.join(uri.to_s, res["location"])
        next
      end
      return res.body.force_encoding("UTF-8") if res.is_a?(Net::HTTPSuccess)
      why = "HTTP #{res.code}"
    rescue StandardError => e
      why = e.class.to_s
      warn "  下载出错 #{e.class}：#{url}"
    end
    sleep 5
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

# 某个城市当地时间 → UTC（用系统的时区资料）
def zoned_utc(date, hh, mm, tz)
  old = ENV["TZ"]
  ENV["TZ"] = tz
  t = Time.local(date.year, date.month, date.day, hh, mm)
  t.utc.iso8601
ensure
  ENV["TZ"] = old
end

MONTHS = %w[january february march april may june july august september october november december]
month_no = ->(name) { p = name.to_s.strip.downcase[0, 3]; i = p.size == 3 && MONTHS.index { |m| m.start_with?(p) }; i ? i + 1 : nil }
text_of = ->(html) { html.gsub(/<[^>]*>/, " ").gsub("&ndash;", "–").gsub("&nbsp;", " ").gsub("&amp;", "&").gsub(/\s+/, " ").strip }

# ---------- 1. 政策利率（BIS，每天的数，只留下变动的那几天） ----------
step("政策利率（BIS）") do
  csv = download("https://stats.bis.org/api/v1/data/WS_CBPOL/D.AU+US+CN+XM?format=csv&detail=dataonly&startPeriod=1990-01-01") or raise "下载失败"
  lines = csv.strip.split(/\r?\n/)
  head  = lines.shift.split(",")
  i_area, i_t, i_v = %w[REF_AREA TIME_PERIOD OBS_VALUE].map { |c| head.index(c) }
  by = Hash.new { |h, k| h[k] = [] }
  lines.each do |l|
    c = l.split(",")
    next if c[i_v].to_s.empty? || c[i_v] == "NaN"
    by[c[i_area]] << [c[i_t], c[i_v].to_f]
  end
  out = []
  %w[AU US CN XM].each do |bank|
    rows = by[bank].sort
    rows = rows.select { |d, _| d >= "1990-01-23" } if bank == "AU"   # 1990-01-23 起澳储行公布现金利率目标；更早的是每天的市场利率
    raise "#{bank} 数据太少" if rows.size < 1000
    prev = nil
    rows.each do |d, v|
      next if prev && (v - prev).abs < 1e-9
      out << [d, bank, v.round(4)]
      prev = v
    end
  end
  out.sort_by! { |d, b, _| [d, b] }
  File.write("#{DIR}/policy_rates.csv", (["date,bank,rate"] + out.map { |r| r.join(",") }).join("\n") + "\n")
  last = %w[AU US CN XM].map { |b| r = out.select { |x| x[1] == b }.last; "#{b} #{r[2]}%（#{r[0]}）" }
  puts "政策利率：#{out.size} 次变动；最新 #{last.join('，')}"
end

# ---------- 2. 议息日程 ----------
today   = Date.today
horizon = today >> 13
cal_file = "#{DIR}/calendar.json"
old_cal = (JSON.parse(File.read(cal_file))["events"] rescue []) || []
events  = {}   # bank => [ { date, utc } ]

# 澳储行：官网表格「Board meeting schedule 年份」，货币政策委员会开两天，第二天下午 2:30（悉尼时间）公布
step("澳储行议息日程") do
  html = download("https://www.rba.gov.au/schedules-events/board-meeting-schedules.html") or raise "下载失败"
  list = []
  html.scan(/Board meeting schedule (\d{4})\s*<\/caption>(.*?)<\/table>/m).each do |year, table|
    table.scan(/<tr>(.*?)<\/tr>/m).each do |(row)|
      tds = row.scan(/<td[^>]*>(.*?)<\/td>/m).map { |(x)| text_of.(x) }
      next if tds.empty? || tds[0].empty?
      last = tds[0].split("–").last.strip            # "8–9 February" → "9 February"；"31 July–1 August" → "1 August"
      m = last.match(/(\d{1,2})\s+([A-Za-z]+)/) or next
      mon = month_no.(m[2]) or next
      d = Date.new(year.to_i, mon, m[1].to_i)
      list << { "date" => d.iso8601, "utc" => zoned_utc(d, 14, 30, "Australia/Sydney") }
    end
  end
  raise "没找到会议日期" if list.size < 8
  events["RBA"] = list
end

# 美联储：官网「20xx FOMC Meetings」，开两天，第二天下午 2:00（纽约时间）公布
step("美联储议息日程") do
  html = download("https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm") or raise "下载失败"
  list = []
  html.split(/<h4><a id="\d+">/).each do |part|
    year = part[/\A(\d{4}) FOMC Meetings/, 1] or next
    next if year.to_i < today.year
    part.scan(/<div class="row fomc-meeting">.*?fomc-meeting__month[^>]*>\s*<strong>([^<]+)<\/strong>.*?fomc-meeting__date[^>]*>([^<]+)<(.*?)<\/div>\s*<\/div>/m).each do |mon_s, day_s, rest|
      next if day_s =~ /notation|unscheduled/i
      next if rest =~ /strategy meeting/i
      mon_name = mon_s.split("/").last                # "Apr/May" → "May"
      day = day_s.gsub("*", "").split("-").last.to_i  # "30-1" → 1；"16-17*" → 17
      mon = month_no.(mon_name) or next
      next if day <= 0
      d = Date.new(year.to_i, mon, day)
      list << { "date" => d.iso8601, "utc" => zoned_utc(d, 14, 0, "America/New_York") }
    end
  end
  raise "没找到会议日期" if list.size < 6
  events["Fed"] = list
end

# 欧洲央行：官网会议日程，"monetary policy meeting … (Day 2), followed by press conference"，下午 2:15（法兰克福时间）公布
step("欧洲央行议息日程") do
  html = download("https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html") or raise "下载失败"
  list = []
  html.scan(/<dt>\s*(\d{2})\/(\d{2})\/(\d{4})\s*<\/dt>\s*<dd>(.*?)<\/dd>/m).each do |dd, mm, yy, what|
    t = text_of.(what)
    next unless t =~ /monetary policy meeting/i && t =~ /press conference/i
    d = Date.new(yy.to_i, mm.to_i, dd.to_i)
    list << { "date" => d.iso8601, "utc" => zoned_utc(d, 14, 15, "Europe/Berlin") }
  end
  raise "没找到会议日期" if list.size < 6
  events["ECB"] = list
end

# 中国：贷款市场报价利率（LPR）每月 20 日上午 9:00 公布，遇周末顺延（遇法定节假日也会顺延，这里没算）
lpr = []
d = Date.new(today.year, today.month, 20)
while d <= horizon
  x = d
  x += 1 while x.saturday? || x.sunday?
  lpr << { "date" => x.iso8601, "utc" => zoned_utc(x, 9, 0, "Asia/Shanghai"), "approx" => true }
  d = d >> 1
end
events["PBOC"] = lpr

# 合并：读不到的那家央行，沿用上次存的日期；只留下 7 天前到 13 个月后
out = []
%w[RBA Fed ECB PBOC].each do |bank|
  list = events[bank] || old_cal.select { |e| e["bank"] == bank }.map { |e| e.reject { |k, _| k == "bank" } }
  list.each { |e| out << { "bank" => bank }.merge(e) if e["date"] >= (today - 7).iso8601 && e["date"] <= horizon.iso8601 }
end
out.uniq! { |e| [e["bank"], e["date"]] }
out.sort_by! { |e| [e["utc"], e["bank"]] }
old_cal_json = (JSON.parse(File.read(cal_file)) rescue {})
updated_stamp = %w[RBA Fed ECB].any? { |b| events[b] } ? Time.now.utc.iso8601 : (old_cal_json["updated"] || Time.now.utc.iso8601)
File.write(cal_file, JSON.pretty_generate({
  "updated" => updated_stamp,
  "note" => "央行议息决定的公布时间（UTC）。RBA、Fed（不含无利率决议的策略会议）、ECB 来自各自官网的会议日程；PBOC 是 LPR，按每月 20 日推算（approx）。",
  "events" => out
}) + "\n")
puts "议息日程：" + %w[RBA Fed ECB PBOC].map { |b| "#{b} #{out.count { |e| e['bank'] == b }} 次" }.join("，")

if ENV["RUNNER_TEMP"] && !FAILED_DETAILS.empty?
  File.write(File.join(ENV["RUNNER_TEMP"], "ge_p_err_fx.txt"), FAILED_DETAILS.join("、"))
end
abort "这些项目失败，已保留旧数据：#{FAILED.join('、')}" unless FAILED.empty?
