# 找房页「区域房价」的数据更新脚本（每天由 .github/workflows/update-data.yml 运行）
# 放置位置：仓库里的 scripts/update_suburb_prices.rb（共用的小工具在 scripts/househunt_lib.rb）
#
# 来源：澳洲统计局（ABS）Data by Region（数据集 ABS_REGIONAL_ASGS2021，CC BY 4.0），经 ABS Data API 下载：
#   HOUSES_2 独立屋成交宗数、HOUSES_3 独立屋成交中位价（established house transfers）、
#   HOUSES_4 联排 / 单元房成交宗数、HOUSES_5 联排 / 单元房成交中位价（attached dwelling transfers）
#   按统计区 SA2（一个区或两三个相邻的区）和首府 / 州其他地区（GCCSA），每年一个数（财年：7 月到次年 6 月）。
#   ABS 的数字来自各州土地登记的成交记录；成交太少的统计区 ABS 不公布中位价。
#   ABS 每年更新一次（通常年中以后）；每天跑只是为了一出新数就用上，没变化时文件不会变。
#
# 生成的文件（每个州一个，在各州的找房资料文件夹里）：
#   data/househunt/prices.json（西澳）、nsw/prices.json、vic/、qld/、sa/、tas/
#   { source, years: [2020, …]（财年结束的年份），
#     city: { GCCSA 代码: { n, zh, h: [每年独立屋中位价], u: [每年联排 / 单元房中位价] } },
#     sa2:  { SA2 代码: { n: 名称, g: 所属 GCCSA, h, hc: [每年独立屋宗数], u, uc } },
#     sub:  { "APPLECROSS|6153": [[SA2 代码, 这个区在该 SA2 的百分比], …] } }   ← 区 → SA2 对照
# 区 → SA2 对照来自 data/househunt/suburb_sa2.json（scripts/build_suburb_sa2.rb 一次性生成）；
# suburbs.json 里有新区、对照表里还没有的，这里用 ABS 的公开地图服务按区范围中心点补上（每次最多 80 个），并写回对照表。
#
# 另外给房价页「各区房价」写（同一批下载的数字，全国八个首府 + 各州其他地区，北领地和首都领地也有）：
#   data/suburbs/<GCCSA 代码>.json（例如 5GPER.json = 大珀斯）
#     { source, years: [2015, …]（2015–2019 来自 data/suburbs/history.json，ABS 2016 年版统计区，只接上同一块地方的），
#       region: { c, n, zh, h, hc, u, uc },
#       sa2: { SA2 代码: { n, h, hc, u, uc, o: 1（有 2015–2019 的旧数字时）, s: [[区名, 邮编, 这个区在这里的百分比], …] } } }
#   data/suburbs/index.json（搜索用）
#     { years, regions: { GCCSA: [英文名, 中文名] },
#       a: [[SA2 代码, 名称, GCCSA, 最新一年独立屋中位价, 最新一年联排 / 单元房中位价], …],
#       s: [[区名, 邮编, a 里的序号, 百分比, 序号, 百分比, …], …] }   ← 区 → 统计区（北领地、首都领地没有区名单，只能按统计区名字搜）
# 失败时保留原来的文件，最后报告失败。

require_relative "househunt_lib"
require "fileutils"

ABS_API = "https://data.api.abs.gov.au/rest/data/ABS,ABS_REGIONAL_ASGS2021"
MAP_FILE = "#{DIR}/suburb_sa2.json"
CITY_NAMES = {
  "1GSYD" => ["Greater Sydney", "大悉尼"], "1RNSW" => ["Rest of NSW", "新州其他地区"],
  "2GMEL" => ["Greater Melbourne", "大墨尔本"], "2RVIC" => ["Rest of Vic.", "维州其他地区"],
  "3GBRI" => ["Greater Brisbane", "大布里斯班"], "3RQLD" => ["Rest of Qld", "昆州其他地区"],
  "4GADE" => ["Greater Adelaide", "大阿德莱德"], "4RSAU" => ["Rest of SA", "南澳其他地区"],
  "5GPER" => ["Greater Perth", "大珀斯"], "5RWAU" => ["Rest of WA", "西澳其他地区"],
  "6GHOB" => ["Greater Hobart", "大霍巴特"], "6RTAS" => ["Rest of Tas.", "塔州其他地区"],
  "7GDAR" => ["Greater Darwin", "大达尔文"], "7RNTE" => ["Rest of NT", "北领地其他地区"],
  "8ACTE" => ["Australian Capital Territory", "堪培拉（首都领地）"]
}
# 房价页「各区房价」用的文件（八个首府 + 各州其他地区，每个地区一个文件，加一个搜索用的总表）
TRENDS_DIR = "data/suburbs"
HISTORY_FILE = "#{TRENDS_DIR}/history.json"   # 2015–2019 年度的旧数字（scripts/build_sa2_history.rb 一次性生成）

# 下载一种地区（SA2 或 GCCSA）的四项数字：{ 地区代码 => { "HOUSES_3" => { 年 => 值 } } }
def abs_houses(region_type)
  text = download("#{ABS_API}/HOUSES_2+HOUSES_3+HOUSES_4+HOUSES_5.#{region_type}..A?format=csvfile")
  raise "ABS 下载失败（#{region_type}）" unless text && text.start_with?("DATAFLOW")
  out = Hash.new { |h, k| h[k] = Hash.new { |hh, kk| hh[kk] = {} } }
  head, rows = csv_table(text)
  col = %w[ASGS_2021 MEASURE TIME_PERIOD OBS_VALUE].map { |n| head.index(n) or raise "ABS 表格少了 #{n} 列" }
  rows.each do |r|
    area, measure, year, v = col.map { |i| r[i].to_s.strip }
    next if v.empty?
    out[area][measure][year.to_i] = v.to_f.round
  end
  out
end

def series(rec, measure, years)
  years.map { |y| rec[measure][y] }
end

# 一个对象里的几大块，每个条目一行（文件小、git 改动也好看）
def write_blocks(path, meta, blocks)
  parts = meta.map { |k, v| "  #{k.to_json}: #{JSON.generate(v)}" }
  blocks.each do |k, h|
    rows = h.map { |kk, v| "    #{kk.to_json}: #{JSON.generate(v)}" }
    parts << "  #{k.to_json}: {\n#{rows.join(",\n")}\n  }"
  end
  text = "{\n#{parts.join(",\n")}\n}\n"
  return false if File.exist?(path) && File.binread(path) == text.b
  File.write(path, text)
  true
end

# 房价页「各区房价」：每个首府 / 州其他地区一个文件，加搜索用的总表（格式见文件开头）
def write_trends(map, sa2, city, years)
  hist = File.exist?(HISTORY_FILE) ? JSON.parse(File.read(HISTORY_FILE)) : { "years" => [], "sa2" => {}, "city" => {} }
  old_years = hist["years"].select { |y| y < years.first }
  all_years = old_years + years
  keys = { "h" => "HOUSES_3", "hc" => "HOUSES_2", "u" => "HOUSES_5", "uc" => "HOUSES_4" }
  join = lambda do |old, rec|
    keys.map do |k, m|
      before = old_years.map { |y| old && old[k] ? old[k][hist["years"].index(y)] : nil }
      [k, before + series(rec, m, years)]
    end.to_h
  end

  # 区 → 统计区：各州 suburbs.json 里的区名（大小写照原样）和邮编
  suburbs = []
  ABS_STATES.each do |st, (_, dir)|
    JSON.parse(File.read("#{dir}/suburbs.json")).each do |s|
      w = map["states"][st][suburb_key(s)]
      suburbs << [s["n"], s["p"].to_s, w] if w && !w.empty?
    end
  end
  in_area = Hash.new { |h, k| h[k] = [] }
  suburbs.each { |n, p, w| w.each { |code, pc| in_area[code] << [n, p, pc] if pc >= 5 } }

  FileUtils.mkdir_p(TRENDS_DIR)
  index_a = []
  regions = {}
  changed = 0
  CITY_NAMES.each do |g, (en, zh)|
    codes = map["sa2"].select { |_, (_, gg)| gg == g }.keys.sort
    next if codes.empty? || !city.key?(g)
    areas = {}
    codes.each do |c|
      a = { "n" => map["sa2"][c][0] }.merge(join.call(hist["sa2"][c], sa2[c]))
      next if (a["h"] + a["u"]).compact.empty?   # 一直没有成交数字的（机场、工业区、公园等）不列
      a["o"] = 1 if hist["sa2"].key?(c)
      s = in_area[c].sort_by { |n, _, pc| [-pc, n] }
      a["s"] = s unless s.empty?
      areas[c] = a
      index_a << [c, a["n"], g, a["h"].last, a["u"].last]
    end
    region = { "c" => g, "n" => en, "zh" => zh }.merge(join.call(hist["city"][g], city[g]))
    meta = { "source" => "ABS Data by Region (ABS_REGIONAL_ASGS2021; 2015-2019: ABS_REGIONAL_ASGS2016), CC BY 4.0",
             "years" => all_years, "region" => region }
    changed += 1 if write_blocks("#{TRENDS_DIR}/#{g}.json", meta, "sa2" => areas)
    regions[g] = [en, zh]
  end

  pos = index_a.each_with_index.map { |r, i| [r[0], i] }.to_h
  index_s = suburbs.map do |n, p, w|
    links = w.select { |code, _| pos.key?(code) }.first(3)
    links.empty? ? nil : [n, p] + links.flat_map { |code, pc| [pos[code], pc] }
  end.compact.sort_by { |r| [r[0], r[1]] }
  text = "{\n  \"years\": #{JSON.generate(all_years)},\n  \"regions\": #{JSON.generate(regions)},\n" \
         "  \"a\": [\n#{index_a.map { |r| "    #{JSON.generate(r)}" }.join(",\n")}\n  ],\n" \
         "  \"s\": [\n#{index_s.map { |r| "    #{JSON.generate(r)}" }.join(",\n")}\n  ]\n}\n"
  path = "#{TRENDS_DIR}/index.json"
  unless File.exist?(path) && File.binread(path) == text.b
    File.write(path, text)
    changed += 1
  end
  puts "房价页各区房价：#{regions.size} 个地区、#{index_a.size} 个统计区、#{index_s.size} 个区（#{changed} 个文件有变化）"
end

step("区域房价（ABS）") do
  map = JSON.parse(File.read(MAP_FILE))
  sa2 = abs_houses("SA2")
  city = abs_houses("GCCSA")

  # 检查下载下来的数字像不像样，不像就不写（保留旧文件）
  years = sa2.values.flat_map { |r| r["HOUSES_3"].keys }.uniq.sort
  raise "ABS 数据年份不对：#{years.inspect}" if years.empty? || years.last < 2025 || years.size > 30
  latest = sa2.count { |_, r| r["HOUSES_3"][years.last] }
  raise "ABS 最新一年只有 #{latest} 个统计区有独立屋中位价，太少" if latest < 1500
  years = (years.first..years.last).to_a.last(15)

  # 新区（对照表里还没有的）按位置补上
  looked = 0
  ABS_STATES.each do |st, (_, dir)|
    m = (map["states"][st] ||= {})
    JSON.parse(File.read("#{dir}/suburbs.json")).each do |s|
      next if m.key?(suburb_key(s)) || looked >= 80
      b = s["bbox"]
      begin
        code = abs_sa2_at([(b[0] + b[2]) / 2.0, (b[1] + b[3]) / 2.0])
      rescue StandardError => e
        warn "  ABS 补查 #{s['name']} 失败（下次重试）：#{e.message}"
        sleep 0.2
        next
      end
      looked += 1
      m[suburb_key(s)] = code ? [[code, 100]] : []   # 确实查不到（中心点在海上等）才记下来，网络出错时不写死 []
      sleep 0.2
    end
  end
  if looked > 0
    File.write(MAP_FILE, JSON.generate(map) + "\n")
    puts "对照表补查了 #{looked} 个新区"
  end

  ABS_STATES.each do |st, (code, dir)|
    subs = JSON.parse(File.read("#{dir}/suburbs.json"))
    sub = {}
    subs.each { |s| (w = map["states"][st][suburb_key(s)]) && !w.empty? && sub[suburb_key(s)] = w }
    areas = {}
    map["sa2"].each do |c, (name, g)|
      next unless c.start_with?(code)
      r = sa2[c]
      areas[c] = { "n" => name, "g" => g, "h" => series(r, "HOUSES_3", years), "hc" => series(r, "HOUSES_2", years),
                   "u" => series(r, "HOUSES_5", years), "uc" => series(r, "HOUSES_4", years) }
    end
    cities = CITY_NAMES.select { |c, _| c.start_with?(code) }.map do |c, (en, zh)|
      [c, { "n" => en, "zh" => zh, "h" => series(city[c], "HOUSES_3", years), "u" => series(city[c], "HOUSES_5", years)}]
    end.to_h
    meta = { "source" => "ABS Data by Region (ABS_REGIONAL_ASGS2021), CC BY 4.0", "years" => years }
    changed = write_blocks("#{dir}/prices.json", meta, "city" => cities, "sa2" => areas, "sub" => sub)
    with = areas.count { |_, a| a["h"].last }
    puts "#{st}：#{areas.size} 个统计区（#{with} 个有 #{years.last} 年度独立屋中位价），#{sub.size}/#{subs.size} 个区对上#{changed ? "" : "（没有变化）"}"
  end

  write_trends(map, sa2, city, years)
end

write_failed_note("suburb_prices")
abort "这些项目下载失败，已保留旧数据：#{FAILED.join('、')}" unless FAILED.empty?
