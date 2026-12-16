/* ArcticTradeLanes.com — localized x402 receipt client.
 *
 * Server-rendered copy only: every string comes from the page's locale pack, so
 * this file stays language-neutral and can never leak English onto the money
 * surface. The unlock posts the same x402-payment header the page shows and
 * renders the receipt lines the server localises for this locale.
 */
(function () {
  "use strict";

  var boot = window.__ATL_X402__;
  if (!boot || !boot.t) return;

  var t = boot.t;
  var $ = function (id) { return document.getElementById(id); };

  var suppliedTx = "";
  try {
    suppliedTx = new URLSearchParams(window.location.search).get("tx") || "";
  } catch (e) { /* no location: stay empty */ }
  if (suppliedTx && !/^0x[0-9a-fA-F]{16,}$/.test(suppliedTx)) suppliedTx = "";

  var lastReceipt = null;

  function payloadBox() {
    var box = $("payload");
    if (box) box.hidden = false;
  }

  /* Money strings, addresses and ISO timestamps must not be re-ordered by the
   * bidi algorithm on an RTL page: "5.00 USDC" otherwise renders as "USDC 5.00"
   * and a hash or timestamp is split in the middle. Each such run is isolated
   * as an LTR <bdi>; the surrounding sentence keeps the page direction. */
  var LTR_RUN = /(0x[0-9a-fA-F]{16,}|\d{4}-\d{2}-\d{2}T[\d:.]+Z|\d+(?:[.,]\d+)?\s*USDC)/g;

  function lineNode(text) {
    var el = document.createElement("li");
    var parts = String(text).split(LTR_RUN);
    for (var i = 0; i < parts.length; i += 1) {
      if (!parts[i]) continue;
      if (i % 2 === 1) {
        var b = document.createElement("bdi");
        b.setAttribute("dir", "ltr");
        b.textContent = parts[i];
        el.appendChild(b);
      } else {
        el.appendChild(document.createTextNode(parts[i]));
      }
    }
    return el;
  }

  function renderLines(lines) {
    var box = $("r-lines");
    if (!box) return;
    box.textContent = "";
    /* Line 0 is the pack's receipt heading, which the page already shows above
     * the unlock button. Repeating it as a bullet reads like a duplicated row. */
    var start = lines.length > 1 && lines[0] === t.receiptHeading ? 1 : 0;
    for (var i = start; i < lines.length; i += 1) {
      box.appendChild(lineNode(lines[i]));
    }
  }

  function fallbackLines(receipt) {
    var payment = (receipt && receipt.payment) || {};
    var tx = receipt.txHash || payment.txHash || payment.transactionHash || suppliedTx || "";
    var status = receipt.statusText || t.receiptStatusAlpha;
    var out = [
      t.receiptAmount.replace("{amount}", receipt.amountText || t.amount),
      t.receiptNetwork.replace("{network}", receipt.networkText || t.network),
      t.receiptPayto.replace("{payto}", receipt.payTo || boot.payTo),
      (tx ? t.receiptTxhash.replace("{tx}", tx) : t.receiptTxhashNone),
      t.receiptStatus.replace("{status}", status)
    ];
    var when = receipt.issuedAt || receipt.ts || "";
    if (when) out.push(t.receiptTime.replace("{time}", when));
    return out;
  }

  function render(receipt) {
    lastReceipt = receipt;
    var lines = receipt && receipt.lines && receipt.lines.length ? receipt.lines : fallbackLines(receipt || {});
    renderLines(lines);
    var section = $("receipt");
    if (section) section.hidden = false;
    var err = $("r-err");
    if (err) err.hidden = true;
  }

  function fail(message) {
    var err = $("r-err");
    if (!err) return;
    err.textContent = message;
    err.hidden = false;
  }

  var unlock = $("unlock");
  if (unlock) {
    unlock.addEventListener("click", function () {
      /* A multi-run SKU is prepaid value: the server issues its pass only
       * against a verified Base settlement, so without ?tx= the request would
       * be refused. Say why here, in the page's own language, before sending. */
      if (selected && selected.runs > 1 && !suppliedTx) {
        fail(fill(labels.needTx, { amount: fmtAmount(selected.price) }));
        return;
      }
      var original = unlock.textContent;
      unlock.disabled = true;
      unlock.textContent = t.busy;
      var slug = "corridor-route-intelligence";
      try {
        var q = new URLSearchParams(window.location.search).get("slug");
        if (q) slug = q;
      } catch (e) { /* ignore */ }

      fetch(boot.endpoint + "?slug=" + encodeURIComponent(slug) + "&lang=" + encodeURIComponent(boot.locale) + (suppliedTx ? "&tx=" + encodeURIComponent(suppliedTx) : ""), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Accept-Language": boot.locale,
          "x402-payment": boot.header
        },
        body: JSON.stringify({ slug: slug, locale: boot.locale })
      })
        .then(function (r) {
          return r.text().then(function (body) {
            var data = null;
            try { data = JSON.parse(body); } catch (e) { data = null; }
            return { ok: r.ok, status: r.status, data: data };
          });
        })
        .then(function (res) {
          if (!res.data || res.data.ok !== true || !res.data.receipt) {
            fail((res.data && (res.data.hint || res.data.error)) || t.errHeader);
            return;
          }
          render(res.data.receipt);

          if (res.data.pass && res.data.pass.token) showPass(res.data.pass.token);
          if (res.data.upsell) showUpsell(res.data.upsell);
        })
        .catch(function () { fail(t.errNetwork); })
        .then(function () {
          unlock.disabled = false;
          unlock.textContent = original;
        });
    });
  }

  /* A pass token is the only thing a pack buyer needs to keep: show it once,
   * in one copyable LTR line, without prose to translate. */
  function showPass(token) {
    var sec = $("receipt");
    if (!sec) return;
    var old = $("r-pass");
    if (old) old.parentNode.removeChild(old);
    var pre = document.createElement("pre");
    pre.id = "r-pass";
    pre.setAttribute("dir", "ltr");
    pre.textContent = "x402-pass: " + token;
    sec.appendChild(pre);
  }

  /* The next rung up, offered right after a successful unlock: a product name
   * and a price are the same in every language. */
  function showUpsell(u) {
    var sec = $("receipt");
    if (!sec || !u.buy) return;
    var old = $("r-upsell");
    if (old) old.parentNode.removeChild(old);
    var a = document.createElement("a");
    a.id = "r-upsell";
    a.className = "cta";
    a.href = u.buy;
    a.textContent = u.name + " · " + u.price + " USDC" + (u.savePct ? " · " + fill(labels.badge, { pct: u.savePct }) : "");
    sec.appendChild(a);
  }

  var copy = $("copy");
  if (copy) {
    copy.addEventListener("click", function () {
      var text = JSON.stringify(
        lastReceipt || { locale: boot.locale, payTo: boot.payTo, amount: boot.amount, network: boot.network },
        null,
        2
      );
      var done = function () {
        copy.textContent = t.receiptCopied;
        setTimeout(function () { copy.textContent = t.receiptCopy; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {});
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
        document.body.removeChild(ta);
      }
    });
  }

  /* Live local-currency reference (2026-12-08): the static ≈ line each locale
   * page ships goes stale as soon as FX moves. Refresh only the number from
   * /api/atl-fx (ECB daily reference rates, CBR for RUB/AED) and keep the
   * page's own currency code and localized suffix untouched. Any failure
   * leaves the server-rendered value in place -- never a blank money line. */
  var fxRates = null;

  function paintLocalReference() {
    var nums = document.querySelectorAll("[data-usdc-num]");
    var fx = fxRates;
    if (!nums.length || !fx || !fx.rates || !fx.rates.USD) return;
    var usdc = boot.amount || 5;
    for (var i = 0; i < nums.length; i += 1) {
      var el = nums[i];
      var ccy = el.getAttribute("data-usdc-ccy");
      var rate = ccy && fx.rates[ccy];
      if (!rate) continue;
      var value = (usdc * rate) / fx.rates.USD;
          /* Yen, won, rupiah and ruble references read wrong with decimals;
           * anything at 100+ is rounded, small-amount currencies keep cents. */
      var digits = value >= 100 ? 0 : 2;
      var nf = null;
      try { nf = new Intl.NumberFormat(boot.locale || "en", { maximumFractionDigits: digits }); } catch (e) { nf = null; }
      el.textContent = nf ? nf.format(value) : String(Math.round(value));
      var src = (ccy === "RUB" || ccy === "AED") && fx.sources && fx.sources.CBR ? fx.sources.CBR : fx.sources && fx.sources.ECB;
      if (src && src.date) el.parentNode.title = ccy + " · " + src.date;
    }
  }

  function refreshLocalReference() {
    if (!document.querySelector("[data-usdc-num]") || !window.fetch) return;
    fetch("/api/atl-fx", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (fx) {
        if (!fx || !fx.rates || !fx.rates.USD) return;
        fxRates = fx;
        paintLocalReference();
      })
      .catch(function () { /* keep the static reference */ });
  }
  refreshLocalReference();

  /* Price ladder (2026-12-16): the pay sheet sells more than one run. Rows
   * come from /api/x402/status, which reads data/commercial-offers.json, so a
   * price shown here is one the rail honours. The page ships single-run
   * markup; selecting a row rewrites the amount, the request header and the
   * local-currency reference in place, and keeps ?sku= shareable. */
  var labels = {
    heading: "Choose a pass",
    note: "One price list for every run: a pass is paid once and redeemed run by run.",
    perRun: "{n} USDC per run",
    badge: "Save {pct}%",
    selected: "Selected",
    needTx: "A pass is issued after payment: pay {amount}, then reopen this page with ?tx=<transaction hash>."
  };
  var shownAmount = t.amount;
  var selected = null;

  function fill(str, map) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; });
  }

  /* Same money style as the pack: keep its currency word, order and decimal
   * separator, swap only the number, so an RTL or comma-decimal page stays
   * consistent with its own strings. */
  function fmtAmount(n) {
    var src = String(t.amount || "5.00 USDC");
    var m = src.match(/\d+(?:[.,]\d+)?/);
    var sep = m && m[0].indexOf(",") >= 0 ? "," : ".";
    var num = Number(n).toFixed(2).replace(".", sep);
    return m ? src.replace(m[0], num) : num + " USDC";
  }

  function replaceAmountInText(root, needle, next) {
    if (!root || !needle || needle === next || !document.createTreeWalker) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.indexOf(needle) >= 0) {
        node.nodeValue = node.nodeValue.split(needle).join(next);
      }
    }
  }

  function applySku(row) {
    if (!row) return;
    selected = row;
    var next = fmtAmount(row.price);
    var err = $("r-err");
    if (err) err.hidden = true;
    replaceAmountInText(document.body, shownAmount, next);
    shownAmount = next;
    boot.header = row.header;
    boot.amount = row.price;
    var codes = document.querySelectorAll("pre code");
    for (var i = 0; i < codes.length; i += 1) {
      codes[i].textContent = codes[i].textContent.replace(/x402:0x[0-9a-fA-F]+:\d+(?:\.\d+)?/, row.header);
    }
    paintLocalReference();
    var opts = document.querySelectorAll("[data-sku-opt]");
    for (var j = 0; j < opts.length; j += 1) {
      var on = opts[j].getAttribute("data-sku-opt") === row.id;
      opts[j].setAttribute("aria-pressed", on ? "true" : "false");
      var mark = opts[j].querySelector(".xl-mark");
      if (mark) mark.hidden = !on;
    }
    try {
      var url = new URL(window.location.href);
      if (row.id === "run-1") url.searchParams.delete("sku");
      else url.searchParams.set("sku", row.id);
      window.history.replaceState(null, "", url.toString());
    } catch (e) { /* no history: the selection still applies */ }
  }

  function renderLadder(rows) {
    if (!rows || !rows.length || !document.querySelector) return;
    var main = document.querySelector("main");
    var anchor = main && main.querySelector(".card");
    if (!main || !anchor) return;
    var style = document.createElement("style");
    style.textContent =
      ".xl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:14px}" +
      ".xl-opt{position:relative;text-align:start;display:flex;flex-direction:column;gap:4px;padding:14px;border-radius:12px;border:1px solid var(--line);background:rgba(7,16,24,.55);color:var(--ink);cursor:pointer;font:inherit}" +
      ".xl-opt[aria-pressed=true]{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc) inset;background:rgba(100,181,246,.12)}" +
      ".xl-name{font-weight:650;font-size:.95rem}" +
      ".xl-price{font-size:1.15rem;font-weight:700}" +
      ".xl-unit{font-size:.82rem;color:var(--mut)}" +
      ".xl-badge{position:absolute;top:10px;inset-inline-end:10px;font-size:.72rem;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(129,199,132,.18);color:var(--ok)}" +
      ".xl-mark{font-size:.75rem;color:var(--acc);font-weight:650}";
    document.head.appendChild(style);

    var sec = document.createElement("section");
    sec.className = "card";
    sec.id = "xl-card";
    var h = document.createElement("h2");
    h.textContent = labels.heading;
    var note = document.createElement("p");
    note.className = "local";
    note.textContent = labels.note;
    var grid = document.createElement("div");
    grid.className = "xl-grid";
    rows.forEach(function (row) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "xl-opt";
      btn.setAttribute("data-sku-opt", row.id);
      btn.setAttribute("aria-pressed", "false");
      var name = document.createElement("span");
      name.className = "xl-name";
      name.textContent = row.name;
      var price = document.createElement("span");
      price.className = "xl-price";
      var bdi = document.createElement("bdi");
      bdi.setAttribute("dir", "ltr");
      bdi.textContent = row.price + " USDC";
      price.appendChild(bdi);
      var unit = document.createElement("span");
      unit.className = "xl-unit";
      unit.textContent = fill(labels.perRun, { n: row.unitPrice });
      var mark = document.createElement("span");
      mark.className = "xl-mark";
      mark.hidden = true;
      mark.textContent = labels.selected;
      btn.appendChild(name);
      btn.appendChild(price);
      btn.appendChild(unit);
      btn.appendChild(mark);
      if (row.savePct > 0) {
        var badge = document.createElement("span");
        badge.className = "xl-badge";
        badge.textContent = fill(labels.badge, { pct: row.savePct });
        btn.appendChild(badge);
      }
      btn.addEventListener("click", function () { applySku(row); });
      grid.appendChild(btn);
    });
    sec.appendChild(h);
    sec.appendChild(note);
    sec.appendChild(grid);
    anchor.insertAdjacentElement("afterend", sec);

    var wanted = "run-1";
    try { wanted = new URLSearchParams(window.location.search).get("sku") || wanted; } catch (e) { /* keep single */ }
    var chosen = rows.filter(function (r) { return r.id === wanted; })[0];
    if (chosen) applySku(chosen);
  }

  function loadLadder() {
    if (!window.fetch || !boot.locale || boot.locale === "en") {
      /* en ships the labels; other locales read theirs from the served pack */
      fetch("/api/x402/status", { headers: { accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.ladder) renderLadder(d.ladder); })
        .catch(function () { /* the single run stays available */ });
      return;
    }
    fetch("/x402/i18n/" + encodeURIComponent(boot.locale) + ".json", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (pack) {
        if (pack) {
          if (pack.ladder_heading) labels.heading = pack.ladder_heading;
          if (pack.ladder_note) labels.note = pack.ladder_note;
          if (pack.ladder_per_run) labels.perRun = pack.ladder_per_run;
          if (pack.ladder_badge) labels.badge = pack.ladder_badge;
          if (pack.ladder_selected) labels.selected = pack.ladder_selected;
          if (pack.ladder_need_tx) labels.needTx = pack.ladder_need_tx;
        }
      })
      .catch(function () { /* English labels */ })
      .then(function () {
        return fetch("/api/x402/status", { headers: { accept: "application/json" } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { if (d && d.ladder) renderLadder(d.ladder); });
      })
      .catch(function () { /* the single run stays available */ });
  }
  loadLadder();

  /* Deep link with a known hash (Bankr share links carry ?tx=) renders the
   * receipt immediately instead of making the buyer press unlock again. */
  if (suppliedTx) {
    render({
      amountText: t.amount,
      networkText: t.network,
      payTo: boot.payTo,
      issuedAt: "",
      txHash: suppliedTx,
      payment: { headerPresent: true, wellFormed: true, verifiedOnchain: false }
    });
    payloadBox();
  }
})();

