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
# 失败时保留原来的文件，最后报告失败。

require_relative "househunt_lib"

ABS_API = "https://data.api.abs.gov.au/rest/data/ABS,ABS_REGIONAL_ASGS2021"
MAP_FILE = "#{DIR}/suburb_sa2.json"
CITY_NAMES = {
  "1GSYD" => ["Greater Sydney", "大悉尼"], "1RNSW" => ["Rest of NSW", "新州其他地区"],
  "2GMEL" => ["Greater Melbourne", "大墨尔本"], "2RVIC" => ["Rest of Vic.", "维州其他地区"],
  "3GBRI" => ["Greater Brisbane", "大布里斯班"], "3RQLD" => ["Rest of Qld", "昆州其他地区"],
  "4GADE" => ["Greater Adelaide", "大阿德莱德"], "4RSAU" => ["Rest of SA", "南澳其他地区"],
  "5GPER" => ["Greater Perth", "大珀斯"], "5RWAU" => ["Rest of WA", "西澳其他地区"],
  "6GHOB" => ["Greater Hobart", "大霍巴特"], "6RTAS" => ["Rest of Tas.", "塔州其他地区"]
}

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
      code = abs_sa2_at([(b[0] + b[2]) / 2.0, (b[1] + b[3]) / 2.0]) rescue nil
      looked += 1
      m[suburb_key(s)] = code ? [[code, 100]] : []   # 查不到（中心点在海上等）也记下来，不每天重查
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
end

abort "这些项目下载失败，已保留旧数据：#{FAILED.join('、')}" unless FAILED.empty?
