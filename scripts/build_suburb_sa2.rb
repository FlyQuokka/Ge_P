# 区域房价：生成「每个区 → ABS 统计区（SA2）」对照表（一次性，手动运行；不在每天的自动更新里）
# 放置位置：仓库里的 scripts/build_suburb_sa2.rb（共用的小工具在 scripts/househunt_lib.rb）
# 运行：在仓库根目录 ruby scripts/build_suburb_sa2.rb（要下载约 70 MB，需要电脑上有 unzip；大约 5 分钟）
#
# 为什么要这张表：ABS 的区域房价（Data by Region）是按统计区 SA2 公布的，不是按区（suburb）。
# 一个 SA2 通常是一个区或两三个相邻的区（例如 "Applecross - Ardross"），也有一个区跨两个 SA2 的。
#
# 做法：ABS 的三份表（ASGS 第 3 版，2021–2026；2021 年人口普查；都是 CC BY 4.0）
#   MB_2021_AUST.xlsx  每个 mesh block（几十户的小街区）属于哪个 SA2、是不是住宅区
#   SAL_2021_AUST.xlsx 每个 mesh block 属于哪个区（Suburbs and Localities）
#   Mesh Block Counts, 2021.xlsx 每个 mesh block 的住宅数（2021 年人口普查）
# 合起来，算每个区的住宅有多少落在每个 SA2 → 每个区在各 SA2 的比例
# （没有住宅的区按住宅类 mesh block 的个数，再没有就按全部 mesh block 算）。
# 再按名字对上各州 suburbs.json 里的区；对不上（2021 年以后新设的区）或同州有同名区的，
# 用 ABS 的公开地图服务查「这个区范围中心点」在哪个 SA2。
#
# 生成：data/househunt/suburb_sa2.json
#   sa2:    { SA2 代码: [SA2 名称, 所属首府 / 州其他地区代码（GCCSA，例如 5GPER = 大珀斯）] }
#   states: { "WA": { "APPLECROSS|6153": [[SA2 代码, 百分比], ...] }, ... }（按比例从大到小）
# 每天的 scripts/update_suburb_prices.rb 读这张表，配上最新房价写出各州的 prices.json；
# 以后 suburbs.json 多了新区，每天的脚本也会自己用地图服务补上，不用再跑这个脚本。

require_relative "househunt_lib"

ALLOC = "https://www.abs.gov.au/statistics/standards/australian-statistical-geography-standard-asgs/" \
        "edition-3-july-2021-june-2026/access-and-downloads/allocation-files"
COUNTS = "https://www.abs.gov.au/census/guide-census-data/mesh-block-counts/2021/Mesh%20Block%20Counts%2C%202021.xlsx"

# 用 unzip 一段一段地读 xlsx 里的 XML（文件很大，不一次读进来）
def each_chunk(file, part, sep)
  buf = +""
  IO.popen(["unzip", "-p", file, part], "r:UTF-8") do |io|
    while (data = io.read(1 << 20))
      buf << data
      pieces = buf.split(sep, -1)
      buf = pieces.pop
      pieces.each { |p| yield p }
    end
  end
  yield buf unless buf.empty?
end

def xml_text(s)
  s.gsub("&lt;", "<").gsub("&gt;", ">").gsub("&quot;", '"').gsub("&apos;", "'").gsub("&amp;", "&")
end

def shared_strings(file)
  out = []
  each_chunk(file, "xl/sharedStrings.xml", "</si>") do |si|
    i = si.index("<si>") or next
    out << xml_text(si[i..-1].scan(/<t[^>]*>([^<]*)<\/t>/).join)
  end
  out
end

# 一张工作表的每一行：{ "A" => 值, "B" => 值, ... }（标题行也会给出来，用的地方按格式跳过）
def each_row(file, sheet = "sheet1.xml", ss = shared_strings(file))
  each_chunk(file, "xl/worksheets/#{sheet}", "</row>") do |row|
    next unless row.include?("<row")
    cells = {}
    row.scan(/<c r="([A-Z]+)\d+"([^>]*?)\/?>(?:<f>[^<]*<\/f>)?(?:<v>([^<]*)<\/v>)?/) do |col, attrs, v|
      cells[col] = attrs.include?('t="s"') && v ? ss[v.to_i] : v
    end
    yield cells
  end
end

out = { "sa2" => {}, "states" => {} }

Dir.mktmpdir do |tmp|
  files = ["#{ALLOC}/MB_2021_AUST.xlsx", "#{ALLOC}/SAL_2021_AUST.xlsx", COUNTS].map do |u|
    f = File.basename(u)
    body = download(u, binary: true) or abort "下载失败：#{f}"
    File.binwrite("#{tmp}/#{f}", body)
    "#{tmp}/#{f}"
  end

  # MB_2021_AUST：A = MB 代码，B = 类别（Residential 等），F = SA2 代码，G = SA2 名称，L = GCCSA 代码
  mb = {}
  each_row(files[0]) do |c|
    next unless c["A"] =~ /\A\d+\z/ && c["F"]
    mb[c["A"]] = [c["F"], c["B"] == "Residential"]
    out["sa2"][c["F"]] ||= [c["G"], c["L"]]
  end
  puts "mesh block #{mb.size} 个，SA2 #{out["sa2"].size} 个"

  # 人口普查的住宅数：A = MB 代码，D = 住宅数（每个州一两张表，前面是说明页）
  dwell = {}
  ss = shared_strings(files[2])
  sheets = IO.popen(["unzip", "-Z1", files[2]], &:read).scan(%r{xl/worksheets/(sheet\d+\.xml)}).flatten
  sheets.each do |sh|
    each_row(files[2], sh, ss) { |c| dwell[c["A"]] = c["D"].to_i if c["A"] =~ /\A\d{11}\z/ && c["D"] =~ /\A\d+\z/ }
  end
  puts "有住宅数的 mesh block #{dwell.size} 个，共 #{dwell.values.sum} 户"

  # SAL_2021_AUST：A = MB 代码，B = 区代码，C = 区名，D = 州代码
  hom = Hash.new { |h, k| h[k] = Hash.new(0) }
  res = Hash.new { |h, k| h[k] = Hash.new(0) }
  all = Hash.new { |h, k| h[k] = Hash.new(0) }
  sal_name = {}
  each_row(files[1]) do |c|
    m = c["A"] =~ /\A\d+\z/ && mb[c["A"]] or next
    key = [c["D"], c["B"]]
    sal_name[key] = c["C"]
    all[key][m[0]] += 1
    res[key][m[0]] += 1 if m[1]
    hom[key][m[0]] += dwell[c["A"]].to_i
  end
  puts "区（SAL）#{sal_name.size} 个"

  # 每个区在各 SA2 的百分比
  share = {}
  sal_name.each_key do |key|
    w = hom[key].values.sum > 0 ? hom[key].reject { |_, v| v.zero? } : res[key].empty? ? all[key] : res[key]
    tot = w.values.sum.to_f
    share[key] = w.sort_by { |_, v| -v }.map { |sa2, v| [sa2, (v * 100 / tot).round] }.reject { |_, p| p.zero? }
  end

  ABS_STATES.each do |st, (code, dir)|
    subs = JSON.parse(File.read("#{dir}/suburbs.json"))
    # ABS 的区名后面可能带括号（"Kensington (WA)"、"Ascot (Ballarat - Vic.)"），比较时去掉
    by_name = Hash.new { |h, k| h[k] = [] }
    sal_name.each { |(sc, sal), n| by_name[key_name(n.sub(/\s*\(.*\)\s*\z/, ""))] << [sc, sal] if sc == code }
    map = {}
    looked = 0
    subs.each do |s|
      hits = by_name[key_name(s["n"])]
      if hits.size == 1
        map[suburb_key(s)] = share[hits[0]]
        next
      end
      # 对不上或有同名：按这个区范围的中心点查在哪个 SA2
      b = s["bbox"]
      sa2 = abs_sa2_at([(b[0] + b[2]) / 2.0, (b[1] + b[3]) / 2.0]) rescue nil
      looked += 1
      sleep 0.2
      next map[suburb_key(s)] = [] unless sa2   # 查不到（中心点在海上等）：记成空的，每天的脚本不再重查
      best = hits.map { |h| share[h] }.select { |w| w.any? { |x, _| x == sa2 } }.max_by { |w| w.find { |x, _| x == sa2 }[1] }
      map[suburb_key(s)] = best || [[sa2, 100]]
    end
    out["states"][st] = map
    puts "#{st}：#{subs.size} 个区，对上 #{map.size} 个（其中按位置查 #{looked} 次）"
  end
end

File.write("#{DIR}/suburb_sa2.json", JSON.generate(out) + "\n")
puts "写好了 #{DIR}/suburb_sa2.json"
