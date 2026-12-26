# 找房页面（第三页）塔州（TAS）部分的数据更新脚本
# 放置位置：仓库里的 scripts/update_househunt_tas.rb（共用的小工具在 scripts/househunt_lib.rb）
#
# 生成的文件（在 data/househunt/tas/ 里）：
#   suburbs.json   塔州所有区（locality）：名称、邮编、范围 —— theLIST（Land Tasmania，CC BY 3.0 AU）
#
# 塔州版的其他资料，网页查地址时直接去 theLIST 的公开地图服务查（地块和 strata、规划分区和覆盖区、洪水、学校等），
# 不在这里下载转存：
#   · 学校名单和学区图层没有写明使用许可，2024 年的学区图层还注明"只限教育部内部使用"，所以网页只现查学校位置、不用学区图层；
#   · 塔州警察局没有公布按区（suburb）的犯罪数据，所以塔州没有 crime.json。
# 失败时保留原来的文件，最后报告失败。

require_relative "househunt_lib"

TAS_DIR  = "#{DIR}/tas"
Dir.mkdir(TAS_DIR) unless Dir.exist?(TAS_DIR)
TAS_LIST = "https://services.thelist.tas.gov.au/arcgis/rest/services/Public"

# ---------- 塔州所有区（locality）：名称、邮编、范围 ----------
step("塔州区域名单") do
  list = []
  arc_all("#{TAS_LIST}/CadastreAndAdministrative/MapServer/7", where: "1=1", outFields: "NAME,POSTCODE", returnGeometry: true,
          outSR: 4326, maxAllowableOffset: 0.001, orderByFields: "LOCAL_ID").each do |f|
    rings = (f["geometry"] || {})["rings"] or next
    name = f["attributes"]["NAME"].to_s.strip.gsub(/\s+/, " ")
    pc = f["attributes"]["POSTCODE"]
    next if name.empty? || pc.nil?   # 没有邮编的只有几个无人小岛
    pts = rings.flatten(1)
    xs = pts.map(&:first)
    ys = pts.map(&:last)
    list << { "n" => name, "p" => format("%04d", pc.to_i), "bbox" => [xs.min, ys.min, xs.max, ys.max].map { |v| v.round(4) } }
  end
  list = list.uniq { |s| [s["n"], s["p"]] }.sort_by { |s| [s["n"], s["p"]] }
  raise "区太少（#{list.size}）" if list.size < 700
  File.write("#{TAS_DIR}/suburbs.json", "[\n" + list.map(&:to_json).join(",\n") + "\n]\n")
  puts "塔州区域名单：#{list.size} 个"
  %w[Hobart Sandy\ Bay Launceston Kingston Devonport Burnie].each do |n|
    s = list.find { |x| x["n"] == n }
    puts "   #{n}: #{s ? "#{s["p"]} #{s["bbox"].inspect}" : "没有"}"
  end
end

write_failed_note("househunt_tas")
abort "这些项目下载失败，已保留旧数据：#{FAILED.join('、')}" unless FAILED.empty?
