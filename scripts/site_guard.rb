# encoding: utf-8
# 网站防火墙 + 个人信息守卫（2026-12-10 加入）
#
# 网站放在 GitHub Pages 上，没有自己的服务器，挡不了「服务器级」的攻击（那部分 GitHub 负责）。
# 真正会伤到你自己信息的，是网页里被人塞进恶意程序：它能读出浏览器里存的出生资料、住址、找房清单，再偷偷发出去。
# 所以这里在每一页加一道「内容安全策略」（CSP，浏览器执行的白名单）：
#   · 程序只能来自本站和 3 个固定版本的图表 / 地图库（外加用户自己点开时的 TradingView 图）；
#     网页里直接写的程序、onclick= 之类一律不执行 —— 就算哪里漏了转义、有人在地图数据（OSM 谁都能改）里写了恶意代码，也跑不起来；
#   · 只能连下面列出的政府地图、地址、行情服务器，别的地方一律连不上 —— 就算有恶意代码也没法把资料发出去；
#   · 不能被改成别的「基准网址」、不能提交表单到别处、不能加载插件。
# 外部图表 / 地图库加了「完整性校验」（SRI）：文件被人改过一个字节，浏览器就不执行。
#
#   ruby scripts/site_guard.rb fix            把下面的规则写进每一页（加了新的外部服务器、新页面以后跑一次）
#   ruby scripts/site_guard.rb check          检查每一页：有没有规则、HTML 里有没有直接写程序、外部库有没有校验
#   ruby scripts/site_guard.rb privacy        检查准备提交的改动和提交人邮箱里有没有个人信息（只在本机跑）
#   ruby scripts/site_guard.rb install-hooks  装好本机的 git 钩子：每次提交、上传前自动跑 check 和 privacy
#
# 个人信息清单放在仓库外面：~/.config/ge_p/private_patterns.txt（一行一条，不分大小写；文件只在这台电脑上，永远不上传）。
# 这里只写规则，不写任何个人信息。
require "open3"
require "digest"

ROOT = File.expand_path("..", __dir__)

# ---------- 允许的外部来源 ----------
# 新加一个在浏览器里直接读取的服务器，要加到这里，再跑一次 fix；不然那个功能会被拦住（浏览器控制台会显示 Content-Security-Policy）
LIBS = {   # 固定版本的外部库：文件 → 完整性校验值（cdnjs 官方给的 sha512 / jsDelivr 官方 sha256 对过）
  "https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js" =>
    "sha512-CQBWl4fJHWbryGE+Pc7UAxWMUMNMWzWxF4SQo9CgkJIN1kx6djDQZjh3Y8SZ1d+6I+1zze6Z7kHXO7q3UyZAWw==",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js" =>
    "sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g==",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" =>
    "sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw==",
  "https://cdn.jsdelivr.net/npm/lightweight-charts@5.2.1/dist/lightweight-charts.standalone.production.js" =>
    "sha384-KkYqTZlM13Zya6fVUF3IGCBOQ1ehFeJVVgxaVvD/0MebineF9EI8Jkd3NnWNChqN",
}
LIB_DIRS = %w[
  https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/
  https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/
  https://cdn.jsdelivr.net/npm/lightweight-charts@5.2.1/
]
TRADINGVIEW_SCRIPT = "https://s3.tradingview.com/external-embedding/"   # 股票页「加载 TradingView 图」：用户点了才加载
TRADINGVIEW_FRAMES = %w[https://s.tradingview.com https://www.tradingview-widget.com]
# 地图底图、地址、区界、规划图层（各州政府、ABS、ArcGIS 上的政府图层）：既要读数据，也要显示图片
MAP_HOSTS = %w[
  https://tile.openstreetmap.org
  https://public-services.slip.wa.gov.au
  https://portal.spatial.nsw.gov.au https://maps.six.nsw.gov.au https://mapprod3.environment.nsw.gov.au
  https://services-ap1.arcgis.com https://services2.arcgis.com https://tiles.arcgis.com
  https://opendata.maps.vic.gov.au https://base.maps.vic.gov.au
  https://spatial-gis.information.qld.gov.au https://spatial-img.information.qld.gov.au
  https://location.sa.gov.au https://basemap.geohub.sa.gov.au
  https://services.thelist.tas.gov.au
  https://geo.abs.gov.au
]
# 只读数据的服务：地名查询（OSM Nominatim）、街道水系（Overpass 4 台备用）、地形高程（Open-Meteo）
API_HOSTS = %w[
  https://nominatim.openstreetmap.org
  https://overpass.openstreetmap.fr https://maps.mail.ru https://overpass-api.de https://overpass.kumi.systems
  https://api.open-meteo.com
]

def policy
  [
    "default-src 'self'",
    "script-src #{(["'self'"] + LIB_DIRS + [TRADINGVIEW_SCRIPT]).join(" ")}",
    # 页面大量用 style="…"（只影响样式，不能执行程序），所以样式保留 'unsafe-inline'
    "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/",
    "img-src #{(["'self'", "data:", "blob:", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/"] + MAP_HOSTS).join(" ")}",
    "connect-src #{(["'self'"] + MAP_HOSTS + API_HOSTS).join(" ")}",
    "frame-src #{TRADINGVIEW_FRAMES.join(" ")}",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join("; ")
end

CSP_META = %(<meta http-equiv="Content-Security-Policy" content="#{policy}">)
# 点到别的网站时，只告诉对方「从 flyquokka.github.io 来」，不带具体页面和参数（OSM 地名查询要求有来源）
REF_META = %(<meta name="referrer" content="strict-origin-when-cross-origin">)
CSP_RE = /<meta http-equiv="Content-Security-Policy" content="[^"]*">\n?/
REF_RE = /<meta name="referrer" content="[^"]*">\n?/

def pages
  out, = Open3.capture2("git", "ls-files", "*.html", chdir: ROOT)
  out.split("\n").reject { |p| p.include?("/") }
end

def read_file(rel)
  File.read(File.join(ROOT, rel), encoding: "UTF-8")
end

def fix
  pages.each do |p|
    s = read_file(p)
    s = s.gsub(CSP_RE, "").gsub(REF_RE, "")
    anchor = s[/<meta charset="utf-8">\n/i] or abort "#{p}：找不到 <meta charset=\"utf-8\">"
    s = s.sub(anchor, anchor + CSP_META + "\n" + REF_META + "\n")
    LIBS.each do |url, sri|
      s = s.gsub(/<(script|link)([^>]*?) (src|href)="#{Regexp.escape(url)}"([^>]*)>/) do
        tag, pre, attr, post = $1, $2, $3, $4
        rest = (pre + post).gsub(/\s+(integrity|crossorigin|referrerpolicy)="[^"]*"/, "")
        %(<#{tag}#{rest} #{attr}="#{url}" integrity="#{sri}" crossorigin="anonymous" referrerpolicy="no-referrer">)
      end
    end
    File.write(File.join(ROOT, p), s)
  end
  puts "已更新 #{pages.size} 页"
end

def check
  errs = []
  asset_versions = Hash.new { |h, k| h[k] = Hash.new { |h2, k2| h2[k2] = [] } }
  pages.each do |p|
    s = read_file(p)
    errs << "#{p}：缺少或不是最新的防火墙规则（跑 ruby scripts/site_guard.rb fix）" unless s.scan(CSP_RE).size == 1 && s.include?(CSP_META)
    errs << "#{p}：缺少 referrer 设置（跑 fix）" unless s.include?(REF_META)
    s.scan(/<script(?![^>]*\bsrc=)[^>]*>/) { errs << "#{p}：HTML 里直接写了程序 #{$&}（会被防火墙拦住；把程序放进 assets/pages/ 下的 .js 文件再用 <script src> 加载）" }
    s.scan(/<[a-z][^>]*\son[a-z]+\s*=/i) { errs << "#{p}：标签上写了 on…= 事件（会被拦住；改用 addEventListener）：#{$&[0, 80]}" }
    s.scan(/href\s*=\s*["']\s*javascript:/i) { errs << "#{p}：HTML 里写了 javascript: 链接（会被拦住）：#{$&}" }
    s.scan(/<(?:script|link)[^>]*(?:src|href)="(https?:[^"]+)"[^>]*>/) do
      tag, url = $&, $1
      next if tag.start_with?("<link") && tag !~ /rel="stylesheet"/
      sri = LIBS[url]
      if !sri then errs << "#{p}：外部文件不在允许清单里：#{url}"
      elsif !tag.include?(%(integrity="#{sri}")) || !tag.include?('crossorigin="anonymous"') then errs << "#{p}：#{url} 缺少完整性校验（跑 fix）"
      end
    end
    s.scan(/(?:src|href)=["']((?:assets|data)\/[^"'?#]+)(?:\?v=([0-9]+))?/) do |m|
      errs << "#{p}：引用的文件不存在：#{m[0]}" unless File.exist?(File.join(ROOT, m[0]))
      asset_versions[m[0]][m[1] || "none"] << p if m[0].start_with?("assets/") && m[1]
    end
  end
  asset_versions.each do |asset, by_v|
    next if by_v.size <= 1
    detail = by_v.map { |v, ps| "v=#{v} (#{ps.join(', ')})" }.join(" vs ")
    errs << "跨页 ?v= 版本不一致：#{asset} -> #{detail}"
  end
  js, = Open3.capture2("git", "ls-files", "assets/*.js", "assets/**/*.js", chdir: ROOT)
  (js.split("\n") | Dir.glob("assets/**/*.js", base: ROOT)).uniq.each do |f|
    next unless File.exist?(File.join(ROOT, f))
    src = read_file(f)
    src.each_line.with_index(1) do |l, i|
      next if l =~ /^\s*\/\//
      errs << "#{f}:#{i}：用了 eval / new Function（会被防火墙拦住）" if l =~ /(?:^|[^.\w])eval\(|(?:window|globalThis|self)\.eval\(|new Function\(/
      errs << "#{f}:#{i}：在拼出来的 HTML 里写了 on…= 事件（会被拦住；改用 addEventListener）" if l =~ /<[a-z][^<>]*\son(click|error|load|change|input|submit|mouse\w+|key\w+|focus|blur)\s*=/i
      errs << "#{f}:#{i}：用了 setAttribute(\"on…\")（会被拦住；改用 addEventListener）" if l =~ /\.setAttribute\s*\(\s*["'`]on[a-z]+["'`]/i
      errs << "#{f}:#{i}：给 setTimeout/setInterval 传了字符串（会被防火墙拦住）" if l =~ /\b(?:setTimeout|setInterval)\s*\(\s*["'`]/
      errs << "#{f}:#{i}：javascript: 链接（会被拦住）" if l =~ /["'`]\s*javascript:/i
    end
    # 跨行模板字符串里的内联事件处理（单行正则会漏检）
    if src =~ /<[a-z][^<>]*\s+on(click|error|load|change|input|submit|mouse\w+|key\w+|focus|blur)\s*=/im
      errs << "#{f}：跨行拼出来的 HTML 里写了 on…= 事件（会被拦住；改用 addEventListener）"
    end
  end
  if errs.empty?
    puts "防火墙检查通过（#{pages.size} 页）"
  else
    puts errs.uniq
    exit 1
  end
end

# ---------- 个人信息守卫（只在本机） ----------
PRIVATE_FILE = ENV["GE_P_PRIVATE"] || File.expand_path("~/.config/ge_p/private_patterns.txt")
SECRET_RES = {
  "GitHub 令牌" => /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/,
  "AWS 密钥" => /\bAKIA[0-9A-Z]{16}\b/,
  "私钥" => /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  "API 密钥" => /\b(sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|xox[abprs]-[A-Za-z0-9-]{10,})\b/,
}
EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/
EMAIL_OK = /@(users\.noreply\.github\.com|noreply\.github\.com|anthropic\.com|example\.(com|org)|sec\.gov)\z/i

def private_patterns
  return [] unless File.exist?(PRIVATE_FILE)
  File.readlines(PRIVATE_FILE, encoding: "UTF-8").map(&:strip).reject { |l| l.empty? || l.start_with?("#") }.map(&:downcase)
end

# 检查一段文字；只报「第几条个人信息、在哪」，不把内容本身打印出来
def mask(e)
  e.sub(/\A([^@]{0,2})[^@]*/, '\1…')
end

def scan_text(text, where, pats, errs, emails: true)
  low = text.downcase
  pats.each_with_index { |pt, i| errs << "#{where}：含有你的第 #{i + 1} 条个人信息（清单在 #{PRIVATE_FILE}）" if low.include?(pt) }
  SECRET_RES.each { |name, re| errs << "#{where}：像是#{name}" if text =~ re }
  return unless emails
  text.scan(EMAIL_RE).each { |m| errs << "#{where}：含有邮箱地址（#{mask(m)}）" unless m =~ EMAIL_OK }
end

def check_ident(name, email, where, pats, errs)
  unless email =~ /@users\.noreply\.github\.com\z|\Anoreply@github\.com\z/
    errs << "#{where}的邮箱 #{mask(email)} 不是 GitHub 隐私邮箱，会公开在 GitHub 上。改用：git config user.email 编号+用户名@users.noreply.github.com"
  end
  scan_text(name.to_s, "#{where}的名字", pats, errs, emails: false)
end

def scan_diff(diff, errs, pats)
  file = nil
  diff.force_encoding("UTF-8").scrub.each_line do |l|
    if l.start_with?("+++ ") then file = l.sub(/\A\+\+\+ (b\/)?/, "").strip
    elsif l.start_with?("+")
      scan_text(l[1..-1], file.to_s, pats, errs, emails: !file.to_s.start_with?("data/"))
    end
  end
end

def report(errs, ok)
  if errs.empty?
    puts ok
  else
    puts "⛔ 发现可能泄漏个人信息或密钥，已停止："
    puts errs.uniq
    puts "（确认没问题、真的要继续时可以加 --no-verify；但请先想清楚）"
    exit 1
  end
end

def git(*args)
  out, = Open3.capture2("git", *args, chdir: ROOT)
  out
end

# 提交前：这次的提交人 + 准备提交的改动
def privacy
  errs, pats = [], private_patterns
  warn "提示：还没有个人信息清单 #{PRIVATE_FILE}，只检查通用的邮箱和密钥" if pats.empty?
  { "GIT_AUTHOR_IDENT" => "作者", "GIT_COMMITTER_IDENT" => "提交人" }.each do |v, label|
    id = git("var", v)
    check_ident(id.sub(/\s*<.*/m, ""), id[/<([^>]*)>/, 1].to_s, "这次提交的#{label}", pats, errs)
  end
  scan_diff(git("diff", "--cached", "--no-color", "-U0"), errs, pats)
  report(errs, "个人信息检查通过")
end

# 上传前：每个还没上传的提交（作者、提交人、说明、改动）
def privacy_push(local_sha, remote_sha)
  errs, pats = [], private_patterns
  zero = "0" * 40
  return if local_sha == zero
  shas = remote_sha == zero ? git("rev-list", local_sha, "--not", "--remotes").split : git("rev-list", "#{remote_sha}..#{local_sha}").split
  shas.each do |h|
    an, ae, cn, ce, msg = git("show", "-s", "--format=%an%x00%ae%x00%cn%x00%ce%x00%B", h).split("\x00", 5)
    check_ident(an, ae.to_s, "提交 #{h[0, 7]} 作者", pats, errs)
    check_ident(cn, ce.to_s, "提交 #{h[0, 7]} 提交人", pats, errs)
    scan_text(msg.to_s, "提交 #{h[0, 7]} 的说明", pats, errs)
    scan_diff(git("show", "-m", "--no-color", "-U0", "--format=", h), errs, pats)
  end
  report(errs, "上传前个人信息检查通过（#{shas.size} 个提交）")
end

def install_hooks
  dir = File.join(ROOT, ".git", "hooks")
  hooks = {
    "pre-commit" => %(ruby "$(git rev-parse --show-toplevel)/scripts/site_guard.rb" check && ruby "$(git rev-parse --show-toplevel)/scripts/site_guard.rb" privacy),
    "commit-msg" => %(ruby "$(git rev-parse --show-toplevel)/scripts/site_guard.rb" message "$1"),
    "pre-push" => <<~SH.strip,
      z=0000000000000000000000000000000000000000
      while read lref lsha rref rsha; do
        [ "$lsha" = "$z" ] && continue
        ruby "$(git rev-parse --show-toplevel)/scripts/site_guard.rb" privacy-push "$lsha" "$rsha" || exit 1
      done
      ruby "$(git rev-parse --show-toplevel)/scripts/site_guard.rb" check
    SH
  }
  hooks.each do |name, body|
    path = File.join(dir, name)
    File.write(path, "#!/bin/sh\n# Ge_P 防火墙和个人信息守卫（scripts/site_guard.rb install-hooks 装的）\n#{body}\n")
    File.chmod(0o755, path)
  end
  puts "已装好本机 git 钩子：#{hooks.keys.join("、")}"
end

case ARGV[0]
when "fix" then fix
when "check" then check
when "privacy" then privacy
when "privacy-push" then privacy_push(ARGV[1].to_s, ARGV[2].to_s)
when "message"
  errs = []
  scan_text(File.read(ARGV[1], encoding: "UTF-8").gsub(/^#.*\n?/, ""), "提交说明", private_patterns, errs)
  report(errs, "提交说明检查通过")
when "install-hooks" then install_hooks
else
  puts File.read(__FILE__, encoding: "UTF-8")[/\A(#.*\n)+/]
end
