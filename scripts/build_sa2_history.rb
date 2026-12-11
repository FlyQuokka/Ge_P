# encoding: utf-8
# 房价页「各区房价」：补上 2015–2019 年度的旧数字（一次性，手动运行；不在每天的自动更新里）
# 放置位置：仓库里的 scripts/build_sa2_history.rb（共用的小工具在 scripts/househunt_lib.rb）
# 运行：在仓库根目录 ruby scripts/build_sa2_history.rb（下载约 15 MB，一两分钟）
#
# 为什么：每天用的 ABS Data by Region（ABS_REGIONAL_ASGS2021，2021 年版统计区）只有 2019-20 以后的数字。
# 更早的 2014-15 到 2018-19 在 ABS 的旧数据集 ABS_REGIONAL_ASGS2016（2016 年版统计区，CC BY 4.0，已经不再更新）里。
# 两版统计区大多一样，但有些拆分、合并或改了边界，所以只接上「确实是同一块地方」的：
#   名字相同（同州只有一个），而且两版都有的 2019-20 年数字对得上（独立屋中位价相差不到 2%、宗数相差不到 15%；
#   没有独立屋数字的，看联排 / 单元房）；名字对不上的，2019-20 年四个数字完全一样也算。
# 对不上的统计区就只从 2019-20 年开始（页面上会写明）。
#
# 生成：data/suburbs/history.json
#   { source, years: [2015, …, 2019]（财年结束的年份），
#     sa2:  { 2021 年版 SA2 代码: { h, hc, u, uc } },   ← 和 prices.json 一样：独立屋中位价、宗数、联排 / 单元房中位价、宗数
#     city: { GCCSA 代码: { h, hc, u, uc } } }
# 每天的 scripts/update_suburb_prices.rb 读这个文件，接在新数字前面写出 data/suburbs/ 里各地区的文件。

require_relative "househunt_lib"
require "fileutils"

OLD = "https://data.api.abs.gov.au/rest/data/ABS,ABS_REGIONAL_ASGS2016"
NEW = "https://data.api.abs.gov.au/rest/data/ABS,ABS_REGIONAL_ASGS2021"
MEASURES = %w[HOUSES_2 HOUSES_3 HOUSES_4 HOUSES_5]
YEARS = (2015..2019).to_a

# { 地区代码 => { "HOUSES_3" => { 年 => 值 } } }，名字（labels 版才有）另外放在 names
def abs_table(url, code_col, names = nil)
  text = download(url) or abort "下载失败：#{url}"
  head, rows = csv_table(text)
  col = [code_col, "MEASURE", "TIME_PERIOD", "OBS_VALUE"].map { |n| head.index(n) or abort "表格少了 #{n} 列：#{url}" }
  region = head.index("Region")
  out = Hash.new { |h, k| h[k] = Hash.new { |hh, kk| hh[kk] = {} } }
  rows.each do |r|
    area, measure, year, v = col.map { |i| r[i].to_s.strip }
    names[area] = r[region].to_s.strip if names && region
    next if v.empty?
    out[area][measure][year.to_i] = v.to_f.round
  end
  out
end

def norm(s)
  s.to_s.downcase.gsub(/\s+/, " ").strip
end

def near(a, b, tol)
  a && b && (a - b).abs <= tol * [a, b].max
end

def pick(rec)
  MEASURES.each_with_object({}) do |m, h|
    key = { "HOUSES_3" => "h", "HOUSES_2" => "hc", "HOUSES_5" => "u", "HOUSES_4" => "uc" }[m]
    h[key] = YEARS.map { |y| rec[m][y] }
  end
end

names16 = {}
old = abs_table("#{OLD}/#{MEASURES.join('+')}.SA2..A?format=csvfilewithlabels", "ASGS_2016", names16)
new = abs_table("#{NEW}/#{MEASURES.join('+')}.SA2..A?startPeriod=2020&endPeriod=2020&format=csvfile", "ASGS_2021")
old_city = abs_table("#{OLD}/#{MEASURES.join('+')}.GCCSA..A?format=csvfile", "ASGS_2016")
new_city = abs_table("#{NEW}/#{MEASURES.join('+')}.GCCSA..A?startPeriod=2020&endPeriod=2020&format=csvfile", "ASGS_2021")
puts "旧版 SA2 #{old.size} 个（有名字的 #{names16.size} 个），新版 #{new.size} 个"

map = JSON.parse(File.read("#{DIR}/suburb_sa2.json"))
by_name = Hash.new { |h, k| h[k] = [] }
names16.each { |c, n| by_name[[c[0], norm(n)]] << c }
finger = Hash.new { |h, k| h[k] = [] }
old.each do |c, rec|
  f = MEASURES.map { |m| rec[m][2020] }
  finger[[c[0], f]] << c if f[0] && f[1]
end

def same_place?(a, b)
  ah, bh = a["HOUSES_3"][2020], b["HOUSES_3"][2020]
  if ah || bh
    near(ah, bh, 0.02) && near(a["HOUSES_2"][2020], b["HOUSES_2"][2020], 0.15)
  else
    near(a["HOUSES_5"][2020], b["HOUSES_5"][2020], 0.02) && near(a["HOUSES_4"][2020], b["HOUSES_4"][2020], 0.15)
  end
end

out = {}
how = Hash.new(0)
map["sa2"].each do |code, (name, _)|
  rec = new[code]
  next how["新版没有 2019-20 年数字"] += 1 unless rec
  hits = by_name[[code[0], norm(name)]]
  if hits.size == 1 && old.key?(hits[0]) && same_place?(rec, old[hits[0]])
    out[code] = pick(old[hits[0]])
    how["名字和 2019-20 年数字都对上"] += 1
    next
  end
  f = MEASURES.map { |m| rec[m][2020] }
  cand = f[0] && f[1] ? finger[[code[0], f]] : []
  if cand.size == 1
    out[code] = pick(old[cand[0]])
    how["名字不同、2019-20 年四个数字完全一样"] += 1
  else
    how["对不上"] += 1
  end
end
out.reject! { |_, r| r.values.flatten.compact.empty? }
how.each { |k, v| puts "  #{k}：#{v}" }

city = {}
new_city.each do |c, rec|
  o = old_city[c] or next
  next unless same_place?(rec, o)
  city[c] = pick(o)
end
puts "首府 / 州其他地区接上 #{city.size} 个：#{city.keys.sort.join(' ')}"

FileUtils.mkdir_p("data/suburbs")
rows = out.sort.map { |c, r| "    #{c.to_json}: #{JSON.generate(r)}" }
crows = city.sort.map { |c, r| "    #{c.to_json}: #{JSON.generate(r)}" }
text = "{\n  \"source\": \"ABS Data by Region (ABS_REGIONAL_ASGS2016, 2011-2020), CC BY 4.0\",\n" \
       "  \"years\": #{JSON.generate(YEARS)},\n" \
       "  \"city\": {\n#{crows.join(",\n")}\n  },\n" \
       "  \"sa2\": {\n#{rows.join(",\n")}\n  }\n}\n"
File.write("data/suburbs/history.json", text)
puts "写好了 data/suburbs/history.json（#{out.size} 个统计区）"
