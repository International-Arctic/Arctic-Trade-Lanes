/**
 * CAPITAL-PEOPLE-20261218 -- the Arctic capital desk on the home page.
 *
 * Joins the fund-leader register (data/fund-leaders.json: public figures at
 * their fund's published headquarters) with the funds dataset
 * (dataset/arctic_pension_sovereign_funds.csv: program type, disclosed AUM,
 * country) into one filterable people surface.
 *
 * Nothing is estimated. The AUM chip is the fund's own published figure, a
 * portrait only renders when the self-hosted Wikimedia file exists on disk,
 * and no personal net worth is ever derived -- the class chip names the fund
 * program type, never the person's wealth.
 */
import { existsSync, readFileSync } from "node:fs";
import { fundLeaders, leadersAsOf, type FundLeader } from "../funds/leaders";

export type CapClass = "sovereign" | "pension" | "other";

export type CapPerson = FundLeader & {
  cls: CapClass;
  programType: string;
  aumBn: number | null;
  face: string | null;
  initials: string;
};

export type CapCopy = Record<string, string | undefined>;

const CSV_URL = new URL("../../dataset/arctic_pension_sovereign_funds.csv", import.meta.url);
const FACE_DIR = new URL("../../public/img/faces/funds/", import.meta.url);

/** Minimal RFC4180 reader: quoted cells may hold commas, quotes ("") and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** The fund program type names the class; a person is never classified by wealth. */
export function classifyProgramType(programType: string): CapClass {
  const s = (programType || "").toLowerCase();
  if (/sovereign|state-backed|state investment|reserve investment/.test(s)) return "sovereign";
  if (/pension|statutory|social security/.test(s)) return "pension";
  return "other";
}

export function initialsOf(name: string): string {
  const parts = (name || "").replace(/[^\p{L}\s.-]/gu, " ").split(/[\s.-]+/).filter(Boolean);
  return (((parts[0] || "")[0] || "") + ((parts[1] || "")[0] || "")).toUpperCase() || "?";
}

let memo: CapPerson[] | null = null;

export function capitalPeople(): CapPerson[] {
  if (memo) return memo;
  const funds = new Map<string, { type: string; aumBn: number | null }>();
  try {
    const [head, ...body] = parseCsv(readFileSync(CSV_URL, "utf8"));
    const id = head.indexOf("program_id");
    const type = head.indexOf("program_type");
    const aum = head.indexOf("aum_usd_bn");
    for (const r of body) {
      if (!r[id]) continue;
      const n = Number(r[aum]);
      funds.set(r[id], { type: r[type] || "", aumBn: Number.isFinite(n) && n > 0 ? n : null });
    }
  } catch {
    /* the funds register page remains the source of truth if the CSV is unreadable */
  }
  const seen = new Set<string>();
  memo = fundLeaders()
    .map((l) => {
      const row = funds.get(l.fund);
      const file = l.portrait ? l.portrait.split("/").pop()! : "";
      const face = file && existsSync(new URL(file, FACE_DIR)) ? l.portrait! : null;
      return {
        ...l,
        cls: classifyProgramType(row?.type || ""),
        programType: row?.type || "",
        aumBn: row?.aumBn ?? null,
        face,
        initials: initialsOf(l.name),
      };
    })
    .filter((p) => {
      const key = `${p.fund}|${p.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (b.aumBn ?? -1) - (a.aumBn ?? -1) || a.country.localeCompare(b.country) || a.name.localeCompare(b.name));
  return memo;
}

export function capitalCounts(people: CapPerson[] = capitalPeople()) {
  const by = { sovereign: 0, pension: 0, other: 0 };
  let faces = 0;
  const funds = new Set<string>();
  for (const p of people) {
    by[p.cls]++;
    if (p.face) faces++;
    funds.add(p.fund);
  }
  return { all: people.length, ...by, faces, funds: funds.size };
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function aumLabel(bn: number | null): string {
  if (bn == null) return "AUM n/d";
  if (bn >= 1000) return `$${(bn / 1000).toFixed(bn >= 10_000 ? 1 : 2)}T`;
  if (bn >= 10) return `$${Math.round(bn)}B`;
  return `$${bn.toFixed(1)}B`;
}

/**
 * The desk HTML. `copy` is the locale dictionary (English defaults inline),
 * `preHref` prefixes internal links for the current locale edition.
 */
export function capitalPeopleHtml(lang: string, copy: CapCopy, preHref: (l: string) => string = (l) => (l === "en" ? "" : `/${l}`)): string {
  const people = capitalPeople();
  const n = capitalCounts(people);
  const t = (k: string, d: string) => copy[k] || d;
  const pre = preHref(lang);
  const chip = (cls: string, label: string, count: number, pressed = false) =>
    `<button type="button" class="cp-chip" data-cp-cls="${cls}" aria-pressed="${pressed}">${esc(label)} <b>${count}</b></button>`;
  const classLabel = (c: CapClass) => (c === "sovereign" ? t("cap_swf", "Sovereign wealth") : c === "pension" ? t("cap_pen", "Pension") : t("cap_other", "Other funds"));
  const cards = people
    .map((x) => {
      const face = x.face
        ? `<img class="cp-face" src="${esc(x.face)}" alt="" width="44" height="44" loading="lazy" decoding="async">`
        : `<span class="cp-face cp-ini" aria-hidden="true">${esc(x.initials)}</span>`;
      const aum = x.aumBn == null ? `<span class="cp-aum cp-na">${esc(t("cap_aum_na", "AUM not disclosed"))}</span>` : `<span class="cp-aum" dir="ltr">${esc(t("cap_aum", "AUM"))} ${aumLabel(x.aumBn)}</span>`;
      return `<li class="x-card cp-card" data-cp-card data-cp-cls="${x.cls}" data-cp-name="${esc(`${x.name} ${x.fund_name} ${x.country} ${x.city} ${x.programType} ${x.title}`.toLowerCase())}">
<div class="cp-head">${face}<div><h3>${esc(x.name)}</h3><p class="x-role">${esc(x.title)}</p></div></div>
<p class="cp-tags"><span class="cp-cls cp-${x.cls}">${esc(classLabel(x.cls))}</span>${aum}</p>
<p class="cp-fund"><a href="/funds/${esc(x.fund)}">${esc(x.fund_name)}</a> <span class="cp-loc">· ${esc(x.city)}, ${esc(x.country)}</span></p>
<p class="x-small">${esc(x.note)}</p>
</li>`;
    })
    .join("");
  return `<section id="atlx-capital" class="x-ppl" aria-labelledby="atlx-capital-h"><div class="x-wrap">
<h2 id="atlx-capital-h">${esc(t("cap_h", "Arctic capital people"))}</h2>
<p class="x-lede">${esc(t("cap_lede", "The public leaders of the pension and sovereign wealth funds that hold Arctic assets -- faces where a Wikimedia portrait resolved, initials otherwise. Filter by fund class or search a name, fund or country."))}</p>
<p class="x-small">${esc(t("cap_note", "Every person is a pin at their fund's published headquarters. AUM is the fund's own disclosed figure, never a personal net-worth estimate; the class chip names the fund's program type."))} ${esc(t("cap_asof", "Register as of"))} <bdi dir="ltr">${esc(leadersAsOf())}</bdi>.</p>
<div class="cp-bar"><div class="cp-chips" role="group" aria-label="${esc(t("cap_filter", "Filter capital people"))}">${chip("all", t("cap_all", "All"), n.all, true)}${n.sovereign ? chip("sovereign", t("cap_swf", "Sovereign wealth"), n.sovereign) : ""}${n.pension ? chip("pension", t("cap_pen", "Pension"), n.pension) : ""}${n.other ? chip("other", t("cap_other", "Other funds"), n.other) : ""}</div>
<label class="cp-q"><span class="cp-q-l">${esc(t("cap_search", "Search a name, fund or country"))}</span><input type="search" data-cp-q placeholder="Tangen, GPFG, Norway…" autocomplete="off"></label></div>
<p class="x-small cp-status" aria-live="polite"><span data-cp-count>${n.all} / ${n.all}</span> ${esc(t("cap_shown", "shown"))} · ${n.faces} ${esc(t("cap_faces", "faces"))} · ${n.funds} ${esc(t("cap_funds", "funds"))}</p>
<ul class="x-grid cp-grid">${cards}</ul>
<p class="cp-none" data-cp-empty hidden>${esc(t("cap_none", "No person matches this filter."))}</p>
<div class="x-cta" style="margin-top:14px"><a href="${pre}/funds">${esc(t("cap_cta", "Funds map and register"))} →</a><a href="/funds-3d">${esc(t("cap_cta3d", "3D Arctic infrastructure globe"))} →</a><a href="/api/fund-leaders.json">${esc(t("cap_feed", "Leaders feed (JSON)"))}</a></div>
<style>#atlx-capital .cp-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0 6px}#atlx-capital .cp-chips{display:flex;flex-wrap:wrap;gap:6px}#atlx-capital .cp-chip{min-height:34px;padding:4px 12px;border:1px solid var(--x-line);border-radius:999px;background:var(--x-card);color:var(--x-ink);font-size:12.5px;cursor:pointer}#atlx-capital .cp-chip b{color:var(--x-mute);font-weight:600;margin-inline-start:3px}#atlx-capital .cp-chip[aria-pressed="true"]{border-color:var(--x-acc);background:#0f2236;color:#fff}#atlx-capital .cp-chip[aria-pressed="true"] b{color:#fde047}#atlx-capital .cp-q{display:flex;align-items:center;gap:8px;flex:1;min-width:220px}#atlx-capital .cp-q-l{font-size:12px;color:var(--x-mute);white-space:nowrap}#atlx-capital .cp-q input{flex:1;min-height:34px;padding:4px 10px;border:1px solid var(--x-line);border-radius:8px;background:#0b1424;color:var(--x-ink);font-size:13px}#atlx-capital .cp-card{display:flex;flex-direction:column;gap:6px;padding:12px}#atlx-capital .cp-card[hidden]{display:none!important}#atlx-capital .cp-head{display:flex;gap:10px;align-items:flex-start}#atlx-capital .cp-face{flex:0 0 auto;width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid var(--x-acc);background:#0f2236}#atlx-capital .cp-ini{display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:#e0f7fb;letter-spacing:.02em}#atlx-capital .cp-head h3{margin:0;font-size:15px;line-height:1.25}#atlx-capital .cp-tags{display:flex;flex-wrap:wrap;gap:6px;margin:0}#atlx-capital .cp-cls,#atlx-capital .cp-aum{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;border:1px solid #1f4d6b;background:#0f2236;color:#7dd3fc}#atlx-capital .cp-sovereign{border-color:#6b4e0f;background:#3b2a07;color:#fcd34d}#atlx-capital .cp-pension{border-color:#155e4a;background:#062b22;color:#6ee7b7}#atlx-capital .cp-aum{border-color:var(--x-line);background:transparent;color:var(--x-mute);font-variant-numeric:tabular-nums}#atlx-capital .cp-na{font-weight:500}#atlx-capital .cp-fund{margin:0;font-size:13px}#atlx-capital .cp-loc{color:var(--x-mute)}#atlx-capital .cp-none{padding:14px;border:1px dashed var(--x-line);border-radius:10px;color:var(--x-mute)}#atlx-capital .cp-grid{margin-top:10px}@media (pointer:coarse){#atlx-capital .cp-chip{min-height:44px}#atlx-capital .cp-q input{min-height:44px}}@media (max-width:640px){#atlx-capital .cp-q{min-width:100%}}</style>
<script>(function(){var root=document.getElementById('atlx-capital');if(!root)return;var chips=[].slice.call(root.querySelectorAll('[data-cp-cls]')),q=root.querySelector('[data-cp-q]'),cards=[].slice.call(root.querySelectorAll('[data-cp-card]')),count=root.querySelector('[data-cp-count]'),empty=root.querySelector('[data-cp-empty]'),cls='all';function apply(){var term=(q&&q.value||'').trim().toLowerCase(),shown=0;cards.forEach(function(c){var ok=(cls==='all'||c.getAttribute('data-cp-cls')===cls)&&(!term||(c.getAttribute('data-cp-name')||'').indexOf(term)>=0);c.hidden=!ok;if(ok)shown++});chips.forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-cp-cls')===cls))});if(count)count.textContent=shown+' / '+cards.length;if(empty)empty.hidden=shown!==0}chips.forEach(function(b){b.addEventListener('click',function(){cls=b.getAttribute('data-cp-cls')||'all';apply()})});if(q)q.addEventListener('input',apply);apply()})();</script>
</div></section>`;
}
