# 测试：GitHub 的服务器能不能连上新浪财经、腾讯财经的日 K 接口（东方财富会把 GitHub 的请求全部断开）。
# 放置位置：scripts/test_sources.rb。只由 .github/workflows/source-test.yml 手动运行；每个接口只请求一次、间隔 3 秒，
# 只打印结果，不写任何文件。用户 2026-12-04 同意测试新浪和腾讯。测完决定换哪个以后，这个脚本和那个测试任务可以删掉。

require "net/http"
require "json"
require "uri"

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

TESTS = [
  ["新浪 美股日 K（苹果，完整历史）", "https://stock.finance.sina.com.cn/usstock/api/jsonp_v2.php/var%20_AAPL=/US_MinKService.getDailyK?symbol=AAPL"],
  ["新浪 美股拆股因子（苹果）",       "https://finance.sina.com.cn/us_stock/company/reinstatement/AAPL_qfq.js"],
  ["新浪 A 股日 K（茅台，最近 30 天）", "https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=sh600519&scale=240&ma=no&datalen=30"],
  ["新浪 全球指数（日经 225）",       "https://gi.finance.sina.com.cn/hq/daily?symbol=NKY&num=30"],
  ["腾讯 港股日 K（腾讯控股）",       "https://web.ifzq.gtimg.cn/appstock/app/hkfqkline/get?param=hk00700,day,2026-10-01,2026-12-31,60,qfq"],
  ["腾讯 港股指数（恒生指数）",       "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=hkHSI,day,2026-10-01,2026-12-31,60,qfq"]
].freeze

ok = 0
TESTS.each_with_index do |(name, url), i|
  sleep 3 if i > 0
  t0 = Time.now
  begin
    uri = URI(url)
    res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 20, read_timeout: 60) do |http|
      http.get(uri.request_uri, "User-Agent" => UA)
    end
    body = res.body.to_s.force_encoding("UTF-8")
    dates = body.scan(/\d{4}-\d{2}-\d{2}/)
    good = res.code == "200" && dates.size >= 5
    ok += 1 if good
    puts "#{good ? '能用' : '不行'}  #{name}：HTTP #{res.code}，#{body.bytesize} 字节，#{dates.size} 个日期" \
         "#{dates.empty? ? '' : "（#{dates.min} 到 #{dates.max}）"}，#{(Time.now - t0).round(1)} 秒"
    puts "      开头：#{body[0, 120].gsub(/\s+/, ' ')}" unless good
  rescue StandardError => e
    puts "不行  #{name}：#{e.class} #{e.message[0, 100]}（#{(Time.now - t0).round(1)} 秒）"
  end
end
puts "共 #{TESTS.size} 个接口，能用 #{ok} 个"
