// 买房 / 租房（2026-12-07 加入）：页面显示出来之前先定好看哪一种，免得先闪一下另一种。
// 记在 ge_p_househunt 的 tenure 里；网址后面加 #rent 或 #buy 时以网址为准（例如房价页「租房」的链接）
(function () {
  let m = "buy";
  try { const s = JSON.parse(localStorage.getItem("ge_p_househunt") || "null"); if (s && s.tenure === "rent") m = "rent"; } catch (e) {}
  if (location.hash === "#rent" || location.hash === "#buy") m = location.hash.slice(1);
  document.documentElement.dataset.tenure = m;
})();
