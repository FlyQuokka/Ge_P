# 找房数据脚本共用的小工具（下载、读 shapefile、多边形计算、写 JSON 等）
# 放置位置：仓库里的 scripts/househunt_lib.rb
# 由 scripts/update_househunt*.rb（各州）、update_suburb_prices.rb 和 build_suburb_sa2.rb（区域房价）调用，自己不单独运行。

require "net/http"
require "json"
require "uri"
require "time"
require "date"
require "tmpdir"

DIR              = "data/househunt"
FAILED           = []
FAILED_DETAILS   = []
STEP_HTTP_ERRORS = []
Dir.mkdir(DIR) unless Dir.exist?(DIR)

# 下载失败后等多久再试（秒）：一共试 4 次。2026-12-10 以前是 3 次、每次隔 5 秒，
# 维州 ArcGIS 查询慢的那几天（12-09、12-10）在 GitHub 上连着失败，本机过一会儿再试就好了
RETRY_WAITS = [10, 30, 60]
# 这些状态码说明文件不在或不让下载，再试也一样，不重试（也不绕过）
NO_RETRY = %w[401 403 404 410]

def download(url, binary: false, waits: RETRY_WAITS)
  uri = URI(url)
  why = "重定向太多"
  (waits.size + 1).times do |i|
    begin
      res = nil
      5.times do
        res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 30, read_timeout: 300) do |http|
          http.get(uri.request_uri, "User-Agent" => "Mozilla/5.0")
        end
        break unless res.is_a?(Net::HTTPRedirection) && res["location"]
        uri = URI.join(uri.to_s, res["location"])
      end
      return binary ? res.body : res.body.to_s.force_encoding("UTF-8").scrub("") if res.is_a?(Net::HTTPSuccess)
      why = res ? "HTTP #{res.code}" : "重定向太多"
      if res && NO_RETRY.include?(res.code)
        warn "  下载失败（#{why}，不重试）：#{url}"
        STEP_HTTP_ERRORS << "#{uri.host} #{why}"
        return nil
      end
    rescue StandardError => e
      why = "#{e.class}"
    end
    break if i == waits.size
    warn "  下载出错（#{why}），#{waits[i]} 秒后再试：#{url}"
    sleep waits[i]
  end
  warn "  下载失败（#{why}，试了 #{waits.size + 1} 次）：#{url}"
  STEP_HTTP_ERRORS << "#{uri.host} #{why}"
  nil
end

# 只问服务器"文件什么时候改过"，不下载文件本身
def last_modified(url)
  uri = URI(url)
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 30, read_timeout: 60) do |http|
    http.head(uri.request_uri, "User-Agent" => "Mozilla/5.0")
  end
  res["last-modified"]
rescue StandardError
  nil
end

# ArcGIS 查询太慢时，服务器常常回 200 加 {"error":{"code":500,"message":""}}（没有说明原因），
# 所以这种回答也隔一会儿再试（20、40 秒）；说明是没权限或找不到的（403、404、498、499）不重试
def get_json(url, tries: 3, waits: RETRY_WAITS)
  tries.times do |i|
    text = download(url, waits: waits) or raise "下载失败：#{url}"
    j = begin
      JSON.parse(text)
    rescue JSON::ParserError
      { "error" => { "message" => "回来的不是 JSON（#{text[0, 60].gsub(/\s+/, " ")}…）" } }
    end
    return j unless j.is_a?(Hash) && (j["error"] || j["status"] == "error")
    e = j["error"].is_a?(Hash) ? j["error"] : { "message" => j["error"] || Array(j["messages"]).join("；") }
    msg = [e["message"], *Array(e["details"])].map(&:to_s).reject(&:empty?).join("；")
    msg = "没有说明原因，多半是查询太慢" if msg.empty?
    msg = "错误 #{e["code"]}：#{msg}" if e["code"]
    raise "#{msg}：#{url}" if i == tries - 1 || %w[403 404 498 499].include?(e["code"].to_s)
    warn "  服务器回答出错（#{msg}），#{20 * (i + 1)} 秒后再试：#{url}"
    sleep 20 * (i + 1)
  end
end

# 查询 ArcGIS 图层的全部结果（一次最多 2000 条，自动翻页）
def arc_all(layer_url, params)
  out = []
  loop do
    q = { f: "json", resultOffset: out.size, resultRecordCount: 1000 }.merge(params)
    j = get_json("#{layer_url}/query?" + URI.encode_www_form(q))
    feats = j["features"] || []
    out.concat(feats)
    break if feats.empty? || !j["exceededTransferLimit"]
  end
  out
end

# 区名比较用：大写、去掉多余空格
def key_name(s)
  s.to_s.upcase.gsub(/\s+/, " ").strip
end

# 尝试做一件事；出错就记下来，保留旧文件
def step(name)
  STEP_HTTP_ERRORS.clear
  yield
rescue StandardError => e
  warn "#{name} 失败：#{e.message}"
  FAILED << name
  FAILED_DETAILS << (STEP_HTTP_ERRORS.empty? ? name : "#{name}（#{STEP_HTTP_ERRORS.last}）")
end

def write_failed_note(key)
  return unless ENV["RUNNER_TEMP"] && !FAILED_DETAILS.empty?
  File.write(File.join(ENV["RUNNER_TEMP"], "ge_p_err_#{key}.txt"), FAILED_DETAILS.join("、"))
end

# "SOUTH PERTH" → "South Perth"，"O'CONNOR" → "O'Connor"，"ST COLUMBA'S" → "St Columba's"
def title_case(name)
  name.downcase.split(" ").map { |w| w.split("'").map(&:capitalize).join("'").sub(/'S\z/, "'s") }.join(" ")
end

def write_json(file, obj)
  File.write("#{DIR}/#{file}", JSON.pretty_generate(obj) + "\n")
end

# ---------- 小工具：多边形 ----------
def ring_area(r)
  s = 0.0
  r.each_cons(2) { |(x0, y0), (x1, y1)| s += x0 * y1 - x1 * y0 }
  s / 2
end

def point_in_rings?((x, y), rings)
  inside = false
  rings.each do |ring|
    j = ring.size - 1
    ring.each_with_index do |(xi, yi), i|
      xj, yj = ring[j]
      inside = !inside if (yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi
      j = i
    end
  end
  inside
end

# 多边形里面的一个点：先试面积中心，不在里面就横着找最宽的一段取中点
def interior_point(rings)
  ring = rings.max_by { |r| ring_area(r).abs }
  a = ring_area(ring)
  return ring[0] if a.abs < 1e-14
  cx = cy = 0.0
  ring.each_cons(2) { |(x0, y0), (x1, y1)| f = x0 * y1 - x1 * y0; cx += (x0 + x1) * f; cy += (y0 + y1) * f }
  cx /= 6 * a
  cy /= 6 * a
  return [cx, cy] if point_in_rings?([cx, cy], [ring])
  xs = []
  ring.each_cons(2) { |(x0, y0), (x1, y1)| xs << x0 + (cy - y0) * (x1 - x0) / (y1 - y0) if (y0 > cy) != (y1 > cy) }
  xs.sort!
  best, width = ring[0], -1
  xs.each_slice(2) { |p, q| next unless q; (best, width = [(p + q) / 2, cy], q - p) if q - p > width }
  best
end

# 边界线点太多时简化：去掉偏离不到 tol 度的点（0.0001 度约 10 米），形状基本不变，相邻两块之间也不会出现缝
def simplify(points, tol)
  return points if points.size < 4
  keep = Array.new(points.size, false)
  keep[0] = keep[-1] = true
  stack = [[0, points.size - 1]]
  until stack.empty?
    s, e = stack.pop
    next if e <= s + 1
    (ax, ay), (bx, by) = points[s], points[e]
    dx, dy = bx - ax, by - ay
    len2 = dx * dx + dy * dy
    far, idx = -1.0, nil
    (s + 1...e).each do |i|
      px, py = points[i]
      t = len2.zero? ? 0.0 : (((px - ax) * dx + (py - ay) * dy) / len2).clamp(0.0, 1.0)
      d = (px - ax - t * dx)**2 + (py - ay - t * dy)**2
      far, idx = d, i if d > far
    end
    next unless far > tol * tol
    keep[idx] = true
    stack << [s, idx] << [idx, e]
  end
  points.each_index.select { |i| keep[i] }.map { |i| points[i] }
end

# 写 JSON：说明信息在前，长长的名单每条一行（文件小，用眼睛也容易看）
def write_json_rows(file, meta, key, rows)
  lines = rows.is_a?(Hash) ? rows.map { |k, v| "    #{k.to_json}: #{v.to_json}" } : rows.map { |r| "    #{r.to_json}" }
  open_br, close_br = rows.is_a?(Hash) ? ["{", "}"] : ["[", "]"]
  parts = meta.map { |k, v| "  #{k.to_json}: #{JSON.generate(v)}" }
  parts << "  #{key.to_json}: #{open_br}\n#{lines.join(",\n")}\n  #{close_br}"
  File.write("#{DIR}/#{file}", "{\n#{parts.join(",\n")}\n}\n")
end

def read_shapefile(dir)
  shp = File.binread(Dir["#{dir}/*.shp"].first)
  dbf = File.binread(Dir["#{dir}/*.dbf"].first)
  # .dbf：每条记录的属性
  n, hlen, rlen = dbf[4, 4].unpack1("V"), dbf[8, 2].unpack1("v"), dbf[10, 2].unpack1("v")
  fields, off = [], 32
  while dbf.getbyte(off) != 0x0D
    fields << [dbf[off, 11].delete("\x00"), dbf.getbyte(off + 16)]
    off += 32
  end
  attrs = Array.new(n) do |i|
    rec, pos = dbf[hlen + i * rlen + 1, rlen - 1], 0
    fields.map { |name, len| v = rec[pos, len].force_encoding("UTF-8").strip; pos += len; [name, v] }.to_h
  end
  # .shp：每条记录的多边形（可能有好几块，含海岛）
  shapes, pos = [], 100
  while pos + 8 <= shp.bytesize
    len = shp[pos + 4, 4].unpack1("N") * 2
    c = shp[pos + 8, len]
    if [5, 15, 25].include?(c[0, 4].unpack1("l<"))
      nparts, npts = c[36, 8].unpack("l<l<")
      parts = c[44, 4 * nparts].unpack("l<*")
      pts = c[44 + 4 * nparts, 16 * npts].unpack("E*").each_slice(2).to_a
      shapes << parts.each_with_index.map { |s, i| pts[s...(parts[i + 1] || npts)] }
    else
      shapes << []
    end
    pos += 8 + len
  end
  attrs.zip(shapes)
end

# 简单的 CSV 拆分（有的格子带引号、里面有逗号）
def csv_cells(line)
  line.scan(/(?:\A|,)("(?:[^"]|"")*"|[^,]*)/).flatten.map { |v| v.start_with?('"') ? v[1..-2].gsub('""', '"') : v }
end

def csv_table(text)
  rows = text.split(/\r?\n/).reject(&:empty?)
  head = csv_cells(rows.shift)
  [head, rows.map { |l| csv_cells(l) }]
end

def with_bbox(h, rings)
  pts = rings.flatten(1)
  xs = pts.map(&:first)
  ys = pts.map(&:last)
  h.merge("rings" => rings, "bbox" => [xs.min, ys.min, xs.max, ys.max])
end

# 在一组多边形里找包含这个点的那一个
def locate(pt, list)
  list.find { |x| b = x["bbox"]; pt[0].between?(b[0], b[2]) && pt[1].between?(b[1], b[3]) && point_in_rings?(pt, x["rings"]) }
end

def month_add(ym, n)
  (Date.strptime(ym + "-01", "%Y-%m-%d") >> n).strftime("%Y-%m")
end

# ---------- 学区边界切块（新州、维州用） ----------
# 一个州的学区边界有好几 MB，网页不可能一次下载。所以切成大小不同的方块（学校密的地方切得小），
# 每块一个文件（t0.json、t1.json…），网页查某个地址时只下载那个地址所在的一块。
TILE_MAX_BYTES = 150_000

# 把一个多边形切到长方形里面（Sutherland–Hodgman 方法；只用来判断"点在不在里面"，切边多出来的线不影响）
def clip_ring(ring, x0, y0, x1, y1)
  pts = ring
  [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].each do |axis, v, dir|
    inside = ->(p) { (p[axis] - v) * dir >= 0 }
    cut = lambda do |a, b|
      t = (v - a[axis]) / (b[axis] - a[axis])
      q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      q[axis] = v
      q
    end
    out = []
    pts.each_with_index do |cur, i|
      prev = pts[i - 1]
      if inside.(cur)
        out << cut.(prev, cur) unless inside.(prev)
        out << cur
      elsif inside.(prev)
        out << cut.(prev, cur)
      end
    end
    pts = out
    return nil if pts.size < 3
  end
  pts
end

def ring_box(r)
  xs = r.map(&:first)
  ys = r.map(&:last)
  [xs.min, ys.min, xs.max, ys.max]
end

# 一块方块：里面的学区（已经切好）太大就再分成 4 块
def build_tiles(dir, box, feats, depth, tiles)
  x0, y0, x1, y1 = box
  inside = feats.map do |f|
    rings = f[:rings].map do |r|
      b = ring_box(r)
      next nil if b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1
      b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1 ? r : clip_ring(r, x0, y0, x1, y1)
    end.compact
    rings.empty? ? nil : f.merge(rings: rings)
  end.compact
  return if inside.empty?
  body = inside.map { |f| [f[:id], f[:t], f[:ct], f[:rings].map { |r| r.map { |p| p.map { |v| v.round(5) } } }] }
  size = JSON.generate(body).bytesize
  if size > TILE_MAX_BYTES && depth < 12
    xm, ym = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    [[x0, y0, xm, ym], [xm, y0, x1, ym], [x0, ym, xm, y1], [xm, ym, x1, y1]].each { |b| build_tiles(dir, b, inside, depth + 1, tiles) }
  else
    name = "t#{tiles.size}.json"
    File.write("#{dir}/#{name}", JSON.generate({ "b" => box.map { |v| v.round(6) }, "f" => body }) + "\n")
    tiles << box.map { |v| v.round(6) } + [name]
  end
end

# ---------- 区域房价用：澳洲统计局（ABS）的统计区 ----------
# 各州的州代码（ABS 的 STATE_CODE_2021）和资料文件夹
ABS_STATES = { "WA" => ["5", DIR], "NSW" => ["1", "#{DIR}/nsw"], "VIC" => ["2", "#{DIR}/vic"],
               "QLD" => ["3", "#{DIR}/qld"], "SA" => ["4", "#{DIR}/sa"], "TAS" => ["6", "#{DIR}/tas"] }
ABS_SA2_LAYER = "https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/SA2/MapServer/0"

# 某个经纬度在哪个 SA2（ABS 的公开地图服务，按位置查一次）；查不到返回 nil
def abs_sa2_at((x, y))
  q = { f: "json", geometry: "#{x},#{y}", geometryType: "esriGeometryPoint", inSR: 4326,
        spatialRel: "esriSpatialRelIntersects", outFields: "sa2_code_2021", returnGeometry: false }
  # 一次最多查 80 个点，所以不要等太久（和以前一样：最多试 3 次、隔 5 秒）
  f = (get_json("#{ABS_SA2_LAYER}/query?" + URI.encode_www_form(q), tries: 1, waits: [5, 5])["features"] || [])[0]
  f && f["attributes"].values.first.to_s
end

# suburbs.json 里一个区的钥匙："APPLECROSS|6153"（名字大写 + 邮编，同名不同邮编的区分开）
def suburb_key(s)
  "#{key_name(s["n"])}|#{s["p"]}"
end
