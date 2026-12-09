/* ArcticTradeLanes.com — localized x402 receipt client.
 *
 * Server-rendered copy only: every string comes from the page's locale pack, so
 * this file stays language-neutral and can never leak English onto the money
 * surface.
 *
 * There is no browser payment path and none is pretended: x402 v2 requires a
 * client to answer a 402 challenge and sign a payment, which a page cannot do.
 * Pressing the button therefore fetches the live challenge (no payment header
 * of any kind) and shows its terms — network, asset, amount, payee — so the
 * buyer can see exactly what an x402 client has to settle. Receipts supplied by
 * a real settlement are rendered from the ?tx= deep link.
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

  /* The page cannot pay. It can show what payment is being asked for: a plain
   * GET on the endpoint returns the x402 v2 challenge, and its terms are
   * rendered with the locale's own receipt templates. */
  function challengeLines(res) {
    var body = res.data || {};
    var accepts = (body.accepts && body.accepts[0]) || {};
    var amountText = accepts.amount
      ? (Number(accepts.amount) / 1e6).toFixed(2) + " USDC"
      : t.amount;
    return [
      t.receiptAmount.replace("{amount}", amountText),
      t.receiptNetwork.replace("{network}", accepts.network || t.network),
      t.receiptPayto.replace("{payto}", accepts.payTo || boot.payTo),
      t.receiptStatus.replace("{status}", String(res.status))
    ];
  }

  var unlock = $("unlock");
  if (unlock) {
    unlock.addEventListener("click", function () {
      var original = unlock.textContent;
      unlock.disabled = true;
      unlock.textContent = t.busy;
      var slug = "corridor-route-intelligence";
      try {
        var q = new URLSearchParams(window.location.search).get("slug");
        if (q) slug = q;
      } catch (e) { /* ignore */ }

      fetch(boot.endpoint + "?slug=" + encodeURIComponent(slug) + "&lang=" + encodeURIComponent(boot.locale), {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "Accept-Language": boot.locale
        }
      })
        .then(function (r) {
          return r.text().then(function (body) {
            var data = null;
            try { data = JSON.parse(body); } catch (e) { data = null; }
            return { status: r.status, data: data };
          });
        })
        .then(function (res) {
          if (!res.data || !res.data.accepts) {
            fail(t.errNetwork);
            return;
          }
          render({ lines: challengeLines(res) });
        })
        .catch(function () { fail(t.errNetwork); })
        .then(function () {
          unlock.disabled = false;
          unlock.textContent = original;
        });
    });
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
