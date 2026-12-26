# 记录每个数据源连续失败了几天，只有连续失败 3 天才让这次运行显示为失败（GitHub 会发邮件）
# 放置位置：仓库里的 scripts/track_failures.rb，由 .github/workflows/update-data.yml 在保存数据之前运行
#
# 为什么：各个数据网站偶尔会临时出故障（一天后自己就好了），那一天会保留旧数据，不影响网页。
# 以前任何一次失败都会发失败邮件，太多"假警报"；现在只有连续几天都失败（真的出问题了）才提醒。
#
# 输入：环境变量 OUTCOME_MONTHLY 等（每一步的结果：success / failure）
# 输出：data/run_status.json（每个数据源连续失败的天数、最近一次成功和失败的时间）
#       以及给 GitHub 的 alert=true / false

require "date"
require "json"
require "time"

FILE  = "data/run_status.json"
LIMIT = 3   # 连续失败几天才提醒
# 已知外部官网临时停机（HTTP 503）：在预计恢复前暂缓红色报警，但照常累加 fail_days、不改动 last_success。
# 只有当某数据源本次失败的全部子项都命中对应官网的 HTTP 503 规则时才暂缓；出现其他错误或超过 until 日期立即恢复报警。
OUTAGE_PAUSES = [
  { "pattern" => /\b(?:data\.api|geo)\.abs\.gov\.au HTTP 503\b/, "until" => "2027-01-05",
    "reason" => "ABS 官方预防性停机维护（HTTP 503），公告预计 2027-01-04 恢复" },
  { "pattern" => /\bdata\.gov\.au HTTP 503\b/, "until" => "2027-01-05",
    "reason" => "data.gov.au 官方预防性停机维护（HTTP 503），公告预计 2027-01-04 恢复" },
  { "pattern" => /\bstats\.bis\.org HTTP 503\b/, "until" => "2027-01-02",
    "reason" => "BIS 数据接口临时宕机（HTTP 503，all pods are down）" }
]
SOURCES = {
  "monthly"     => "月度房价（realestate.com.au）",
  "quarterly"   => "季度房价（ABS）",
  "longrun"     => "长期数据（BIS 等）",
  "commodities" => "黄金和石油",
  "househunt"     => "找房 · 西澳（区域、利率、学校、犯罪率）",
  "househunt_nsw" => "找房 · 新州（区域、学校、学区、犯罪率）",
  "househunt_vic" => "找房 · 维州（区域、学校、学区、犯罪率）",
  "househunt_qld" => "找房 · 昆州（区域、学校、学区、犯罪率）",
  "househunt_sa"  => "找房 · 南澳（区域、学校、学区、规划覆盖区、犯罪率）",
  "househunt_tas" => "找房 · 塔州（区域名单）",
  "suburb_prices" => "找房 · 区域房价（ABS）",
  "fx"            => "汇率页 · 央行利率和议息日程",
  "stocks"        => "股票页和走势对比 · 六个市场日 K（新浪财经、腾讯财经）、标普 1871 年起月度（Shiller）",
  "fundamentals"  => "股票页 · 基本面（美国证监会 SEC 财报、欧洲央行汇率）",
  "rent"          => "房价页 · 租金（各州押金和租金数据、ABS 租金指数）",
  "bonds"         => "国债页 · 各国国债收益率和债务（各国财政部和央行、中债、FRED、BIS、IMF）",
  "rates"         => "利率页 · 各国央行利率、通胀、10 年期、GDP、房价（BIS、欧洲央行、OECD、欧盟统计局、澳储行、FRED）",
  "news"          => "全球新闻页 · 维基百科每日要闻、各国央行官网 RSS"
}

old = (JSON.parse(File.read(FILE)) rescue {})
now = Time.now.utc.iso8601
today = Date.parse(now[0, 10])
active_pauses = OUTAGE_PAUSES.select { |p| today < Date.parse(p["until"]) }
status = {}
alerts = []

SOURCES.each do |key, label|
  prev = (old["sources"] || {})[key] || {}
  outcome = ENV["OUTCOME_#{key.upcase}"].to_s
  s = { "label" => label, "fail_days" => prev["fail_days"].to_i,
        "last_success" => prev["last_success"], "last_failure" => prev["last_failure"] }
  paused = nil
  if outcome == "failure"
    s["fail_days"] += 1
    s["last_failure"] = now
    err_file = ENV["RUNNER_TEMP"] && File.join(ENV["RUNNER_TEMP"], "ge_p_err_#{key}.txt")
    note_err = err_file && File.exist?(err_file) ? File.read(err_file, encoding: "UTF-8").strip : ""
    s["last_error"] = note_err unless note_err.empty?
    items = note_err.split("、").map(&:strip).reject(&:empty?)
    if items.any? && items.all? { |it| active_pauses.any? { |p| it.match?(p["pattern"]) } }
      matched = items.map { |it| active_pauses.find { |p| it.match?(p["pattern"]) } }.uniq
      paused = matched.map { |p| p["until"] }.min
      s["paused_until"] = paused
      s["pause_reason"] = matched.map { |p| p["reason"] }.join("；")
    end
  elsif outcome == "success"
    s["fail_days"] = 0
    s["last_success"] = now
    s.delete("last_error")
    s.delete("paused_until")
    s.delete("pause_reason")
  else
    # 未运行的步骤保留原有记录
    %w[last_error paused_until pause_reason].each { |k| s[k] = prev[k] if prev[k] }
  end
  status[key] = s.compact
  note = if s["fail_days"].zero?
           "正常"
         elsif paused
           "连续失败 #{s["fail_days"]} 天（已知外部停机，暂缓报警至 #{paused}）"
         else
           "连续失败 #{s["fail_days"]} 天"
         end
  puts "#{label}：#{note}"
  alerts << "#{label} 已经连续 #{s["fail_days"]} 天失败" if s["fail_days"] >= LIMIT && !paused
end

File.write(FILE, JSON.pretty_generate({ "checked" => now, "alert_after_days" => LIMIT, "sources" => status }) + "\n")

if alerts.any?
  puts "需要处理：#{alerts.join('；')}"
else
  puts "没有需要处理的问题（偶尔一天失败会保留旧数据，连续 #{LIMIT} 天失败才会提醒）"
end
if ENV["GITHUB_OUTPUT"]
  File.open(ENV["GITHUB_OUTPUT"], "a") { |f| f.puts "alert=#{alerts.any?}" }
end
