// 买 / 租（2026-12-07 加入）：页面显示出来之前先定好看哪一种，免得先闪一下另一种。
// 记在浏览器里（ge_p_houseprices，只存 { mode }）；网址后面加 #rent 或 #buy 时以网址为准
(function () {
  let m = "buy";
  try { const s = JSON.parse(localStorage.getItem("ge_p_houseprices") || "null"); if (s && s.mode === "rent") m = "rent"; } catch (e) {}
  if (location.hash === "#rent" || location.hash === "#buy") m = location.hash.slice(1);
  else if (/^#area=\d{9}$/.test(location.hash)) m = "buy";
  document.documentElement.dataset.hpMode = m;
})();
