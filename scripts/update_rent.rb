# 租金数据更新脚本（房价页「买 / 租」里「租」的部分用；以后找房页等也可以直接读这些文件）
# 放置位置：仓库里的 scripts/update_rent.rb
#
# 作用：每天检查下面这些政府开放数据有没有新的，有就下载、计算，写进 data/rent/：
#   monthly.csv        新租约周租中位数，按月：珀斯、悉尼、霍巴特（这三个州公开了每一笔押金登记）
#   quarterly.csv      新租约周租中位数，按季：上面三个城市 + 墨尔本、布里斯班市、阿德莱德
#   cpi_monthly.csv    澳洲统计局（ABS）CPI 里的租金指数，8 个首府 + 全澳，按月（2022-07 起）
#   cpi_quarterly.csv  ABS 旧版 CPI 的租金指数，按季（1972 → 2025-Q3，ABS 已停止更新，文件不在时才下载）
#   wa_suburbs.json    西澳每个区（找房页的区域名单）最近 12 个月新租约的周租分位数和笔数，找房页「租房」用（2026-12-07 加入）
#   state.json         脚本自己的记录（昆州文件的修改时间），网页不用
#
# 来源（网页上注明出处）：
#   西澳：WA Government 的 rental bond lodgements（放在 AHDAP National Housing Data Exchange，CC BY 4.0）：
#         每一笔新押金的日期、区名、邮编、周租。一个 zip 里是全部月份
#   新州：NSW Fair Trading「Rental bond lodgement data」（data.nsw 注明 CC BY），每月一个 Excel：日期、邮编、房型、卧室数、周租
#         （文件放在 nsw.gov.au 的 /sites/default/files/noindex/ 里：robots.txt 叫搜索引擎不要收录这个文件夹，
#           我们不是搜索引擎，一个月只下载一个新文件）
#   维州：Homes Victoria「Rental Report – Quarterly median rents by LGA」（CC BY 4.0），用 Metro（墨尔本都市区）那一行
#   昆州：Residential Tenancies Authority 的 rta-bond-statistics.xlsx，用 Brisbane (C) 那一行（布里斯班市政府范围，不是大布里斯班）
#   南澳：Consumer and Business Services「Private Rent Report」（CC BY 4.0），每季一个 Excel，用 Metro Total 那一行
#   塔州：Department of Justice「Rental Bond and Rental Data」（CC BY 4.0），每月一个 Excel，Active Bonds = 当月新登记的押金
#   全国：ABS CPI 的租金（Rents）指数：新版 ABS,CPI,2.0.0 按月；旧版 ABS,CPI,1.1.0 按季（CC BY 4.0）
#
# 房型：all = 全部；house3 = 三房独立屋；unit2 = 两房公寓 / 单元（维州、昆州只按卧室数公布，所以都用这个口径）。
#       西澳的数据没有房型和卧室数，珀斯只有 all。塔州不算社区住房（Community housing，租金有补贴）。
# 城市范围：珀斯、悉尼、霍巴特 = ABS 的大城市区（Greater Perth 等）：区名 + 邮编 → 统计区，用找房页的 data/househunt/*/prices.json。
# 周租低于 $50 的当成录入错误不算；少于 30 笔不算中位数。从 2023 年起（西澳的数据 2023-03 才开始）。
#
# 平时每天只查一下各来源的清单（六七个小请求），有新文件才下载。
# 某个来源出错（下载失败、格式变了、太久没有新数据）时保留它的旧数据、继续做其他来源，最后本步骤算失败
# （连续失败 3 天首页显示提醒、GitHub 发邮件）。来源晚几天、几周发布不算失败。
# 只想跑其中几个来源（测试用）：ONLY=wa,nsw ruby scripts/update_rent.rb（abs wa nsw vic qld sa tas）
#
# 不需要安装任何东西：GitHub Actions 自带 Ruby 和 unzip。（也要能在 Ruby 2.6 上运行）

require "net/http"
require "openssl"
require "json"
require "uri"
require "csv"
require "date"
require "tmpdir"

DIR = "data/rent"
Dir.mkdir(DIR) unless Dir.exist?(DIR)
STATE_FILE = "#{DIR}/state.json"

BOM_START = /\A#{[0xFEFF].pack("U")}/   # 有些 CSV 开头有一个看不见的 BOM 字符
START_MONTH = "2023-01"
MIN_RENT  = 50
MIN_COUNT = 30
FAILED = []
FAILED_DETAILS = []

# 各城市在 CSV 里写明的范围
AREAS = {
  "Perth" => "Greater Perth", "Sydney" => "Greater Sydney", "Melbourne" => "Metro Melbourne",
  "Brisbane" => "Brisbane City (LGA)", "Adelaide" => "Metro Adelaide", "Hobart" => "Greater Hobart"
}
CITY_ORDER = %w[Perth Sydney Melbourne Brisbane Adelaide Hobart Darwin Canberra Australia]
TYPE_ORDER = %w[all house3 unit2]
# 每个月至少要有这么多笔才算正常（少了说明文件或格式出了问题）
MIN_MONTHLY = { "Perth" => 1500, "Sydney" => 5000, "Hobart" => 150 }
# 最新数据比现在早这么多个月就算"太久没更新"（正常的发布延迟：按月的 2–4 个月，按季的 3–5 个月）
STALE_MONTHS = { monthly: 6, quarterly: 9, cpi: 4 }

# ---------- 下载 ----------
# 成功返回内容（head: true 时返回回应本身）；404 / 410 返回 nil；
# 被拒绝（403、429 等）立即报错，不重试、不绕过；网络问题和 5xx 隔 5 秒重试，最多 5 次
def download(url, binary: false, headers: {}, head: false)
  uri = URI(url)
  last = nil
  tries = hops = 0
  while tries < 5
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 30, read_timeout: 180) do |http|
        h = { "User-Agent" => "Mozilla/5.0" }.merge(headers)
        head ? http.head(uri.request_uri, h) : http.get(uri.request_uri, h)
      end
      case res
      when Net::HTTPSuccess
        return res if head
        return binary ? res.body.b : res.body.force_encoding("UTF-8").scrub
      when Net::HTTPRedirection
        hops += 1
        raise "跳转太多次：#{url}" if hops > 5
        uri = URI.join(uri.to_s, res["location"])
        next
      when Net::HTTPNotFound, Net::HTTPGone then return nil
      when Net::HTTPClientError then raise "网站拒绝了请求（#{res.code}）：#{url}"
      end
      last = "HTTP #{res.code}"
    rescue Timeout::Error, SystemCallError, IOError, OpenSSL::SSL::SSLError, SocketError => e
      last = e.class.name
    end
    tries += 1
    sleep 5
  end
  raise "下载失败（#{last}）：#{url}"
end

# 开放数据目录（CKAN）的回答
def ckan(url)
  text = download(url) or raise "资料目录里没有这一项（404）：#{url}"
  j = JSON.parse(text)
  raise "资料目录回答出错：#{url}" unless j["success"]
  j["result"]
end

# 下载到临时文件夹里，交给 block 读
def with_download(url, name)
  Dir.mktmpdir do |tmp|
    path = File.join(tmp, name)
    File.binwrite(path, download(url, binary: true) || raise("文件不见了（404）：#{url}"))
    yield path
  end
end

# ---------- 月份、季度 ----------
MONTHS = %w[jan feb mar apr may jun jul aug sep oct nov dec]
MONTH_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"

def month_num(name)
  i = MONTHS.index(name.to_s.downcase[0, 3])
  i && i + 1
end

def ym(y, m)
  format("%04d-%02d", y, m)
end

def quarter_of(month)
  y, m = month.split("-").map(&:to_i)
  "#{y}-Q#{(m - 1) / 3 + 1}"
end

def quarter_months(q)
  y, n = q.split("-Q").map(&:to_i)
  (1..3).map { |k| ym(y, (n - 1) * 3 + k) }
end

START_QUARTER = quarter_of(START_MONTH)
THIS_MONTH = Date.today.strftime("%Y-%m")

# 某个月比这个月早几个月
def months_old(month)
  y1, m1 = month.split("-").map(&:to_i)
  y2, m2 = THIS_MONTH.split("-").map(&:to_i)
  (y2 * 12 + m2) - (y1 * 12 + m1)
end

def check_fresh(label, period, limit)
  month = period.include?("Q") ? quarter_months(period).last : period
  old = months_old(month)
  raise "#{label}：最新的数据是 #{period}，已经 #{old} 个月没有新数据了（来源的网址或格式可能变了）" if old > limit
end

# "01-JUL-26"、"2026-07-01"、"1/07/2026" → "2026-07"
def month_of_date(s)
  s = s.to_s.strip
  if (m = s.match(/\A(\d{1,2})-([A-Za-z]{3})-(\d{2}|\d{4})\z/))
    y = m[3].to_i
    y += 2000 if y < 100
    mo = month_num(m[2])
    mo && ym(y, mo)
  elsif (m = s.match(/\A(\d{4})-(\d{2})-\d{2}/))
    ym(m[1].to_i, m[2].to_i)
  elsif (m = s.match(%r{\A\d{1,2}/(\d{1,2})/(\d{4})}))
    ym(m[2].to_i, m[1].to_i)
  end
end

# Excel 的日期数字（1900 年起的天数）→ "2026-07"
def month_of_serial(v)
  return nil unless v.to_s =~ /\A\d+(\.\d+)?\z/
  (Date.new(1899, 12, 30) + v.to_f.floor).strftime("%Y-%m")
end

# ---------- 数字 ----------
def num_s(v)
  return nil if v.nil?
  v = v.to_f.round(1)
  v == v.round ? v.round.to_s : v.to_s
end

def number?(s)
  s.to_s.strip =~ /\A\d+(\.\d+)?\z/
end

def median_of(list)
  return nil if list.size < MIN_COUNT
  s = list.sort
  n = s.size
  n.odd? ? s[n / 2] : (s[n / 2 - 1] + s[n / 2]) / 2.0
end

def new_bucket
  { "all" => [], "house3" => [], "unit2" => [] }
end

def add_rent(bucket, rent, house3, unit2)
  bucket["all"] << rent
  bucket["house3"] << rent if house3
  bucket["unit2"] << rent if unit2
end

def merge_buckets(list)
  out = new_bucket
  list.each { |b| b.each { |t, v| out[t].concat(v) } }
  out
end

# 一组周租 → 写进表里的几行（每种房型一行）
def bucket_rows(key, period, city, bucket, types)
  types.map do |t|
    { key => period, "city" => city, "area" => AREAS[city], "type" => t,
      "median" => num_s(median_of(bucket[t])), "count" => bucket[t].size.to_s }
  end
end

# ---------- 结果表（CSV） ----------
TABLES = {
  monthly:   { file: "#{DIR}/monthly.csv",       head: %w[month city area type median count] },
  quarterly: { file: "#{DIR}/quarterly.csv",     head: %w[quarter city area type median count] },
  cpi_m:     { file: "#{DIR}/cpi_monthly.csv",   head: %w[month city index yoy] },
  cpi_q:     { file: "#{DIR}/cpi_quarterly.csv", head: %w[quarter city index yoy] }
}
# 空格子一律当 nil（写出来是空的，不是 ""）
TABLES.each_value do |t|
  t[:rows] = File.exist?(t[:file]) ? CSV.read(t[:file], headers: true).map { |r| r.to_h.transform_values { |v| v == "" ? nil : v } } : []
end

# 把一批新结果放进表里（同一期、同一城市、同一房型的旧行换掉）
def put_rows(table, rows)
  t = TABLES[table]
  pk = t[:head][0]
  seen = {}
  rows.each { |r| seen[[r[pk], r["city"], r["type"]]] = true }
  t[:rows].reject! { |r| seen[[r[pk], r["city"], r["type"]]] }
  t[:rows].concat(rows)
end

# 表里某个城市已经有的期（只看 all 那一行；CPI 表没有房型）
def periods_of(table, city)
  t = TABLES[table]
  pk = t[:head][0]
  t[:rows].select { |r| r["city"] == city && (r["type"].nil? || r["type"] == "all") }.map { |r| r[pk] }.uniq
end

def save_tables
  TABLES.each_value do |t|
    pk = t[:head][0]
    rows = t[:rows].sort_by { |r| [r[pk].to_s, CITY_ORDER.index(r["city"]) || 99, TYPE_ORDER.index(r["type"].to_s) || 0] }
    text = CSV.generate { |csv| csv << t[:head]; rows.each { |r| csv << t[:head].map { |h| r[h] } } }
    next if File.exist?(t[:file]) && File.read(t[:file]) == text
    File.write(t[:file], text)
    puts "  写入 #{t[:file]}（#{rows.size} 行）"
  end
end

STATE = (JSON.parse(File.read(STATE_FILE)) rescue {})

def step(name)
  puts "== #{name}"
  yield
rescue StandardError => e
  warn "#{name} 失败：#{e.message}"
  warn e.backtrace.first(5).map { |l| "    #{l}" }.join("\n") if ENV["DEBUG"]
  FAILED << name
  detail = if e.message =~ /下载失败（(HTTP \d+)）：https?:\/\/([^\/\s]+)/
             "#{name}（#{$2} #{$1}）"
           else
             name
           end
  FAILED_DETAILS << detail
end

# ---------- 区名 + 邮编 → 大城市区（ABS 的 GCCSA，例如 5GPER = Greater Perth） ----------
# 找房页的 data/househunt/*/prices.json：sub 是「区名|邮编」→ [[SA2 编号, 占比%]]，sa2[编号]["g"] 是 GCCSA。
# 名单里找不到的区名（写法不同等），按同一个邮编里大多数属于哪里来算。
class AreaMap
  def initialize(file)
    raise "找不到区域名单 #{file}（由找房页的「区域房价」步骤生成）" unless File.exist?(file)
    j = JSON.parse(File.read(file))
    sa2 = j["sa2"] or raise "#{file} 里没有 sa2"
    @by_key = {}
    pc = Hash.new { |h, k| h[k] = Hash.new(0.0) }
    (j["sub"] || {}).each do |key, parts|
      w = Hash.new(0.0)
      parts.each { |code, share| g = sa2[code] && sa2[code]["g"]; w[g] += share.to_f if g }
      next if w.empty?
      @by_key[key] = w.max_by { |_, v| v }[0]
      w.each { |g, v| pc[key.split("|")[1]][g] += v }
    end
    raise "#{file} 的区域名单是空的" if @by_key.empty?
    @by_pc = {}
    pc.each { |p, w| @by_pc[p] = w.max_by { |_, v| v }[0] }
  end

  def gccsa(name, postcode)
    p = postcode.to_s.strip.sub(/\.0\z/, "")
    @by_key["#{name.to_s.upcase.gsub(/\s+/, " ").strip}|#{p}"] || @by_pc[p]
  end
end

# ---------- 读 Excel ----------
def xml_text(s)
  s.gsub(/&(amp|lt|gt|quot|apos|#x\h+|#\d+);/) do
    e = Regexp.last_match(1)
    case e
    when "amp" then "&"
    when "lt" then "<"
    when "gt" then ">"
    when "quot" then '"'
    when "apos" then "'"
    else [e.start_with?("#x") ? e[2..-1].hex : e[1..-1].to_i].pack("U")
    end
  end
end

def col_index(letters)
  letters.each_char.reduce(0) { |a, ch| a * 26 + ch.ord - 64 } - 1
end

# 新版 Excel（.xlsx）里名字符合 sheet_re 的那一页：返回每一行（第 0 行 = Excel 的第 1 行；空行是 nil；格子是文字或 nil）
def xlsx_rows(path, sheet_re)
  raise "下载到的不是 Excel 文件（可能是网页）" unless File.binread(path, 2) == "PK"
  part =->(inner) { IO.popen(["unzip", "-p", path, inner], err: File::NULL, &:read).force_encoding("UTF-8").scrub }
  wb = part.call("xl/workbook.xml")
  rels = part.call("xl/_rels/workbook.xml.rels")
  sheets = wb.scan(/<(?:\w+:)?sheet\b[^>]*>/).map { |t| [xml_text(t[/\bname="([^"]*)"/, 1].to_s), t[/\br:id="([^"]*)"/, 1]] }
  _, rid = sheets.find { |n, _| n.strip =~ sheet_re }
  raise "Excel 里找不到「#{sheet_re.source}」这一页（有：#{sheets.map(&:first).join("、")}）" unless rid
  rel = rels.scan(/<Relationship\b[^>]*>/).find { |t| t[/\bId="([^"]*)"/, 1] == rid } or raise "Excel 文件的结构不对"
  target = rel[/\bTarget="([^"]*)"/, 1].to_s.sub(%r{\A/}, "")
  target = "xl/#{target}" unless target.start_with?("xl/")
  strings = part.call("xl/sharedStrings.xml").scan(%r{<(?:\w+:)?si>(.*?)</(?:\w+:)?si>}m).map do |(x)|
    xml_text(x.scan(%r{<(?:\w+:)?t\b[^>]*>([^<]*)</(?:\w+:)?t>}).join)
  end
  rows = []
  part.call(target).scan(%r{<(?:\w+:)?row\b([^>]*)>(.*?)</(?:\w+:)?row>}m) do |rattr, row|
    r = (rattr[/\br="(\d+)"/, 1] || (rows.size + 1)).to_i - 1
    cells = []
    row.scan(%r{<(?:\w+:)?c\b([^>]*?)(?:/>|>(.*?)</(?:\w+:)?c>)}m) do |attrs, body|
      ref = attrs[/\br="([A-Z]+)\d+"/, 1]
      body = body.to_s
      v = if attrs =~ /\bt="s"/
            strings[body[%r{<(?:\w+:)?v>([^<]*)</}, 1].to_i]
          elsif attrs =~ /\bt="inlineStr"/
            xml_text(body.scan(%r{<(?:\w+:)?t\b[^>]*>([^<]*)</(?:\w+:)?t>}).join)
          else
            (x = body[%r{<(?:\w+:)?v>([^<]*)</}, 1]) && xml_text(x)
          end
      cells[ref ? col_index(ref) : cells.size] = v
    end
    rows[r] = cells
  end
  rows
end

# 旧版 Excel（.xls，BIFF5 / BIFF8；塔州偶尔还发这种文件）：返回和 xlsx_rows 一样的格式
def xls_rows(path, sheet_re)
  d = File.binread(path)
  raise "不是旧版 Excel 文件" unless d[0, 8] == ["d0cf11e0a1b11ae1"].pack("H*")
  ssz = 1 << d[30, 2].unpack1("v")
  sec = ->(i) { d.byteslice((i + 1) * ssz, ssz) || "".b }
  difat = d[76, 436].unpack("V*")
  ds = d[68, 4].unpack1("V")
  d[72, 4].unpack1("V").times do
    break if ds >= 0xFFFFFFFA
    blk = sec.call(ds).unpack("V*")
    difat.concat(blk[0...-1])
    ds = blk[-1]
  end
  fat = difat.first(d[44, 4].unpack1("V")).flat_map { |i| sec.call(i).unpack("V*") }
  chain = lambda do |s|
    out = []
    while s < 0xFFFFFFFA && out.size <= fat.size
      out << s
      s = fat[s] || 0xFFFFFFFE
    end
    out
  end
  dir = chain.call(d[48, 4].unpack1("V")).map { |i| sec.call(i) }.join
  book = nil
  (dir.bytesize / 128).times do |k|
    e = dir.byteslice(k * 128, 128)
    n = e[64, 2].unpack1("v")
    next if n < 2 || n > 64
    next unless %w[Workbook Book].include?(e[0, n - 2].force_encoding("UTF-16LE").encode("UTF-8"))
    size = e[120, 4].unpack1("V")
    raise "旧版 Excel：工作簿太小，不支持" if size < d[56, 4].unpack1("V")
    book = chain.call(e[116, 4].unpack1("V")).map { |i| sec.call(i) }.join.byteslice(0, size)
  end
  raise "旧版 Excel：找不到工作簿" unless book
  biff_rows(book, sheet_re)
end

# BIFF8 的文字：长度（1 或 2 字节）+ 1 字节标志 + 字符（标志最低位 = 每个字 2 字节）
def biff8_str(b, off, len_size)
  n = len_size == 1 ? b.getbyte(off) : b.byteslice(off, 2).unpack1("v")
  flags = b.getbyte(off + len_size)
  p = off + len_size + 1
  p += 2 if flags & 0x08 != 0
  p += 4 if flags & 0x04 != 0
  if flags & 0x01 != 0
    b.byteslice(p, n * 2).force_encoding("UTF-16LE").encode("UTF-8", invalid: :replace, undef: :replace)
  else
    b.byteslice(p, n).force_encoding("ISO-8859-1").encode("UTF-8")
  end
end

# BIFF8 的共用文字表（SST），可能跨好几个 CONTINUE 记录；跨记录时字符部分会重新给一个标志字节
def sst_strings(parts)
  seg = 0
  pos = 8
  take = lambda do |n|
    buf = "".b
    while n > 0
      if pos >= parts[seg].bytesize
        seg += 1
        pos = 0
        raise "旧版 Excel：文字表不完整" if seg >= parts.size
      end
      k = [n, parts[seg].bytesize - pos].min
      buf << parts[seg].byteslice(pos, k)
      pos += k
      n -= k
    end
    buf
  end
  Array.new(parts[0].byteslice(4, 4).unpack1("V")) do
    if pos >= parts[seg].bytesize && seg + 1 < parts.size
      seg += 1
      pos = 0
    end
    cch = take.call(2).unpack1("v")
    flags = take.call(1).ord
    runs = flags & 0x08 != 0 ? take.call(2).unpack1("v") : 0
    ext = flags & 0x04 != 0 ? take.call(4).unpack1("V") : 0
    wide = flags & 0x01 != 0
    str = +""
    left = cch
    while left > 0
      if pos >= parts[seg].bytesize
        seg += 1
        raise "旧版 Excel：文字表不完整" if seg >= parts.size
        wide = parts[seg].getbyte(0) & 0x01 != 0
        pos = 1
      end
      avail = parts[seg].bytesize - pos
      n = wide ? [left, avail / 2].min : [left, avail].min
      if n.zero?
        pos = parts[seg].bytesize
        next
      end
      raw = parts[seg].byteslice(pos, wide ? n * 2 : n)
      pos += raw.bytesize
      str << (wide ? raw.force_encoding("UTF-16LE").encode("UTF-8", invalid: :replace, undef: :replace) : raw.force_encoding("ISO-8859-1").encode("UTF-8"))
      left -= n
    end
    take.call(runs * 4 + ext)
    str
  end
end

def rk_value(rk)
  v = if rk & 0x02 != 0
        x = rk >> 2
        (x >= (1 << 29) ? x - (1 << 30) : x).to_f
      else
        [0, rk & 0xFFFFFFFC].pack("VV").unpack1("E")
      end
  rk & 0x01 != 0 ? v / 100.0 : v
end

def num_text(v)
  v == v.floor && v.abs < 1e15 ? v.to_i.to_s : v.to_s
end

def biff_rows(book, sheet_re)
  pos = 0
  read = lambda do
    return nil if pos + 4 > book.bytesize
    t, l = book.byteslice(pos, 4).unpack("vv")
    body = book.byteslice(pos + 4, l) || "".b
    pos += 4 + l
    [t, body]
  end
  t, body = read.call
  raise "旧版 Excel：开头不对" unless t == 0x0809
  biff8 = body.unpack1("v") == 0x0600
  cp = "Windows-1252"
  text8 = ->(raw) { raw.force_encoding(cp).encode("UTF-8", invalid: :replace, undef: :replace) }
  sheets = []
  sst = []
  sst_parts = nil
  while (rec = read.call)
    t, b = rec
    if sst_parts
      if t == 0x003C
        sst_parts << b
        next
      end
      sst = sst_strings(sst_parts)
      sst_parts = nil
    end
    case t
    when 0x0042
      v = b.unpack1("v")
      cp = "Windows-#{v}" if v.between?(1250, 1258)
    when 0x0085
      name = biff8 ? biff8_str(b, 6, 1) : text8.call(b.byteslice(7, b.getbyte(6)))
      sheets << [name, b.unpack1("V")]
    when 0x00FC then sst_parts = [b]
    when 0x000A then break
    end
  end
  _, off = sheets.find { |n, _| n.strip =~ sheet_re }
  raise "旧版 Excel 里找不到「#{sheet_re.source}」这一页（有：#{sheets.map(&:first).join("、")}）" unless off
  pos = off
  rows = []
  setc = ->(r, c, v) { (rows[r] ||= [])[c] = v }
  formula_at = nil
  while (rec = read.call)
    t, b = rec
    case t
    when 0x000A then break
    when 0x0204, 0x00D6
      r, c = b.unpack("vv")
      setc.call(r, c, biff8 ? biff8_str(b, 6, 2) : text8.call(b.byteslice(8, b.byteslice(6, 2).unpack1("v"))))
    when 0x00FD
      r, c, _, i = b.unpack("vvvV")
      setc.call(r, c, sst[i])
    when 0x0203
      r, c = b.unpack("vv")
      setc.call(r, c, num_text(b.byteslice(6, 8).unpack1("E")))
    when 0x027E
      r, c, _, rk = b.unpack("vvvV")
      setc.call(r, c, num_text(rk_value(rk)))
    when 0x00BD
      r, c0 = b.unpack("vv")
      ((b.bytesize - 6) / 6).times { |k| setc.call(r, c0 + k, num_text(rk_value(b.byteslice(6 + k * 6, 4).unpack1("V")))) }
    when 0x0006
      r, c = b.unpack("vv")
      res = b.byteslice(6, 8)
      if res.byteslice(6, 2).unpack1("v") == 0xFFFF
        formula_at = res.getbyte(0).zero? ? [r, c] : nil
      else
        setc.call(r, c, num_text(res.unpack1("E")))
      end
    when 0x0207
      if formula_at
        setc.call(*formula_at, biff8 ? biff8_str(b, 0, 2) : text8.call(b.byteslice(2, b.byteslice(0, 2).unpack1("v"))))
        formula_at = nil
      end
    end
  end
  rows
end

# 按文件开头判断是新版还是旧版 Excel
def excel_rows(path, sheet_re)
  head = File.binread(path, 8)
  return xlsx_rows(path, sheet_re) if head.start_with?("PK")
  return xls_rows(path, sheet_re) if head == ["d0cf11e0a1b11ae1"].pack("H*")
  raise "不认识的文件格式（不是 Excel）"
end

# 找表头：第一行里包含这些名字（不分大小写）的行；返回 [行号, { 名字 => 列号 }]
def find_header(rows, names, label)
  rows.each_with_index do |r, i|
    next unless r
    cells = r.map { |c| c.to_s.strip.downcase.gsub(/\s+/, " ") }
    idx = names.map { |n| cells.index(n) }
    return [i, names.zip(idx).to_h] if idx.all?
  end
  raise "#{label}：表头变了（找不到 #{names.join("、")}）"
end

# ---------- 每一笔押金的州：按月、按季算中位数 ----------
# files：{ "2026-10" => 网址 }；read_month：读一个月的文件 → 周租的 bucket
# 新的月份只下载一次；一个季度的三个月都有了，才算这个季度（要再读一次前两个月的文件，一季一次）
def record_state(city, label, files, types, read_month)
  files = files.select { |m, _| m >= START_MONTH }
  raise "#{label}：找不到 #{START_MONTH} 以后的文件" if files.empty?
  have_m = periods_of(:monthly, city)
  have_q = periods_of(:quarterly, city)
  cache = {}
  rents = lambda do |m|
    cache[m] ||= begin
      b = read_month.call(m, files[m])
      raise "#{label}：#{m} 只有 #{b["all"].size} 笔（太少，文件或格式可能变了）" if b["all"].size < MIN_MONTHLY[city]
      puts "  #{m}：#{b["all"].size} 笔"
      b
    end
  end
  new_m = files.keys.sort - have_m
  full_q = files.keys.map { |m| quarter_of(m) }.uniq.select { |q| quarter_months(q).all? { |m| files[m] } }
  new_q = full_q.select { |q| !have_q.include?(q) || quarter_months(q).any? { |m| new_m.include?(m) } }
  m_rows = new_m.flat_map { |m| bucket_rows("month", m, city, rents.call(m), types) }
  q_rows = new_q.sort.flat_map { |q| bucket_rows("quarter", q, city, merge_buckets(quarter_months(q).map { |m| rents.call(m) }), types) }
  put_rows(:monthly, m_rows)
  put_rows(:quarterly, q_rows)
  puts new_m.empty? && new_q.empty? ? "  没有新数据（最新 #{files.keys.max}）" : "  新的月份：#{new_m.join(" ")}；新的季度：#{new_q.sort.join(" ")}"
  check_fresh(label, files.keys.max, STALE_MONTHS[:monthly])
end

# ---------- ABS 租金指数 ----------
ABS_API = "https://data.api.abs.gov.au/rest/data/ABS,CPI,"
ABS_REGIONS = { "1" => "Sydney", "2" => "Melbourne", "3" => "Brisbane", "4" => "Adelaide", "5" => "Perth",
                "6" => "Hobart", "7" => "Darwin", "8" => "Canberra", "50" => "Australia" }
CPI_MONTHLY_URL   = "#{ABS_API}2.0.0/1+3.115522.10.#{ABS_REGIONS.keys.join("+")}.M"   # 1 = 指数，3 = 比一年前 %
CPI_QUARTERLY_URL = "#{ABS_API}1.1.0/1+3.30014.10.#{ABS_REGIONS.keys.join("+")}.Q"

def abs_table(url, key)
  text = download(url, headers: { "Accept" => "application/vnd.sdmx.data+csv" }) or raise "ABS 没有这个数据（404）：#{url}"
  vals = Hash.new { |h, k| h[k] = {} }
  CSV.parse(text.sub(BOM_START, ""), headers: true) do |r|
    city = ABS_REGIONS[r["REGION"]] or next
    col = { "1" => "index", "3" => "yoy" }[r["MEASURE"]] or next
    next unless r["OBS_VALUE"].to_s =~ /\A-?\d/
    vals[[r["TIME_PERIOD"], city]][col] = r["OBS_VALUE"].to_f.round(2)
  end
  vals.map { |(p, city), v| { key => p, "city" => city, "index" => num_s2(v["index"]), "yoy" => num_s2(v["yoy"]) } }
end

def num_s2(v)
  return nil if v.nil?
  v == v.round ? v.round.to_s : v.to_s
end

def abs_step
  rows = abs_table(CPI_MONTHLY_URL, "month")
  perth = rows.select { |r| r["city"] == "Perth" }.map { |r| r["month"] }
  raise "ABS 租金指数：珀斯只有 #{perth.size} 个月（数据不完整）" if perth.size < 40
  TABLES[:cpi_m][:rows] = rows
  puts "  按月：#{rows.size} 行，最新 #{perth.max}"
  if TABLES[:cpi_q][:rows].size < 1500
    q = abs_table(CPI_QUARTERLY_URL, "quarter")
    raise "ABS 旧版租金指数：只有 #{q.size} 行（数据不完整）" if q.size < 1500
    TABLES[:cpi_q][:rows] = q
    puts "  旧版按季：#{q.size} 行"
  end
  check_fresh("ABS 租金指数", perth.max, STALE_MONTHS[:cpi])
end

# ---------- 西澳：每一笔新押金（一个 zip 里是全部月份） ----------
WA_PACKAGE = "https://housing-data-exchange.ahdap.org/api/3/action/package_show?id=west-australia-rental-bonds-data-2023-current"

# 找房页「租房」用的每个区的租金（2026-12-07 加入）：data/rent/wa_suburbs.json
#   区 = 找房页的区域名单 data/househunt/suburbs.json（珀斯和 Peel，465 个区），按「区名|邮编」对上押金登记的区名和邮编
#   每个区：最近 12 个月新租约的笔数和周租的 10%、20% … 90% 分位数（中间那个 = 中位数），再加前 12 个月的笔数和中位数（看涨了多少）
#   笔数少于 SUB_MIN 的区不写；网页上少于 20 笔的标「笔数少，只能参考」
#   西澳的押金数据没有房型和卧室数：一个区的数字是公寓、联排、独立屋放在一起算的
WA_SUBURBS_FILE = "#{DIR}/wa_suburbs.json"
WA_SUBURB_LIST = "data/househunt/suburbs.json"
SUB_MIN = 5
DECILES = [10, 20, 30, 40, 50, 60, 70, 80, 90]

# 押金登记里的区名写法不一（"PERTH WA"、"MT LAWLEY"、"SAINT JAMES"）→ 区域名单的写法（大写）
def wa_locality(s)
  n = s.to_s.upcase.tr(".,", "  ").gsub(/\s+/, " ").strip
  n.sub(/ WA\z/, "").sub(/\AMT /, "MOUNT ").sub(/\ASAINT /, "ST ")
end

# "2026-09" 往前 / 往后 n 个月
def month_add(month, n)
  y, m = month.split("-").map(&:to_i)
  t = y * 12 + (m - 1) + n
  ym(t / 12, t % 12 + 1)
end

# 分位数（p = 0–100，排好序的数组，按相邻两个数插值；p = 50 就是中位数）
def quantile(sorted, p)
  pos = (sorted.size - 1) * p / 100.0
  lo = pos.floor
  hi = [lo + 1, sorted.size - 1].min
  sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
end

# 一组周租 → { n, q（10%…90% 分位数，整数）}；少于 min 笔返回 nil
def rent_stats(list, min = SUB_MIN)
  return nil if list.size < min
  s = list.sort
  { "n" => s.size, "q" => DECILES.map { |p| quantile(s, p).round } }
end

def write_wa_suburbs(rents, latest, gccsa)
  from = month_add(latest, -11)
  pfrom = month_add(latest, -23)
  pto = month_add(latest, -12)
  cur = Hash.new { |h, k| h[k] = [] }
  prev = Hash.new { |h, k| h[k] = [] }
  city = Hash.new { |h, k| h[k] = { cur: [], prev: [], months: Hash.new { |hh, kk| hh[kk] = [] } } }
  rents.each do |key, list|
    g = gccsa[key]
    list.each do |m, rent|
      if m >= from && m <= latest
        cur[key] << rent
        if g
          city[g][:cur] << rent
          city[g][:months][m] << rent
        end
      elsif m >= pfrom && m <= pto
        prev[key] << rent
        city[g][:prev] << rent if g
      end
    end
  end
  subs = {}
  cur.keys.sort.each do |key|
    st = rent_stats(cur[key]) or next
    pm = prev[key].size >= SUB_MIN ? quantile(prev[key].sort, 50).round : nil
    subs[key] = [st["n"], *st["q"], prev[key].size, pm]
  end
  raise "西澳押金：只有 #{subs.size} 个区有租金（区域名单或格式可能变了）" if subs.size < 200
  cities = {}
  city.keys.sort.each do |g|
    c = city[g]
    st = rent_stats(c[:cur], MIN_COUNT) or next
    recent = (0..2).map { |i| month_add(latest, -i) }.reverse.map do |m|
      med = median_of(c[:months][m])
      [m, med && med.round, c[:months][m].size]
    end
    cities[g] = { "n" => st["n"], "q" => st["q"], "np" => c[:prev].size,
                  "mp" => c[:prev].size >= MIN_COUNT ? quantile(c[:prev].sort, 50).round : nil, "recent" => recent }
  end
  out = {
    "source" => "WA Government rental bond lodgements (National Housing Data Exchange, AHDAP), CC BY 4.0",
    "latest" => latest, "from" => from, "prev" => [pfrom, pto],
    "cols" => %w[n p10 p20 p30 p40 p50 p60 p70 p80 p90 n_prev median_prev],
    "city" => cities,
    "sub" => subs
  }
  text = JSON.generate(out) + "\n"
  return if File.exist?(WA_SUBURBS_FILE) && File.read(WA_SUBURBS_FILE) == text
  File.write(WA_SUBURBS_FILE, text)
  puts "  写入 #{WA_SUBURBS_FILE}（#{subs.size} 个区，#{from} → #{latest}）"
end

def wa_step
  zips = ckan(WA_PACKAGE)["resources"].map do |r|
    u = r["url"].to_s
    m = File.basename(u).match(/#{MONTH_RE}[-_]?(\d{4})\.zip\z/i)
    m && [ym(m[2].to_i, month_num(m[1])), u]
  end.compact
  latest, url = zips.max_by(&:first)
  raise "西澳押金：资料目录里找不到数据文件（zip）" unless url
  subs_latest = (JSON.parse(File.read(WA_SUBURBS_FILE))["latest"] rescue nil)
  if STATE["wa_zip_month"] == latest || (periods_of(:monthly, "Perth").include?(latest) && subs_latest == latest)
    puts "  没有新数据（最新 #{subs_latest || latest}）"
    return check_fresh("西澳押金", subs_latest || latest, STALE_MONTHS[:monthly])
  end
  areas = AreaMap.new("data/househunt/prices.json")
  raise "找不到区域名单 #{WA_SUBURB_LIST}" unless File.exist?(WA_SUBURB_LIST)
  gccsa = {}   # 区域名单里的区 → 它属于大珀斯（5GPER）还是西澳其他地区（5RWAU）
  JSON.parse(File.read(WA_SUBURB_LIST, encoding: "UTF-8")).each do |s|
    gccsa["#{s["n"].upcase.gsub(/\s+/, " ").strip}|#{s["p"]}"] = areas.gccsa(s["n"], s["p"])
  end
  sub_rents = Hash.new { |h, k| h[k] = [] }   # 「区名|邮编」→ [[月份, 周租], …]（只留最近 24 个月）
  keep_from = month_add(latest, -23)
  months = Hash.new { |h, k| h[k] = new_bucket }
  files = 0
  with_download(url, "wa.zip") do |path|
    names = IO.popen(["unzip", "-Z1", path], &:read).force_encoding("UTF-8").scrub.split("\n")
    names.grep(/\.csv\z/i).reject { |n| n.include?("__MACOSX") }.each do |name|
      text = IO.popen(["unzip", "-p", path, name], &:read).force_encoding("UTF-8").scrub.sub(BOM_START, "")
      next unless text[0, 300] =~ /LODGEMENT DATE/i && text[0, 300] =~ /WEEKLY RENT/i
      files += 1
      CSV.parse(text, headers: true, header_converters: ->(h) { h.to_s.strip.upcase }) do |r|
        m = month_of_date(r["LODGEMENT DATE"]) or next
        rent = r["WEEKLY RENT AMOUNT"].to_s.delete(",$").to_f
        next if rent < MIN_RENT
        if m >= keep_from
          key = "#{wa_locality(r["LOCALITY NAME"])}|#{r["POSTCODE"].to_s.strip.sub(/\.0\z/, "")}"
          sub_rents[key] << [m, rent] if gccsa.key?(key)
        end
        next unless areas.gccsa(r["LOCALITY NAME"], r["POSTCODE"]) == "5GPER"
        add_rent(months[m], rent, false, false)
      end
    end
  end
  raise "西澳押金：zip 里找不到每月的押金登记表（格式可能变了）" if files.zero?
  months.select! { |m, _| m >= START_MONTH }
  thin = months.select { |_, b| b["all"].size < MIN_MONTHLY["Perth"] }.keys
  raise "西澳押金：#{thin.join(" ")} 的笔数太少（文件或格式可能变了）" if thin.any?
  data_latest = months.keys.max
  # 西澳有时候会按「发布月份」命名压缩包（例如 dec2026.zip 里数据只到 2026-11）：允许比文件名少 1 个月
  raise "西澳押金：zip 里最新的月份（#{data_latest}）和文件名（#{latest}）差太多" unless data_latest && (data_latest == latest || data_latest == month_add(latest, -1))
  m_rows = months.keys.sort.flat_map { |m| bucket_rows("month", m, "Perth", months[m], ["all"]) }
  full_q = months.keys.map { |m| quarter_of(m) }.uniq.select { |q| quarter_months(q).all? { |m| months.key?(m) } }
  q_rows = full_q.sort.flat_map { |q| bucket_rows("quarter", q, "Perth", merge_buckets(quarter_months(q).map { |m| months[m] }), ["all"]) }
  put_rows(:monthly, m_rows)
  put_rows(:quarterly, q_rows)
  puts "  #{months.size} 个月（#{months.keys.min} → #{data_latest}），#{full_q.size} 个完整季度，最新一个月 #{months[data_latest]["all"].size} 笔"
  write_wa_suburbs(sub_rents, data_latest, gccsa)
  STATE["wa_zip_month"] = latest
  check_fresh("西澳押金", data_latest, STALE_MONTHS[:monthly])
end

# ---------- 新州：每月一个 Excel ----------
NSW_PAGE = "https://www.nsw.gov.au/housing-and-construction/rental-forms-surveys-and-data/rental-bond-data"

def nsw_step
  html = download(NSW_PAGE) or raise "新州押金：网页不见了（404）"
  files = {}
  html.scan(%r{<a\b[^>]*href="([^"]+\.xlsx)"[^>]*>(.*?)</a>}im) do |href, text|
    t = text.gsub(/<[^>]+>/, " ").gsub(/\s+/, " ")
    m = t.match(/bond lodgement data\s*-\s*#{MONTH_RE}\s+(\d{4})/i) or next
    files[ym(m[2].to_i, month_num(m[1]))] ||= URI.join(NSW_PAGE, xml_text(href)).to_s
  end
  raise "新州押金：网页上找不到每月的文件（网页格式可能变了）" if files.empty?
  areas = AreaMap.new("data/househunt/nsw/prices.json")
  sydney = Hash.new { |h, pc| h[pc] = areas.gccsa("", pc) == "1GSYD" }
  record_state("Sydney", "新州押金", files, TYPE_ORDER, lambda do |month, url|
    with_download(url, "nsw.xlsx") do |path|
      rows = xlsx_rows(path, /./)
      hi, col = find_header(rows, ["postcode", "dwelling type", "bedrooms", "weekly rent"], "新州押金 #{month}")
      date_col = rows[hi].index { |c| c.to_s.strip.downcase == "lodgement date" }
      b = new_bucket
      in_month = total = 0
      rows[(hi + 1)..-1].each do |r|
        next unless r && number?(r[col["weekly rent"]])
        total += 1
        in_month += 1 if date_col.nil? || month_of_serial(r[date_col]) == month
        next unless sydney[r[col["postcode"]].to_s.strip.sub(/\.0\z/, "")]
        rent = r[col["weekly rent"]].to_f
        next if rent < MIN_RENT
        type = r[col["dwelling type"]].to_s.strip.upcase
        beds = r[col["bedrooms"]].to_s.strip.sub(/\.0\z/, "")
        add_rent(b, rent, type == "H" && beds == "3", type == "F" && beds == "2")
      end
      raise "新州押金：#{month} 的文件里大部分不是这个月的登记（文件可能放错了）" if in_month < total * 0.8
      b
    end
  end)
end

# ---------- 塔州：每月一个 Excel（data.gov.au，每个财政年度一个资料包） ----------
TAS_SEARCH = "https://data.gov.au/data/api/3/action/package_search?fq=organization:department-of-justice-tasmania" \
             "&q=title:%22rental%20bond%20and%20rental%20data%22&rows=100"

def tas_step
  found = {}
  ckan(TAS_SEARCH)["results"].each do |p|
    (p["resources"] || []).each do |r|
      url = r["url"].to_s
      next if url.empty?
      m = r["name"].to_s.match(/\b#{MONTH_RE}\.?[\s_-]*(\d{4})\b/i)
      month = m && ym(m[2].to_i, month_num(m[1]))
      if month.nil? && (m = File.basename(url).match(/#{MONTH_RE}[-_]?(\d{4}|\d{2})\.xlsx?\z/i))
        y = m[2].to_i
        month = ym(y < 100 ? y + 2000 : y, month_num(m[1]))
      end
      next unless month
      stamp = (r["last_modified"] || r["created"]).to_s
      found[month] = [url, stamp] if found[month].nil? || stamp > found[month][1]
    end
  end
  files = found.map { |m, (u, _)| [m, u] }.to_h
  raise "塔州押金：资料目录里找不到每月的文件" if files.empty?
  areas = AreaMap.new("data/househunt/tas/prices.json")
  record_state("Hobart", "塔州押金", files, TYPE_ORDER, lambda do |month, url|
    with_download(url, "tas#{File.extname(URI(url).path)}") do |path|
      rows = excel_rows(path, /\Aactive/i)
      names = ["suburb", "postcode", "weekly rent", "bond lodgement date", "number of bedrooms", "dwelling / premises type", "housing type"]
      hi, col = find_header(rows, names, "塔州押金 #{month}")
      b = new_bucket
      in_month = total = 0
      rows[(hi + 1)..-1].each do |r|
        next unless r && number?(r[col["weekly rent"]])
        total += 1
        next unless month_of_serial(r[col["bond lodgement date"]]) == month
        in_month += 1
        next if r[col["housing type"]].to_s =~ /community/i
        next unless areas.gccsa(r[col["suburb"]], r[col["postcode"]]) == "6GHOB"
        rent = r[col["weekly rent"]].to_f
        next if rent < MIN_RENT
        dwelling = r[col["dwelling / premises type"]].to_s.strip.downcase
        beds = r[col["number of bedrooms"]].to_s.strip.sub(/\.0\z/, "")
        add_rent(b, rent, dwelling == "separate house" && beds == "3", %w[unit apartment flat].include?(dwelling) && beds == "2")
      end
      raise "塔州押金：#{month} 的文件里大部分不是这个月的登记（文件可能放错了）" if in_month < total * 0.8
      b
    end
  end)
end

# ---------- 维州：按季的中位数（一个 Excel 里是 1999 年以来的全部季度） ----------
VIC_PACKAGE = "https://discover.data.vic.gov.au/api/3/action/package_show?id=rental-report-quarterly-quarterly-median-rents-by-lga"
VIC_SHEETS = { "all" => /\Aall properties\z/i, "house3" => /\A3 bedroom house\z/i, "unit2" => /\A2 bedroom flat\z/i }

def quarter_label(month_name, year)
  mo = month_num(month_name)
  mo && "#{year}-Q#{(mo - 1) / 3 + 1}"
end

def vic_step
  list = ckan(VIC_PACKAGE)["resources"].map do |r|
    next unless r["format"].to_s =~ /xlsx/i || r["url"].to_s =~ /\.xlsx\z/i   # 网址是 dffh.vic.gov.au 的下载页，会跳到文件
    m = r["name"].to_s.match(/\b(mar|jun|sep|dec)[a-z]*\.?\s+(\d{4})\b/i)
    m && [quarter_label(m[1], m[2]), r["url"]]
  end.compact
  latest, url = list.max_by(&:first)
  raise "维州租金：资料目录里找不到季度文件" unless url
  if periods_of(:quarterly, "Melbourne").include?(latest)
    puts "  没有新数据（最新 #{latest}）"
    return check_fresh("维州租金", latest, STALE_MONTHS[:quarterly])
  end
  out = []
  with_download(url, "vic.xlsx") do |path|
    VIC_SHEETS.each do |type, re|
      rows = xlsx_rows(path, re)
      hr = rows.index { |r| r && r.count { |c| c.to_s.strip == "Median" } > 10 } or raise "维州租金：找不到 Count / Median 表头"
      labels = rows[hr - 1] || []
      metro = rows.find { |r| r && r[1].to_s.strip == "Metro" } or raise "维州租金：找不到 Metro 那一行"
      rows[hr].each_with_index do |c, j|
        next unless c.to_s.strip == "Median"
        m = (labels[j] || labels[j - 1]).to_s.strip.match(/\A([A-Za-z]{3})[a-z]*\s+(\d{4})\z/) or next
        q = quarter_label(m[1], m[2])
        next unless q && q >= START_QUARTER && number?(metro[j])
        count = rows[hr][j - 1].to_s.strip == "Count" ? metro[j - 1].to_s.strip[/\A\d+/] : nil
        out << { "quarter" => q, "city" => "Melbourne", "area" => AREAS["Melbourne"], "type" => type,
                 "median" => num_s(metro[j].to_f), "count" => count }
      end
    end
  end
  got = out.select { |r| r["type"] == "all" }.map { |r| r["quarter"] }
  raise "维州租金：文件里最新的季度（#{got.max}）和目录里写的（#{latest}）对不上" unless got.max == latest
  put_rows(:quarterly, out)
  puts "  #{got.size} 个季度（#{got.min} → #{latest}），最新 all $#{out.find { |r| r["quarter"] == latest && r["type"] == "all" }["median"]}"
  check_fresh("维州租金", latest, STALE_MONTHS[:quarterly])
end

# ---------- 昆州：RTA 的一个 Excel（同一个网址，每季更新；看文件修改时间决定要不要下载） ----------
QLD_FILE = "https://www.rta.qld.gov.au/sites/default/files/2023-04/rta-bond-statistics.xlsx"
QLD_PAGE = "https://www.rta.qld.gov.au/forms-resources/rta-data-releases/median-rents-quarterly-data"   # 链到上面那个文件的网页
QLD_TYPES = { "All dwellings" => "all", "House 3" => "house3", "Flat 2" => "unit2" }

# 按地方政府的表：{ [季度, 房型] => 数字 }（只要 Brisbane (C)）
def qld_table(rows, label)
  hr = rows.index { |r| r && r.any? { |c| c.to_s.strip == "Local Government Area" } } or raise "昆州 RTA：#{label}找不到表头"
  ia = rows[hr].index { |c| c.to_s.strip == "Local Government Area" }
  id = rows[hr].index { |c| c.to_s.strip == "Dwelling" } or raise "昆州 RTA：#{label}找不到 Dwelling 一栏"
  mr = ((hr + 1)..(hr + 3)).find { |i| rows[i] && rows[i].count { |c| c.to_s.strip =~ /\A(Mar|Jun|Sep|Dec)\z/ } > 10 }
  raise "昆州 RTA：#{label}找不到月份那一行" unless mr
  years = rows[mr + 1] || []
  cols = {}
  year = nil
  rows[mr].each_with_index do |c, j|
    year = years[j].to_s.strip[/\A\d{4}/] || year
    q = c.to_s.strip =~ /\A(Mar|Jun|Sep|Dec)\z/ && year && quarter_label(c.to_s.strip, year)
    cols[j] = q if q && q >= START_QUARTER
  end
  out = {}
  lga = nil
  rows[(mr + 2)..-1].each do |r|
    next unless r
    lga = r[ia].to_s.strip unless r[ia].to_s.strip.empty?
    next unless lga == "Brisbane (C)"
    type = QLD_TYPES[r[id].to_s.strip] or next
    cols.each { |j, q| out[[q, type]] = r[j].to_f if number?(r[j]) }
  end
  raise "昆州 RTA：#{label}找不到 Brisbane (C) 的数字" if out.empty?
  out
end

def qld_step
  url = QLD_FILE
  head = download(url, head: true)
  unless head   # 网址换了：到数据网页上找新的
    html = download(QLD_PAGE) or raise "昆州 RTA：文件和数据网页都不见了（404）"
    href = html[/href="([^"]*bond-statistics[^"]*\.xlsx)"/i, 1] or raise "昆州 RTA：数据网页上找不到 Excel 文件"
    url = URI.join(QLD_PAGE, xml_text(href)).to_s
    head = download(url, head: true) or raise "昆州 RTA：文件不见了（404）：#{url}"
  end
  lm = head["last-modified"].to_s
  have = periods_of(:quarterly, "Brisbane")
  old = (STATE["qld"] || {})["last_modified"]
  if !lm.empty? && lm == old && have.any?
    puts "  没有新数据（文件没改过，最新 #{have.max}）"
    return check_fresh("昆州 RTA", have.max, STALE_MONTHS[:quarterly])
  end
  med = cnt = nil
  with_download(url, "qld.xlsx") do |path|
    med = qld_table(xlsx_rows(path, /lga-rents/i), "中位数表")
    cnt = qld_table(xlsx_rows(path, /lga-new-bonds/i), "新押金数量表")
  end
  out = med.map do |(q, type), v|
    c = cnt[[q, type]]
    { "quarter" => q, "city" => "Brisbane", "area" => AREAS["Brisbane"], "type" => type, "median" => num_s(v), "count" => c ? c.round.to_s : nil }
  end
  qs = out.select { |r| r["type"] == "all" }.map { |r| r["quarter"] }
  raise "昆州 RTA：没有 all（All dwellings）的数字" if qs.empty?
  put_rows(:quarterly, out)
  STATE["qld"] = { "last_modified" => lm, "file" => url }
  puts "  #{qs.size} 个季度（#{qs.min} → #{qs.max}）"
  check_fresh("昆州 RTA", qs.max, STALE_MONTHS[:quarterly])
end

# ---------- 南澳：每季一个 Excel ----------
SA_PACKAGE = "https://data.sa.gov.au/data/api/3/action/package_show?id=private-rent-report"

def sa_parse(path, q)
  rows = xlsx_rows(path, /\Aregion\z/i)
  h0 = rows.index { |r| r && r.any? { |c| c.to_s.strip == "Total Median" } } or raise "南澳租金 #{q}：找不到表头"
  r0 = rows[h0]
  r1 = rows[h0 + 1] || []
  r2 = rows[h0 + 2] || []
  idx = ->(row, label) { row.index { |c| c.to_s.strip == label } }
  span = lambda do |group, beds|
    a = idx.call(r0, group) or raise "南澳租金 #{q}：找不到 #{group}"
    z = idx.call(r0, "#{group} Count") or raise "南澳租金 #{q}：找不到 #{group} Count"
    j = (a...z).find { |k| r1[k].to_s.strip =~ /\A#{beds} bedrooms?\z/i } or raise "南澳租金 #{q}：找不到 #{group} #{beds} bedrooms"
    raise "南澳租金 #{q}：#{group} #{beds} bedrooms 下面不是 Count / Median" unless r2[j].to_s.strip == "Count" && r2[j + 1].to_s.strip == "Median"
    [j + 1, j]
  end
  cols = { "all" => [idx.call(r0, "Total Median"), idx.call(r0, "Total Count")],
           "house3" => span.call("Houses", 3), "unit2" => span.call("Flats/Units", 2) }
  title = rows.compact.map { |r| r.compact.join(" ") }.find { |t| t =~ /\d{1,2} \w+ - \d{1,2} \w+ \d{4}/ }
  if title && (m = title.match(/- \d{1,2} (\w+) (\d{4})/)) && quarter_label(m[1], m[2]) && quarter_label(m[1], m[2]) != q
    raise "南澳租金：#{q} 的文件写的是 #{m[1]} #{m[2]}（文件可能放错了）"
  end
  metro = rows.find { |r| r && r[0].to_s.strip =~ /\AMetro Total\z/i } or raise "南澳租金 #{q}：找不到 Metro Total 那一行"
  cols.map do |type, (mi, ci)|
    next unless number?(metro[mi])
    { "quarter" => q, "city" => "Adelaide", "area" => AREAS["Adelaide"], "type" => type,
      "median" => num_s(metro[mi].to_f), "count" => metro[ci].to_s.strip[/\A\d+/] }
  end.compact
end

def sa_step
  list = {}
  ckan(SA_PACKAGE)["resources"].each do |r|
    m = r["name"].to_s.match(/(\d{4})-(\d{2})\b/) or next
    mo = m[2].to_i
    next unless [3, 6, 9, 12].include?(mo)
    q = "#{m[1]}-Q#{mo / 3}"
    list[q] ||= r["url"] if q >= START_QUARTER
  end
  raise "南澳租金：资料目录里找不到季度文件" if list.empty?
  todo = list.keys.sort - periods_of(:quarterly, "Adelaide")
  out = []
  todo.each do |q|
    with_download(list[q], "sa.xlsx") { |path| out.concat(sa_parse(path, q)) }
    puts "  #{q}：all $#{(out.find { |r| r["quarter"] == q && r["type"] == "all" } || {})["median"]}"
  end
  put_rows(:quarterly, out)
  puts "  没有新数据（最新 #{list.keys.max}）" if todo.empty?
  check_fresh("南澳租金", list.keys.max, STALE_MONTHS[:quarterly])
end

# ---------- 开始 ----------
# （被别的脚本 load 进去测试时不运行下面这些）
return unless __FILE__ == $PROGRAM_NAME

SOURCES = [
  ["abs", "ABS 租金指数（8 个首府）", :abs_step],
  ["wa",  "西澳押金（珀斯）", :wa_step],
  ["nsw", "新州押金（悉尼）", :nsw_step],
  ["vic", "维州租金报告（墨尔本）", :vic_step],
  ["qld", "昆州 RTA（布里斯班市）", :qld_step],
  ["sa",  "南澳租金报告（阿德莱德）", :sa_step],
  ["tas", "塔州押金（霍巴特）", :tas_step]
]
only = ENV["ONLY"].to_s.split(",").map(&:strip)
SOURCES.each do |key, label, fn|
  next if only.any? && !only.include?(key)
  step(label) { send(fn) }
end

save_tables
text = JSON.pretty_generate(STATE) + "\n"
File.write(STATE_FILE, text) unless File.exist?(STATE_FILE) && File.read(STATE_FILE) == text

latest = TABLES[:quarterly][:rows].select { |r| r["type"] == "all" }.group_by { |r| r["city"] }
latest.sort_by { |city, _| CITY_ORDER.index(city) || 99 }.each do |city, rows|
  r = rows.max_by { |x| x["quarter"] }
  puts "#{city}：#{r["quarter"]} 新租约周租中位数 $#{r["median"]}（#{r["count"]} 笔）"
end

if FAILED.any?
  File.write(File.join(ENV["RUNNER_TEMP"], "ge_p_err_rent.txt"), FAILED_DETAILS.join("、")) if ENV["RUNNER_TEMP"]
  warn "这些来源这次没有更新成功（保留了旧数据）：#{FAILED.join("、")}"
  exit 1
end
