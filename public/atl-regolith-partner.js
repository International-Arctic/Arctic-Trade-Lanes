/* Regolith.com partner nav injector for the ArcticTradeLanes.com SPA homepage.
   The SPA source is prebuilt, so this script mounts the partner chip into the
   rendered header without touching the bundle. Markup/data come from the
   server-rendered #atl-rg-template / #atl-rg-data blocks (home extras).
   Affiliate link is do-follow; internal links stay same-tab. */
(function () {
  "use strict";

  var dataEl = document.getElementById("atl-rg-data");
  var tpl = document.getElementById("atl-rg-template");
  if (!dataEl || !tpl) return;

  var data;
  try { data = JSON.parse(dataEl.textContent || "{}"); } catch (e) { return; }
  if (!data || !data.affiliateUrl) return;

  var cssHref = "/atl-regolith-partner.css?v=20261218b";
  if (!document.querySelector('link[href="' + cssHref + '"]')) {
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssHref;
    document.head.appendChild(link);
  }

  var rotating = Array.isArray(data.rotating) && data.rotating.length ? data.rotating : ["Arctic capital"];
  var idx = 0;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var portal = null;
  var closeTimer = null;

  function paint() {
    var stats = document.querySelectorAll("[data-rgp-stat]");
    for (var i = 0; i < stats.length; i++) {
      stats[i].textContent = rotating[idx % rotating.length];
    }
  }

  if (!reduce) {
    window.setInterval(function () { idx += 1; paint(); }, 3000);
  }

  function chipEl(mini) {
    var a = document.createElement("a");
    a.className = "rgp-chip" + (mini ? " rgp-mini" : "");
    a.href = data.affiliateUrl;
    a.target = "_blank";
    a.rel = "dofollow noopener";
    a.setAttribute("aria-haspopup", "dialog");
    a.setAttribute("aria-label", "Regolith.com - Arctic capital partner. Invest from $" + (data.minTicketUsd || 50) + ".");
    a.innerHTML = '<span class="rgp-ico" aria-hidden="true">\u2744</span>' +
      (mini ? "" : '<span>Regolith</span><span class="rgp-stat" data-rgp-stat></span>');
    return a;
  }

  function ensurePortal() {
    if (portal) return;
    var node = tpl.content ? tpl.content.querySelector(".rgp-card") : null;
    if (!node) return;
    portal = document.createElement("div");
    portal.className = "rgp-portal";
    portal.hidden = true;
    portal.appendChild(node.cloneNode(true));
    portal.addEventListener("mouseenter", cancelClose);
    portal.addEventListener("mouseleave", scheduleClose);
    portal.addEventListener("focusin", cancelClose);
    portal.addEventListener("focusout", scheduleClose);
    document.body.appendChild(portal);
  }

  function openFor(chip) {
    ensurePortal();
    if (!portal) return;
    var r = chip.getBoundingClientRect();
    var width = Math.min(326, window.innerWidth - 20);
    portal.hidden = false;
    portal.style.width = width + "px";
    portal.style.top = r.bottom + 8 + "px";
    // Clamp to the viewport on both sides so RTL headers and edge chips never clip.
    var left = Math.min(Math.max(10, r.right - width), window.innerWidth - width - 10);
    portal.style.left = left + "px";
    portal.style.right = "auto";
  }

  function close() {
    if (portal) portal.hidden = true;
  }

  function scheduleClose() {
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(close, 160);
  }

  function cancelClose() {
    window.clearTimeout(closeTimer);
  }

  function bind(chip) {
    chip.addEventListener("mouseenter", function () { cancelClose(); openFor(chip); });
    chip.addEventListener("mouseleave", scheduleClose);
    chip.addEventListener("focus", function () { cancelClose(); openFor(chip); });
    chip.addEventListener("blur", scheduleClose);
    chip.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { close(); chip.blur(); }
    });
  }

  function mount() {
    var nav = document.querySelector(".atl-home-nav");
    if (nav && !nav.querySelector(".rgp-chip")) {
      var chip = chipEl(false);
      nav.appendChild(chip);
      bind(chip);
    }
    var brand = document.querySelector(".atl-home-brandrow");
    var bar = brand && brand.parentElement;
    var right = bar ? bar.lastElementChild : null;
    if (right && right !== brand && !right.querySelector(".rgp-mini")) {
      var mini = chipEl(true);
      right.insertBefore(mini, right.firstChild);
      bind(mini);
    }
    paint();
  }

  function boot() {
    mount();
    if (document.querySelector(".atl-home-nav")) return;
    var root = document.getElementById("root");
    if (!root || !window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (document.querySelector(".atl-home-nav")) { mo.disconnect(); mount(); }
    });
    mo.observe(root, { childList: true, subtree: true });
    window.setTimeout(function () { mo.disconnect(); }, 15000);
  }

  window.addEventListener("scroll", close, true);
  window.addEventListener("resize", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
