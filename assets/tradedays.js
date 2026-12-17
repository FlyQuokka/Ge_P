// 收盘价的日期（2026-12-16 加入）。放置位置：仓库里的 assets/tradedays.js
// data/stocks/summary.json 里每只的 closes 只有收盘价、没有日期。
// 日期 = d0 到 last 之间的工作日（周一到周五），去掉 hol 里列的「没有收盘价的工作日」（节假日、停牌；scripts/update_stocks.rb 写）。
// 还原出来的天数必须正好等于收盘价的个数、头尾也对得上才算准（exact: true）；
// 对不上（旧数据没有 hol、或者数据里有周末的行）就从最后一天往回按工作日排，标成 exact: false（节假日附近会差几天）。
// 首页「归一化走势」和走势对比页的「相关性矩阵」共用。只做计算，不下载任何东西。
(function () {
  "use strict";
  // 过渡用：summary.json 还没有 hol 的时候（改过的 update_stocks.rb 第一次运行以前），这 4 个指数用下面的休市日。
  // 2026-12-15 以前的每一天都对过日 K 线文件（data/stocks/daily/）：这些日子都没有收盘价，且 d0 到 last 正好 300 行；
  // 之后的只列了确定休市的元旦和圣诞。summary.json 有了 hol 以后这张表就用不到了，可以删掉。
  const US = ["2025-11-27", "2025-12-25", "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19",
    "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25", "2027-01-01"];
  const BRIDGE = {
    "^GSPC": US, "^IXIC": US,
    "000001.SS": ["2025-10-01", "2025-10-02", "2025-10-03", "2025-10-06", "2025-10-07", "2025-10-08", "2026-01-01", "2026-01-02",
      "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-02-23", "2026-04-06", "2026-05-01", "2026-05-04",
      "2026-05-05", "2026-06-19", "2026-09-25", "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07", "2027-01-01"],
    "^HSI": ["2025-10-01", "2025-10-07", "2025-10-29", "2025-12-25", "2025-12-26", "2026-01-01", "2026-02-17", "2026-02-18", "2026-02-19",
      "2026-04-03", "2026-04-06", "2026-04-07", "2026-05-01", "2026-05-25", "2026-06-19", "2026-07-01", "2026-10-01", "2026-10-19",
      "2026-12-25", "2027-01-01"]
  };
  const DAY = 864e5, ISO = /^\d{4}-\d{2}-\d{2}$/;
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const utc = d => Date.parse(d + "T00:00:00Z");
  const weekday = t => { const w = new Date(t).getUTCDay(); return w !== 0 && w !== 6; };

  // s = summary.json 里的一只；y = 代码（找过渡表用）→ { dates: ["2025-10-06", …]（和 closes 一一对应）, exact }，数据不全时 null
  function closeDates(s, y) {
    const n = s && Array.isArray(s.closes) ? s.closes.length : 0;
    if (!n || !ISO.test(s.d0 || "") || !ISO.test(s.last || "") || s.last < s.d0) return null;
    const hol = new Set(Array.isArray(s.hol) ? s.hol : (BRIDGE[y] || []));
    const t0 = utc(s.d0), t1 = utc(s.last), out = [];
    for (let t = t0; t <= t1 && out.length <= n; t += DAY) {
      if (!weekday(t)) continue;
      const d = iso(t);
      if (!hol.has(d)) out.push(d);
    }
    if (out.length === n && out[0] === s.d0 && out[n - 1] === s.last) return { dates: out, exact: true };
    const back = [];
    for (let t = t1; back.length < n; t -= DAY) if (weekday(t)) back.push(iso(t));
    return { dates: back.reverse(), exact: false };
  }

  window.GEPDays = { closeDates };
})();
