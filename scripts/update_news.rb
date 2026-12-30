# encoding: utf-8
# 全球新闻页（news.html）的数据：热点、政治、财经、央行利率决定
# 放置位置：仓库里的 scripts/update_news.rb
#
# 生成 data/news/news.json（网页只读这一个文件）。只用「明确允许转载」的来源（2026-12-12 逐个查过网站的 robots.txt 和使用条款，见 CONTEXT.md「全球新闻」一节）：
#   · 维基百科英文版「Portal:Current events/<日期>」：每天的世界要闻，每条一两句话，附原始报道的链接（CC BY-SA 4.0）
#   · 维基百科中文版「<年>年<月>月」大事记：每天几条（CC BY-SA 4.0；用简体版本）
#   · 央行官方 RSS：澳储行、美联储、欧洲央行、日本央行、瑞士央行、英格兰银行、加拿大央行、新西兰储备银行，和国际清算银行 BIS 的各国央行官员讲话（写明来源）
#   · 官方国际时政 / 贸易 RSS：联合国新闻（中文、英文）、世界贸易组织 WTO
#   · 本站自己的数据：利率页的各国利率变动（data/rates/summary.json）、股票 / 黄金石油 / 汇率 / 国债的最新数字（生成「市场一览」和大涨大跌提醒）
# 同花顺、新浪、财联社等的快讯版权归它们自己，条款不许复制、转载，所以不读（网页上只放链接）。
#
# 规矩：
#   · 请求很少（每次约 10 个），被拒绝（403、429）就不再试、保留旧数据，绝不绕过；
#   · 只存标题、来源、时间、来源自己给的简短摘要（最多约 220 个字）和原文链接，不存全文；
#   · 维基百科要求程序写明自己是谁：User-Agent 写网站名和网站地址（公开的），不含任何个人信息；
#   · 保留最近 7 天（央行的 45 天）。
#
# 运行：ruby scripts/update_news.rb            平时：英文维基读今天和前 2 天，中文读这个月（月初也读上个月）
#       NEWS_DAYS=7 ruby scripts/update_news.rb 第一次：英文维基补满 7 天
# 由 .github/workflows/update-news.yml 每 3 小时运行一次，update-data.yml 每天也运行一次（记录连续失败天数）。

require "net/http"
require "json"
require "uri"
require "cgi"
require "date"
require "time"
require "digest"

DIR      = "data/news"
FILE     = "#{DIR}/news.json"
WIKI_UA  = "Ge_P-data-updater/1.0 (https://flyquokka.github.io/Ge_P/; news page, a few requests every 3 hours)"
FEED_UA  = "Mozilla/5.0"
KEEP_DAYS    = 7
KEEP_CB_DAYS = 45
NOW      = Time.now.utc
TODAY    = NOW.to_date
FAILED   = []
STATUS   = {}
Dir.mkdir(DIR) unless Dir.exist?(DIR)

# ---------- 下载：网络出错或服务器 5xx 隔 10 / 30 秒再试；403、404、429 等不再试（不绕过） ----------
class Refused < StandardError; end

def download(url, ua)
  uri = URI(url)
  tries = 0
  redirects = 0
  loop do
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 20, read_timeout: 60) do |http|
        http.get(uri.request_uri, "User-Agent" => ua, "Accept" => "*/*")
      end
      if res.is_a?(Net::HTTPRedirection) && res["location"] && redirects < 5
        redirects += 1
        uri = URI.join(uri.to_s, res["location"])
        next
      end
      return res.body.to_s.force_encoding("UTF-8").scrub("") if res.is_a?(Net::HTTPSuccess)
      code = res.code.to_i
      tries += 1
      raise Refused, "HTTP #{code}" if code < 500 || tries >= 3
      warn "  HTTP #{code}，稍后再试：#{url}"
    rescue Refused
      raise
    rescue StandardError => e
      tries += 1
      raise Refused, "#{e.class}" if tries >= 3
      warn "  下载出错 #{e.class}，稍后再试：#{url}"
    end
    sleep(tries == 1 ? 10 : 30)
  end
end

def source(key)
  n = yield
  STATUS[key] = { "ok" => true, "n" => n, "at" => NOW.iso8601 }
  puts "#{key}：#{n} 条"
rescue StandardError => e
  STATUS[key] = { "ok" => false, "err" => e.message.to_s[0, 120], "at" => NOW.iso8601 }
  FAILED << key
  warn "#{key} 失败：#{e.message}（保留旧数据）"
end

def sid(*parts)
  Digest::SHA1.hexdigest(parts.join("|"))[0, 12]
end

def clip(s, max = 220)
  s = s.to_s.gsub(/\s+/, " ").strip
  return s if s.length <= max
  cut = s[0, max]
  cut = cut.sub(/\s+\S*\z/, "") if cut =~ /\s/ && cut !~ /\p{Han}/
  cut.sub(/[\s,;:，；：、]+\z/, "") + "…"
end

def html_text(h)
  s = h.to_s
  # 最多解两轮：处理 RSS/HTML 里双重转义的 &amp;amp; 或编码后的 &lt;tag&gt;
  2.times do
    prev = s
    s = s.gsub(/<(script|style)\b.*?<\/\1>/im, "").gsub(/<br\s*\/?>/i, " ").gsub(/<\/?[a-zA-Z!][^>]*>/, "")
    s = CGI.unescapeHTML(s)
    break if s == prev
  end
  s.gsub(/<\/?[a-zA-Z!][^>]*>/, "").gsub(/&nbsp;/i, " ").gsub("\u00A0", " ").gsub(/\s+/, " ").strip
end

# ---------- 维基百科英文版：Portal:Current events/<年>_<月>_<日> ----------
SEC_KEY = [
  [/armed|conflict|attack/i, "conflict"], [/politic|election/i, "politics"], [/international relation/i, "intl"],
  [/business|econom/i, "business"], [/disaster|accident/i, "disaster"], [/law|crime/i, "law"],
  [/health|environment|medicine/i, "health"], [/science|technology/i, "science"], [/art|culture/i, "arts"], [/sport/i, "sports"]
]
CB_EN = /\b(central bank|interest rates?|rate (?:cut|hike|rise)|monetary policy|Federal Reserve|Bank of England|Bank of Japan|Reserve Bank|European Central Bank|People's Bank of China)\b/i
CB_ZH = /央行|中央银行|利率|加息|降息|货币政策|联储|储备银行/
POL_ZH = /选举|当选|总统|总理|首相|议会|国会|政府|弹劾|外交|部长|政党|执政|内阁|制裁|战争|冲突|停火|军队|军方|袭击|空袭|抗议|公投|领导人|峰会|条约|联合国|访问|会谈|辞职|就任|政变/
FIN_ZH = /经济|股市|股价|股票|市场|银行|利率|通胀|通货膨胀|GDP|贸易|关税|企业|公司|收购|并购|上市|破产|货币|汇率|油价|金价|黄金|石油|财政|预算|债|投资|富豪|市值|亿美元|亿元/

def wiki_plain(w, links)
  s = w.dup
  s.gsub!(/<!--.*?-->/m, "")
  s.gsub!(/<ref[^>]*\/>/m, "")
  s.gsub!(/<ref[^>]*>.*?<\/ref>/m, "")
  # 模板：常见的几种留下文字，其他的去掉（由里往外处理）
  6.times do
    break unless s =~ /\{\{[^{}]*\}\}/
    s.gsub!(/\{\{([^{}]*)\}\}/) do
      parts = $1.split("|").map(&:strip)
      name = parts[0].to_s.downcase
      args = parts[1..-1].reject { |x| x.include?("=") }
      case name
      when "nowrap", "nobr", "small", "noitalic", "nobold" then args[0].to_s
      when "lang", "langx" then args[1].to_s
      when "ill", "interlanguage link" then args[0].to_s
      when "convert", "cvt" then [args[0], args[1]].compact.join(" ")
      when "transl", "transliteration" then args.last.to_s
      when "abbr" then args[0].to_s
      else ""
      end
    end
  end
  # 外部链接 [网址 (来源)] → 记下来源，从正文里拿掉
  s.gsub!(/\[(https?:\/\/[^\s\]]+)(?:\s+([^\]]*))?\]/) do
    url, label = $1, $2.to_s
    label = label.gsub(/'{2,}/, "").gsub(/\A\s*\(|\)\s*\z/, "").strip
    label = (URI(url).host.to_s.sub(/\Awww\./, "") rescue "link") if label.empty?
    links << [label, url]
    ""
  end
  s.gsub!(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/, '\1')
  s.gsub!(/'{2,}/, "")
  html_text(s).gsub(/\s+([,.;:!?])/, '\1').strip
end

def first_wikilink(w)
  t = w[/\[\[([^|\]#]+)/, 1] or return nil
  "https://en.wikipedia.org/wiki/" + URI.encode_www_form_component(t.strip.tr(" ", "_")).gsub("%2F", "/").gsub("%3A", ":")
end

def wiki_en_day(date)
  title = "Portal:Current_events/#{date.year}_#{Date::MONTHNAMES[date.month]}_#{date.day}"
  url = "https://en.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&prop=wikitext&page=" +
        URI.encode_www_form_component(title)
  j = JSON.parse(download(url, WIKI_UA))
  if j["error"]
    return nil if j["error"]["code"] == "missingtitle"   # 这一天的页面还没建好
    raise "维基百科回答出错：#{j["error"]["code"]}"
  end
  text = j.dig("parse", "wikitext").to_s
  items = []
  sec = nil
  stack = []   # [层级, 主题文字, 主题链接]
  text.each_line do |raw|
    line = raw.strip
    if line =~ /\A'''([^']+)'''\s*\z/
      sec = $1.strip
      stack = []
      next
    end
    m = line.match(/\A(\*+)\s*(.*)\z/) or next
    level, body = m[1].size, m[2]
    stack.pop while stack.any? && stack.last[0] >= level
    links = []
    plain = wiki_plain(body, links)
    if links.empty?
      stack << [level, plain, first_wikilink(body)] unless plain.empty?
      next
    end
    next if plain.length < 15
    key = (SEC_KEY.find { |re, _| sec.to_s =~ re } || [nil, "other"])[1]
    cat = ["hot"]
    cat << "politics" if %w[conflict politics intl].include?(key)
    cat << "finance" if key == "business"
    cat << "cb" if plain =~ CB_EN
    topic = stack.map { |x| x[1] }.reject(&:empty?)
    items << {
      "id" => "we-" + sid(date.iso8601, plain[0, 160]),
      "src" => "wiki_en", "lang" => "en", "cat" => cat, "sec" => key,
      "d" => date.iso8601, "title" => clip(plain, 600),
      "url" => links[0][1], "via" => links.first(4),
      "topic" => topic.empty? ? nil : topic.join(" · "),
      "topic_url" => stack.any? ? stack.first[2] : nil
    }.reject { |_, v| v.nil? }
  end
  items
end

# ---------- 维基百科中文版：「<年>年<月>月」大事记（简体） ----------
def wiki_zh_month(year, month)
  title = "#{year}年#{month}月"
  url = "https://zh.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&prop=text&variant=zh-cn" \
        "&disableeditsection=1&disablelimitreport=1&page=" + URI.encode_www_form_component(title)
  j = JSON.parse(download(url, WIKI_UA))
  if j["error"]
    return nil if j["error"]["code"] == "missingtitle"
    raise "维基百科回答出错：#{j["error"]["code"]}"
  end
  html = j.dig("parse", "text").to_s
  # 参考资料：编号 → [网站名, 网址]
  refs = {}
  html.scan(/<li id="cite(?:&#95;|_)note-([^"]+)">(.*?)<\/li>/m) do |rid, body|
    a = body.match(/<a [^>]*class="external[^"]*"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/m) ||
        body.match(/<a [^>]*href="((?:https?:|\/\/)[^"]+)"[^>]*class="external[^"]*"[^>]*>(.*?)<\/a>/m) or next
    # 网站名：英文引用写在 <i> 里；中文引用写在链接后面「. 韩联社. 2026-12-10」
    site = body[/<i>(.*?)<\/i>/m, 1]
    if site.nil?
      after = body[/class="external[^"]*"[^>]*>.*?<\/a>\.?\s*([^<]{1,40}?)[.。]\s+(?=\d|<|&#91;|\[)/m, 1].to_s.strip
      site = after unless after.empty? || after =~ /\A\d/
    end
    href = CGI.unescapeHTML(a[1]).strip
    href = "https:" + href if href.start_with?("//")
    next unless href =~ /\Ahttps?:\/\//i
    name = html_text(site || a[2])
    name = (URI(href).host.to_s.sub(/\Awww\./, "") rescue name) if name.empty? || name.length > 40 || name =~ /\A[a-z]{1,3}\z/i
    key_raw = CGI.unescapeHTML(rid)
    key_dec = (URI.decode_www_form_component(key_raw) rescue key_raw)
    refs[key_raw] = [name, href]
    refs[key_dec] = [name, href]
  end
  items = []
  heads = []
  html.scan(/<h2 id="(\d{1,2})月(\d{1,2})日"/) { heads << [$~.begin(0), $1.to_i, $2.to_i] }
  heads.each_with_index do |(pos, mon, day), i|
    stop = heads[i + 1] ? heads[i + 1][0] : (html.index(/<h2 id="参考/, pos) || html.size)
    part = html[pos...stop]
    date = Date.new(year, mon, day) rescue next
    # 一条一个 <li>；里面套的 <ul> 当作这一条的下一层（前面那条当主题）
    depth = 0
    topic = nil
    part.split(/(?=<li[ >])|(?=<\/?ul[ >])/).each do |chunk|
      if chunk.start_with?("<ul")
        depth += 1
      elsif chunk.start_with?("</ul")
        depth -= 1
        topic = nil if depth <= 1
      end
      next unless chunk =~ /\A<li[ >]/
      body = chunk.sub(/<\/li>.*\z/m, "")
      ids = body.scan(/href="#cite_note-([^"]+)"/).flatten.map do |x|
        u = CGI.unescapeHTML(x)
        (URI.decode_www_form_component(u) rescue u)
      end
      text = html_text(body.gsub(/<sup[^>]*class="reference".*?<\/sup>/m, "").gsub(/<sup[^>]*>.*?<\/sup>/m, ""))
      next if text.length < 6
      via = ids.map { |x| refs[x] }.compact.uniq
      if via.empty?
        topic = text if text.length < 40
        next
      end
      cat = ["hot"]
      cat << "politics" if text =~ POL_ZH
      cat << "finance" if text =~ FIN_ZH
      cat << "cb" if text =~ CB_ZH
      items << {
        "id" => "wz-" + sid(date.iso8601, text[0, 80]),
        "src" => "wiki_zh", "lang" => "zh", "cat" => cat,
        "d" => date.iso8601, "title" => clip(text, 400), "url" => via[0][1], "via" => via.first(4),
        "topic" => depth >= 2 ? topic : nil
      }.reject { |_, v| v.nil? }
    end
  end
  items
end

# ---------- 央行 RSS ----------
FEEDS = [
  # 键、银行（和利率页一样的地区代码）、网址、怎么认出「利率决定」、只要哪些（nil = 全要）
  ["rba", "AU", "https://www.rba.gov.au/rss/rss-cb-media-releases.xml", /Monetary Policy Decision/i, nil],
  ["fed", "US", "https://www.federalreserve.gov/feeds/press_monetary.xml", /FOMC statement/i, nil],
  ["ecb", "EA", "https://www.ecb.europa.eu/rss/press.html", /Monetary policy decisions/i, nil],
  ["boj", "JP", "https://www.boj.or.jp/en/rss/whatsnew.xml", /\A(?!\(Reference\)).*(?:Statement on Monetary Policy|Change in the Guideline for Money Market Operations)/i,
   ->(title, link) { link =~ %r{/(mopo|about/press|announcements/release_\d{4}/rel)} || title =~ /monetary policy|policy board|governor|tankan|outlook for economic/i }],
  ["snb", "CH", "https://www.snb.ch/public/en/rss/pressrel", /monetary policy assessment/i, nil],
  ["boe", "GB", "https://www.bankofengland.co.uk/rss/news", /Bank Rate|Monetary Policy Summary/i, nil],
  ["boc", "CA", "https://www.bankofcanada.ca/content_type/press-releases/feed/", /target for the overnight rate|(?:raises|lowers|cuts|holds|maintains|increases|reduces|keeps).*policy (?:interest )?rate/i, nil],
  ["rbnz", "NZ", "https://www.rbnz.govt.nz/feeds/news", /Official Cash Rate|\bOCR\b/i, nil],
  ["bis", nil, "https://www.bis.org/doclist/cbspeeches.rss", nil, nil]
]

def xml_field(item, *tags)
  tags.each do |t|
    v = item[/<#{t}(?:\s[^>]*)?>(.*?)<\/#{t}>/m, 1]
    next if v.nil?
    v = v.sub(/\A\s*<!\[CDATA\[/m, "").sub(/\]\]>\s*\z/m, "")
    return v.strip unless v.strip.empty?
  end
  nil
end

def feed_items(key, bank, url, dec_re, keep)
  xml = download(url, FEED_UA)
  raw = xml.scan(/<item\b.*?<\/item>/m) + xml.scan(/<entry\b.*?<\/entry>/m)
  raise "没有读到任何条目（格式可能变了）" if raw.empty? && xml !~ /<(rss|rdf:RDF|feed)\b/
  raw.map do |it|
    title = html_text(xml_field(it, "title")).sub(/\A\d{4}-\d{2}-\d{2}\s*-\s*/, "")   # 瑞士央行的标题前面带日期
    link  = xml_field(it, "link") || it[/<link[^>]*href="([^"]+)"/, 1] || it[/rdf:about="([^"]+)"/, 1]
    link  = CGI.unescapeHTML(link.to_s.strip).sub(%r{\A(https?://[^/]+)//+}, '\1/')   # 欧洲央行的网址有双斜线
    # 这几家央行的网站都支持 https；日本央行的 RSS 2026-12-13 起从 http 改成 https，不统一的话同一条会因为网址变了出现两次
    link  = link.sub(%r{\Ahttp://}i, "https://")
    next nil if title.empty? || link.empty?
    next nil if keep && !keep.call(title, link)
    # BIS 的讲话标题不带讲话人（同一个听证会不同人讲，标题一模一样），讲话人在 dc:creator 里，照欧洲央行的写法放在前面
    if key == "bis"
      who = html_text(xml_field(it, "dc:creator").to_s)
      title = "#{who}: #{title}" unless who.empty? || who.length > 80 || title.include?(who)
    end
    ds = xml_field(it, "pubDate", "dc:date", "published", "updated").to_s.strip
    # 纯日期（YYYY-MM-DD）或 BIS/ECB 零点占位时间不强行当作精确 UTC 时刻，避免非 UTC 主机跨日偏移或页面显示假的 08:00
    if ds =~ /\A(\d{4}-\d{2}-\d{2})\z/ || (%w[bis ecb].include?(key) && ds =~ /\A(\d{4}-\d{2}-\d{2})T00:00:00(?:\.0+)?(?:Z|[+-]00:00)?\z/)
      t = nil
      d = $1
    else
      t = (Time.parse(ds).utc rescue nil) unless ds.empty?
      d = t ? t.to_date.iso8601 : TODAY.iso8601
    end
    # 新西兰储备银行的 RSS 有约 200 条：太旧的（超过央行保留天数 + 2）直接跳过
    next nil if (TODAY - Date.parse(d)).to_i > KEEP_CB_DAYS + 2
    desc = html_text(xml_field(it, "description", "summary") || "")
    desc = "" if desc == title
    dec =dec_re && title =~ dec_re ? true : nil
    cat = ["cb"]
    cat << "finance" if dec
    {
      "id" => key + "-" + sid(link), "src" => key, "lang" => "en", "cat" => cat,
      "bank" => bank, "dec" => dec, "kind" => key == "bis" ? "speech" : nil,
      "t" => t && t.iso8601, "d" => d,
      "title" => clip(title, 300), "sum" => desc.empty? ? nil : clip(desc), "url" => link
    }.reject { |_, v| v.nil? }
  end.compact
end

# ---------- 官方的国际时政 / 贸易 RSS：联合国新闻（中、英）、世界贸易组织 ----------
GEO_FEEDS = [
  # 键、语言、网址、基本类别
  ["un_zh", "zh", "https://news.un.org/feed/subscribe/zh/news/all/rss.xml", ["politics"]],
  ["un_en", "en", "https://news.un.org/feed/subscribe/en/news/all/rss.xml", ["politics"]],
  ["wto",   "en", "https://www.wto.org/library/rss/latest_news_e.xml", ["politics", "finance"]]
]
GEO_KEYS = GEO_FEEDS.map(&:first)
FIN_EN_GEO = /\b(econom|trade|tariff|inflation|debt|IMF|World Bank|market|energy|oil|food price|sanction)/i

def geo_feed_items(key, lang, url, base_cats)
  xml = download(url, FEED_UA)
  raw = xml.scan(/<item\b.*?<\/item>/m) + xml.scan(/<entry\b.*?<\/entry>/m)
  raise "没有读到任何条目（格式可能变了）" if raw.empty? && xml !~ /<(rss|rdf:RDF|feed)\b/
  out = []
  raw.each do |it|
    break if out.size >= 30
    title = html_text(xml_field(it, "title"))
    link  = xml_field(it, "link") || it[/<link[^>]*href="([^"]+)"/, 1]
    link  = CGI.unescapeHTML(link.to_s.strip).sub(%r{\Ahttp://}i, "https://")
    next if title.empty? || link !~ %r{\Ahttps://}i
    ds = xml_field(it, "pubDate", "dc:date", "published", "updated").to_s.strip
    if ds =~ /\A(\d{4}-\d{2}-\d{2})\z/ || (key == "wto" && ds =~ /\A(\d{4}-\d{2}-\d{2})T00:00:00(?:\.0+)?(?:Z|[+-]00:00)?\z/)   # 只有日期或 WTO 零点占位：不当作精确时刻
      t = nil
      d = $1
    else
      t = (Time.parse(ds).utc rescue nil) unless ds.empty?
      d = t ? t.to_date.iso8601 : TODAY.iso8601
    end
    next if (TODAY - Date.parse(d)).to_i > KEEP_DAYS + 2
    desc = html_text(xml_field(it, "description", "summary") || "")
    desc = "" if desc == title
    text = "#{title} #{desc}"
    cat = base_cats.dup
    if key == "un_zh"
      cat << "finance" if text =~ FIN_ZH
      cat << "cb" if text =~ CB_ZH
    elsif key == "un_en"
      cat << "finance" if text =~ FIN_EN_GEO
      cat << "cb" if text =~ CB_EN
    end
    out << {
      "id" => key + "-" + sid(link), "src" => key, "lang" => lang, "cat" => cat.uniq,
      "t" => t && t.iso8601, "d" => d,
      "title" => clip(title, 300), "sum" => desc.empty? ? nil : clip(desc), "url" => link
    }.reject { |_, v| v.nil? }
  end
  out
end

# ---------- 本站自己的数据：利率变动、市场一览 ----------
BANK = {
  "AU" => ["澳洲储备银行", "Reserve Bank of Australia", "现金利率", "cash rate"],
  "US" => ["美联储", "Federal Reserve", "联邦基金利率目标区间", "federal funds target range"],
  "EA" => ["欧洲央行", "European Central Bank", "存款利率", "deposit facility rate"],
  "GB" => ["英格兰银行", "Bank of England", "银行利率", "Bank Rate"],
  "JP" => ["日本央行", "Bank of Japan", "政策利率", "policy rate"],
  "CN" => ["中国人民银行", "People's Bank of China", "1 年期 LPR", "1-year loan prime rate"],
  "CA" => ["加拿大央行", "Bank of Canada", "隔夜利率目标", "overnight rate target"],
  "NZ" => ["新西兰储备银行", "Reserve Bank of New Zealand", "官方现金利率", "official cash rate"],
  "CH" => ["瑞士央行", "Swiss National Bank", "政策利率", "policy rate"],
  "KR" => ["韩国央行", "Bank of Korea", "基准利率", "base rate"],
  "HK" => ["香港金管局", "Hong Kong Monetary Authority", "基本利率", "base rate"]
}

def pct(x)
  format("%.2f", x)
end

def rate_txt(area, r)
  area == "US" ? "#{pct(r - 0.125)}–#{pct(r + 0.125)}%" : "#{pct(r)}%"
end

def rate_items
  j = JSON.parse(File.read("data/rates/summary.json"))
  out = []
  BANK.each do |area, (zh, en, rz, re)|
    a = j["areas"][area] or next
    rec = a["recent"] || []
    rec.each_with_index do |(d, r), i|
      next if i.zero?
      date = Date.parse(d) rescue next
      next if (TODAY - date).to_i > KEEP_CB_DAYS
      prev = rec[i - 1][1]
      next unless r.is_a?(Numeric) && prev.is_a?(Numeric)
      diff = (r - prev).round(4)
      next if diff.abs < 0.005
      up = diff > 0
      bp = (diff.abs * 100).round
      out << {
        "id" => "rate-" + sid(area, d, r), "src" => "site", "kind" => "rate", "lang" => "both",
        "cat" => ["cb", "finance"], "bank" => area, "dec" => true, "d" => d,
        "title" => "#{zh}#{up ? "加息" : "降息"} #{bp} 个基点：#{rz} #{rate_txt(area, prev)} → #{rate_txt(area, r)}",
        "title_en" => "#{en} #{up ? "raises" : "cuts"} the #{re} by #{bp} basis points: #{rate_txt(area, prev)} → #{rate_txt(area, r)}",
        "sum" => "日期是新利率生效的那天（公布一般早一两天）。数据：国际清算银行 BIS 等，见利率页。",
        "sum_en" => "The date is when the new rate took effect (usually a day or two after the announcement). Data: BIS and others, see the interest rates page.",
        "url" => "rates.html"
      }
    end
  end
  out
end

def csv_rows(path)
  lines = File.readlines(path).map(&:strip).reject(&:empty?)
  head = lines.shift.split(",")
  lines.map { |l| head.zip(l.split(",", -1)).to_h }
end

# 某一列最近两个有数的日子
def last_two(rows, col)
  v = rows.select { |r| r[col].to_s != "" }.last(2)
  v.size == 2 ? [v[0]["date"], v[0][col].to_f, v[1]["date"], v[1][col].to_f] : nil
end

def signed(x, digits = 1)
  (x >= 0 ? "+" : "−") + format("%.#{digits}f", x.abs)
end

def fmt_num(x)
  x >= 1000 ? x.round.to_s.reverse.scan(/\d{1,3}/).join(",").reverse : format("%.2f", x)
end

MARKET = [["^GSPC", "标普 500", "S&P 500"], ["^IXIC", "纳斯达克", "Nasdaq"], ["^STOXX50E", "欧洲斯托克 50", "Euro Stoxx 50"],
          ["000001.SS", "上证指数", "Shanghai Composite"], ["^HSI", "恒生指数", "Hang Seng"], ["^N225", "日经 225", "Nikkei 225"],
          ["^KS11", "KOSPI", "KOSPI"]]
BIG_MOVE = 2.0   # 指数一天涨跌超过 2% 单独提一条

def market_items
  out = []
  sm = JSON.parse(File.read("data/stocks/summary.json"))["symbols"]
  us = sm["^GSPC"] or raise "没有标普 500"
  day = us["last"]
  zh = []; en = []
  MARKET.each do |sym, nzh, nen|
    s = sm[sym] or next
    next unless s["c"] && s["p"] && s["p"] > 0
    ch = (s["c"] / s["p"] - 1) * 100
    md = Date.parse(s["last"]) rescue next
    next if (Date.parse(day) - md).to_i > 4   # 太久没更新的不放
    zh << "#{nzh} #{fmt_num(s["c"])}（#{signed(ch)}%）"
    en << "#{nen} #{fmt_num(s["c"])} (#{signed(ch)}%)"
    closes = (s["closes"] || []).last(252)
    hi = closes.size > 200 && s["c"] >= closes[0..-2].max
    lo = closes.size > 200 && s["c"] <= closes[0..-2].min
    next unless ch.abs >= BIG_MOVE || hi || lo
    what_zh = []; what_en = []
    if ch.abs >= BIG_MOVE then what_zh << "#{ch > 0 ? "大涨" : "大跌"} #{format("%.1f", ch.abs)}%"; what_en << "#{ch > 0 ? "jumps" : "falls"} #{format("%.1f", ch.abs)}%" end
    if hi then what_zh << "创一年新高"; what_en << "hits a 52-week high" end
    if lo then what_zh << "创一年新低"; what_en << "hits a 52-week low" end
    out << {
      "id" => "mkt-" + sid(sym, s["last"]), "src" => "site", "kind" => "market", "lang" => "both", "cat" => ["finance"],
      "d" => s["last"], "title" => "#{nzh}#{what_zh.join("，")}，收 #{fmt_num(s["c"])}",
      "title_en" => "#{nen} #{what_en.join(" and ")}, closing at #{fmt_num(s["c"])}",
      "url" => "stocks.html?s=#{URI.encode_www_form_component(sym)}"
    }
  end
  # 黄金、布伦特原油、澳元、人民币、美国 10 年期：放进「市场一览」；动得特别大时另外提一条
  extra_zh = []; extra_en = []
  moves = []   # [键, 日期, 中文, 英文, 链到哪一页]
  up = ->(x) { x > 0 }
  g = last_two(csv_rows("data/commodities/gold_daily.csv"), "gold_usd_oz")
  if g
    ch = (g[3] / g[1] - 1) * 100
    extra_zh << "黄金 $#{fmt_num(g[3])}（#{signed(ch)}%）"; extra_en << "gold $#{fmt_num(g[3])} (#{signed(ch)}%)"
    if ch.abs >= 2.5
      moves << ["gold", g[2], "金价#{up.(ch) ? "大涨" : "大跌"} #{format("%.1f", ch.abs)}%，每盎司 $#{fmt_num(g[3])}",
                "Gold #{up.(ch) ? "jumps" : "falls"} #{format("%.1f", ch.abs)}% to $#{fmt_num(g[3])} an ounce", "commodities.html"]
    end
  end
  b = last_two(csv_rows("data/commodities/oil_daily.csv"), "brent_usd_bbl")
  if b
    ch = (b[3] / b[1] - 1) * 100
    extra_zh << "布伦特原油 $#{format("%.2f", b[3])}（#{signed(ch)}%）"; extra_en << "Brent $#{format("%.2f", b[3])} (#{signed(ch)}%)"
    if ch.abs >= 4
      moves << ["brent", b[2], "布伦特原油#{up.(ch) ? "大涨" : "大跌"} #{format("%.1f", ch.abs)}%，每桶 $#{format("%.2f", b[3])}",
                "Brent crude #{up.(ch) ? "jumps" : "falls"} #{format("%.1f", ch.abs)}% to $#{format("%.2f", b[3])} a barrel", "commodities.html"]
    end
  end
  fxr = csv_rows("data/commodities/fx_daily.csv")
  a = last_two(fxr, "AUD")
  if a
    v0, v1 = 1 / a[1], 1 / a[3]
    ch = (v1 / v0 - 1) * 100
    extra_zh << "澳元 #{format("%.4f", v1)} 美元（#{signed(ch, 2)}%）"; extra_en << "AUD/USD #{format("%.4f", v1)} (#{signed(ch, 2)}%)"
    if ch.abs >= 1
      moves << ["aud", a[2], "澳元兑美元#{up.(ch) ? "大涨" : "大跌"} #{format("%.1f", ch.abs)}%，到 #{format("%.4f", v1)}",
                "The Australian dollar #{up.(ch) ? "jumps" : "falls"} #{format("%.1f", ch.abs)}% to US$#{format("%.4f", v1)}", "fx.html"]
    end
  end
  c = last_two(fxr, "CNY")
  if c
    ch = (c[3] / c[1] - 1) * 100
    extra_zh << "美元 / 人民币 #{format("%.4f", c[3])}"; extra_en << "USD/CNY #{format("%.4f", c[3])}"
    if ch.abs >= 0.5
      moves << ["cny", c[2], "人民币兑美元一天#{up.(ch) ? "贬值" : "升值"} #{format("%.1f", ch.abs)}%，美元 / 人民币 #{format("%.4f", c[3])}",
                "The yuan #{up.(ch) ? "weakens" : "strengthens"} #{format("%.1f", ch.abs)}% against the US dollar in a day (USD/CNY #{format("%.4f", c[3])})", "fx.html"]
    end
  end
  y = last_two(csv_rows("data/bonds/recent.csv"), "US10")
  if y
    bp = (y[3] - y[1]) * 100
    extra_zh << "美国 10 年期国债 #{format("%.2f", y[3])}%（#{signed(bp, 0)} 基点）"
    extra_en << "US 10-year yield #{format("%.2f", y[3])}% (#{signed(bp, 0)} bp)"
    if bp.abs >= 15
      moves << ["us10", y[2], "美国 10 年期国债收益率一天#{up.(bp) ? "升" : "降"} #{bp.abs.round} 个基点，到 #{format("%.2f", y[3])}%",
                "The US 10-year Treasury yield #{up.(bp) ? "rises" : "falls"} #{bp.abs.round} basis points in a day to #{format("%.2f", y[3])}%", "bonds.html"]
    end
  end
  moves.each do |key, d, zh_t, en_t, page|
    out << { "id" => "mkt-" + sid(key, d), "src" => "site", "kind" => "market", "lang" => "both", "cat" => ["finance"],
             "d" => d, "title" => zh_t, "title_en" => en_t, "url" => page }
  end
  out << {
    "id" => "mkt-day-" + sid(day), "src" => "site", "kind" => "market", "lang" => "both", "cat" => ["finance"], "d" => day,
    "title" => "市场一览（#{Date.parse(day).month} 月 #{Date.parse(day).day} 日收盘）：" + (zh + extra_zh).join("；"),
    "title_en" => "Markets at the close (#{Date.parse(day).strftime("%-d %b")}): " + (en + extra_en).join("; "),
    "sum" => "各市场按自己最近一个交易日；黄金、原油、汇率、国债也是各自最新的一天。数据和图见股票、黄金石油、汇率、国债页。",
    "sum_en" => "Each market as of its latest trading day; gold, oil, currencies and bonds also show their own latest day. Charts on the stocks, gold & oil, currencies and bonds pages.",
    "url" => "stocks.html"
  }
  out
end

# ---------- 合并、去重、保留最近几天 ----------
old = (JSON.parse(File.read(FILE)) rescue {})
old_items = old["items"] || []
old_status = old["sources"] || {}
fresh = {}        # 来源 → 新读到的条目
replace_days = {} # 来源 → 这些日子的旧条目整天换掉（维基百科有人改了措辞时，不会留下旧的一条）

en_days = (ENV["NEWS_DAYS"] || "3").to_i.clamp(1, KEEP_DAYS)
source("wiki_en") do
  list = []
  days = []
  en_days.times do |i|
    d = TODAY - i
    r = wiki_en_day(d)
    sleep 1
    next if r.nil?
    days << d.iso8601
    list.concat(r)
  end
  raise "一天都没读到" if days.empty?
  fresh["wiki_en"] = list
  replace_days["wiki_en"] = days
  list.size
end

source("wiki_zh") do
  months = [[TODAY.year, TODAY.month]]
  pm = TODAY << 1
  months << [pm.year, pm.month] if TODAY.day <= KEEP_DAYS
  list = []
  months.each do |y, m|
    r = wiki_zh_month(y, m)
    sleep 1
    list.concat(r) if r
  end
  list.select! { |x| (TODAY - Date.parse(x["d"])).to_i <= KEEP_DAYS }
  fresh["wiki_zh"] = list
  replace_days["wiki_zh"] = list.map { |x| x["d"] }.uniq
  list.size
end

FEEDS.each do |key, bank, url, dec_re, keep|
  source(key) do
    list = feed_items(key, bank, url, dec_re, keep)
    fresh[key] = list
    list.size
  end
end

GEO_FEEDS.each do |key, lang, url, base_cats|
  source(key) do
    list = geo_feed_items(key, lang, url, base_cats)
    fresh[key] = list
    list.size
  end
end

source("site") do
  list = []
  begin
    list.concat(rate_items)
  rescue StandardError => e
    warn "  利率变动没生成：#{e.message}（保留旧的利率变动条目）"
    list.concat(old_items.select { |x| x["src"] == "site" && x["kind"] == "rate" })
    FAILED << "site_rates"
  end
  list.concat(market_items)
  fresh["site"] = list
  list.size
end

# 比较网址时不管 http / https、结尾的斜线（日本央行 2026-12-13 把 RSS 里的网址从 http 改成 https，旧条目要认得出是同一条）
def url_key(u)
  u.to_s.sub(%r{\Ahttps?://}i, "").sub(%r{/\z}, "")
end
feed_src = FEEDS.map { |fd| fd[0] } + GEO_KEYS

old_by_id  = {}
old_by_url = {}
old_items.each do |x|
  x["url"] = x["url"].sub(%r{\Ahttp://}i, "https://") if x["url"] && feed_src.include?(x["src"])
  old_by_id[x["id"]] = x
  old_by_url[[x["src"], url_key(x["url"])]] ||= x if x["url"]
end

kept = old_items.reject do |x|
  next true if fresh[x["src"]] && fresh[x["src"]].any? { |n| n["id"] == x["id"] || (feed_src.include?(x["src"]) && url_key(n["url"]) == url_key(x["url"])) }
  rd = replace_days[x["src"]]
  rd && rd.include?(x["d"])
end

now_s = NOW.iso8601
items = fresh.values.flatten.map do |n|
  o = old_by_id[n["id"]] || (n["src"].start_with?("wiki") || feed_src.include?(n["src"]) ? old_by_url[[n["src"], url_key(n["url"])]] : nil)
  n["seen"] = o ? (o["seen"] || now_s) : now_s
  n
end + kept

# 同一来源只留一条：维基百科按「同一天、同一句」，央行 RSS 按网址（不管 http / https），其他按 id；新读到的排在前面，所以留的是新的
seen_key = {}
items = items.select do |x|
  k = if x["src"].start_with?("wiki") then [x["src"], x["d"], x["title"]]
      elsif feed_src.include?(x["src"]) && x["url"] then [x["src"], url_key(x["url"])]
      else [x["src"], x["id"]]
      end
  next false if seen_key[k]
  seen_key[k] = true
end

items.select! do |x|
  age = (TODAY - Date.parse(x["d"])).to_i rescue 999
  limit = x["cat"].include?("cb") && !x["src"].start_with?("wiki") && x["kind"] != "speech" && !GEO_KEYS.include?(x["src"]) ? KEEP_CB_DAYS : KEEP_DAYS
  age <= limit && age >= -2
end

# 排序用的时间：有准确时间的用它；维基百科只有日期——当天第一次看到的用看到的时间，补以前的日子放在那天中午
items.each do |x|
  x["k"] = if x["t"] then x["t"]
           elsif x["seen"][0, 10] == x["d"] then x["seen"]
           else "#{x["d"]}T12:00:00Z"
           end
end
items.sort_by! { |x| [x["k"], x["id"]] }.reverse!

status = {}
(old_status.keys | STATUS.keys).each do |k|
  s = (old_status[k] || {}).merge(STATUS[k] || {})
  s["last_ok"] = now_s if STATUS[k] && STATUS[k]["ok"]
  s.delete("err") if STATUS[k] && STATUS[k]["ok"]
  status[k] = s
end

if items.empty?
  warn "一条新闻都没有，不写文件"
  exit 1
end

out = { "updated" => now_s, "keep_days" => KEEP_DAYS, "keep_cb_days" => KEEP_CB_DAYS, "sources" => status, "items" => items }
File.write(FILE, JSON.pretty_generate(out) + "\n")
counts = Hash.new(0)
items.each { |x| x["cat"].each { |c| counts[c] += 1 } }
puts "写入 #{FILE}：#{items.size} 条（#{counts.map { |k, v| "#{k} #{v}" }.join("，")}）"

if FAILED.any?
  warn "这些来源这次没读到（保留旧数据）：#{FAILED.join("、")}"
  exit 1
end
