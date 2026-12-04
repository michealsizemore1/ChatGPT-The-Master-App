// Runs only inside the Android app: routes "download" links (backups, CSV exports)
// to the phone's Downloads folder, since an app has no browser download manager.
(function () {
  if (!window.AndroidApp) return;
  var blobs = {};
  var realCreate = URL.createObjectURL.bind(URL);
  var realRevoke = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = function (obj) {
    var url = realCreate(obj);
    try { if (obj instanceof Blob) blobs[url] = obj; } catch (e) {}
    return url;
  };
  URL.revokeObjectURL = function (url) {
    setTimeout(function () { delete blobs[url]; realRevoke(url); }, 60000);
  };
  function save(blob, name) {
    var reader = new FileReader();
    reader.onload = function () {
      var s = String(reader.result);
      var data = s.slice(s.indexOf(",") + 1);
      // Set by the "Save to Google Drive" button: send this one file to the share sheet.
      if (window.__mcShareNextDownload && window.AndroidApp.shareFile) {
        window.__mcShareNextDownload = false;
        window.AndroidApp.shareFile(name, blob.type || "", data);
      } else {
        window.AndroidApp.saveFile(name, blob.type || "", data);
      }
    };
    reader.readAsDataURL(blob);
  }
  function handle(a) {
    var name = a.getAttribute("download");
    if (name === null) return false;
    var href = a.href || "";
    name = name || "download";
    if (blobs[href]) { save(blobs[href], name); return true; }
    if (href.indexOf("data:") === 0 || href.indexOf("blob:") === 0) {
      fetch(href).then(function (r) { return r.blob(); }).then(function (b) { save(b, name); });
      return true;
    }
    return false;
  }
  var realClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (handle(this)) return;
    return realClick.apply(this, arguments);
  };
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[download]") : null;
    if (a && handle(a)) e.preventDefault();
  }, true);
})();

// Inside the app the receipt reader is bundled (see bundle-offline.sh), so point it at the
// local copies instead of the internet. Only applies when those files were bundled.
(function () {
  if (!window.AndroidApp) return;
  function patch() {
    var T = window.Tesseract;
    if (!T || T.__mcLocal || !document.querySelector('script[src="vendor/tesseract/tesseract.min.js"]')) return;
    var base = location.href.replace(/[^\/]*$/, "") + "vendor/tesseract/";
    var local = { workerPath: base + "worker.min.js", corePath: base + "core", langPath: base + "lang", workerBlobURL: false };
    var recognize = T.recognize, createWorker = T.createWorker;
    T.recognize = function (image, langs, options) {
      return recognize.call(T, image, langs, Object.assign({}, local, options || {}));
    };
    if (createWorker) {
      T.createWorker = function (langs, oem, options, config) {
        return createWorker.call(T, langs, oem, Object.assign({}, local, options || {}), config);
      };
    }
    T.__mcLocal = true;
  }
  document.addEventListener("DOMContentLoaded", patch);
  window.addEventListener("load", patch);
})();

// 💳 Daily spending for BeyondStride's Today screen (app only). Adds up each of the last 14 days' spending from all
// accounts with the same rules as the budget (transfers, card payments, income and "excluded from budget" don't
// count; splits and refunds do) and hands the totals, plus each day's transactions (merchant, amount, category,
// account) and each account's name/type/balance, to the app, which shares them only with apps the owner allows (BeyondStride).
(function () {
  if (!window.AndroidApp || !window.AndroidApp.setSpending) return;
  var last = "";
  function dk(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function send() {
    try {
      if (typeof spendingAllocations !== "function") return;
      var data = JSON.parse(localStorage.getItem("meridian_money_data_v5") || "null");
      if (!data || !data.transactions) return;
      try { if (typeof cardPaymentIdSet === "function") CARD_PAYMENT_IDS = cardPaymentIdSet(data); } catch (e) {}
      var days = {}, tx = {}, now = new Date(), accts = {};
      (data.accounts || []).forEach(function (a) { if (a && a.id) accts[a.id] = a.name || ""; });
      for (var i = 13; i >= 0; i--) { var k0 = dk(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)); days[k0] = 0; tx[k0] = []; }
      // Monthly totals for the last 6 months (this month so far included), for the plan-vs-actual line.
      var months = {};
      for (var mi = 5; mi >= 0; mi--) { var md = new Date(now.getFullYear(), now.getMonth() - mi, 1); months[md.getFullYear() + "-" + ("0" + (md.getMonth() + 1)).slice(-2)] = 0; }
      data.transactions.forEach(function (t) {
        var mk = String(t && t.date || "").slice(0, 7);
        if (!(mk in months) || t.excludeFromBudget) return;
        spendingAllocations(t).forEach(function (part) { months[mk] += Number(part.amount) || 0; });
      });
      Object.keys(months).forEach(function (k) { months[k] = Math.max(0, Math.round(months[k] * 100) / 100); });
      data.transactions.forEach(function (t) {
        var day = String(t && t.date || "").slice(0, 10);
        if (!(day in days) || t.excludeFromBudget) return;
        var amt = 0, parts = spendingAllocations(t);
        parts.forEach(function (part) { amt += Number(part.amount) || 0; });
        if (!parts.length) return;
        days[day] += amt;
        // The transactions behind each day's total, for BeyondStride's day popup.
        var cat = ""; try { cat = typeof transactionCategoryLabel === "function" ? transactionCategoryLabel(t) : (t.category || ""); } catch (e) { cat = t.category || ""; }
        tx[day].push({ m: String(t.merchant || t.description || t.payee || t.name || "Transaction"), a: Math.round(amt * 100) / 100,
          c: String(cat || ""), acct: String(accts[t.accountId] || ""), p: String(t.person || "") });
      });
      Object.keys(days).forEach(function (k) { days[k] = Math.max(0, Math.round(days[k] * 100) / 100); tx[k].sort(function (a, b) { return b.a - a.a; }); });
      // 🏦 Account balances (Dec 3 2026) for the Spending card: name, type and balance only (no numbers or institutions).
      var bals = (data.accounts || []).filter(function (a) { return a && a.name && a.balance !== undefined && a.balance !== null && a.balance !== ""; })
        .map(function (a) {
          // The same number as the account's register: opening balance + its posted transactions (pending left out).
          // The saved a.balance can be stale (it's only refreshed when the register is edited). Loans keep a.balance.
          var t = String(a.type || "").trim().toLowerCase(), bal = Number(a.balance) || 0;
          var mine = data.transactions.filter(function (x) { return x && x.accountId === a.id; });
          if (t !== "loan" && (mine.length || a.openingBalance)) {
            bal = (Number(a.openingBalance) || 0) + mine.filter(function (x) { return x.cleared !== false; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
          }
          return { n: String(a.name), t: t, b: Math.round(bal * 100) / 100 };
        });
      var json = JSON.stringify({ days: days, tx: tx, months: months, accounts: bals });
      if (json === last) return;
      last = json;
      window.AndroidApp.setSpending(json);
    } catch (e) {}
  }
  window.addEventListener("load", function () { setTimeout(send, 1500); });
  var realSet = Storage.prototype.setItem;
  var timer = 0;
  Storage.prototype.setItem = function (k) {
    var r = realSet.apply(this, arguments);
    if (k === "meridian_money_data_v5") { clearTimeout(timer); timer = setTimeout(send, 800); }
    return r;
  };
  setInterval(function () { last = ""; send(); }, 10 * 60 * 1000);   // new day, fresh timestamp
  document.addEventListener("visibilitychange", function () { if (document.hidden) { last = ""; send(); } });
})();
