import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Context } from "hono";
import { LOCALES } from "./seoMiddleware";

/**
 * RSS 2.0 / Atom 1.0 / mRSS for the inventory and every locale (2026-12-12).
 *
 * One item source, three serializations: the sourced Arctic capital roster
 * (data/arctic-capital-2026.json, liquidity events only -- names, dates and
 * figures exactly as published there) plus approved public field notes
 * (public/data/field-notes.json, whitelisted fields only). Nothing is invented:
 * an item's description carries the roster's own label, confidence and sources.
 *
 * Honest localization: the roster notes are English by design, so item copy is
 * English in every edition. A locale feed links to that locale's roster page
 * when the edition exists (en/ru/zh/ko/ja/el), otherwise to the English page,
 * and declares its language so a reader is never misled about the content.
 */

const SITE = "https://arctictradelanes.com";
const EDITION_LANGS = new Set(["en", "ru", "zh", "ko", "ja", "el"]);
const OG_IMAGE = `${SITE}/og/atl-arctic-capital-2026.jpg`;
const FEED_TYPES = { rss: "application/rss+xml", atom: "application/atom+xml", mrss: "application/rss+xml" } as const;
export type FeedKind = keyof typeof FEED_TYPES;

type RosterEvent = {
  slug: string;
  name: string;
  date: string;
  label: string;
  confidence: number;
  figures: Record<string, number | string>;
  sources: string[];
  notes?: string;
};
type FieldNote = {
  id: string;
  type: string;
  name: string;
  details: string;
  url?: string;
  location?: string;
  date?: string;
  lang?: string;
  credit?: string;
  submittedAt?: string;
};
type Item = { id: string; title: string; description: string; date: string; path: string; localize: boolean; lang?: string };

const roster = JSON.parse(readFileSync(new URL("../../data/arctic-capital-2026.json", import.meta.url), "utf8")) as {
  meta: { generated: string };
  liquidity_events: RosterEvent[];
};
let fieldNotesCache: { notes: FieldNote[]; updated: string | null } | null = null;
function fieldNotes(): { notes: FieldNote[]; updated: string | null } {
  if (fieldNotesCache) return fieldNotesCache;
  try {
    const j = JSON.parse(readFileSync(new URL("../../public/data/field-notes.json", import.meta.url), "utf8")) as {
      notes?: FieldNote[];
      updated?: string | null;
    };
    fieldNotesCache = { notes: Array.isArray(j.notes) ? j.notes : [], updated: j.updated ?? null };
  } catch {
    fieldNotesCache = { notes: [], updated: null };
  }
  return fieldNotesCache;
}

function isoDay(value: string, fallback: string): string {
  const m = String(value || "").match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : fallback;
}

function rosterPage(lang: string): string {
  return SITE + (EDITION_LANGS.has(lang) && lang !== "en" ? `/${lang}` : "") + "/arctic-capital";
}

function items(): Item[] {
  const fallback = isoDay(roster.meta?.generated || "", "2026-12-11");
  const events: Item[] = (roster.liquidity_events || []).map((e) => {
    const figures = Object.entries(e.figures || {})
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
      .join("; ");
    return {
      id: `capital:${e.slug}`,
      title: e.name,
      description: [
        `${e.label} (confidence ${e.confidence}).`,
        figures ? `${figures}.` : "",
        e.notes ? `${e.notes}` : "",
        `Sources: ${(e.sources || []).join(" ")}`,
      ]
        .filter(Boolean)
        .join(" "),
      date: isoDay(e.date, fallback),
      path: "/arctic-capital#" + e.slug,
      localize: true,
    };
  });
  const notes: Item[] = fieldNotes().notes.map((n) => ({
    id: `field-note:${n.id}`,
    title: `${n.type}: ${n.name}`,
    description: [n.details, n.location ? `Location: ${n.location}.` : "", n.credit ? `Credit: ${n.credit}.` : ""]
      .filter(Boolean)
      .join(" "),
    date: isoDay(n.date || n.submittedAt || "", fallback),
    path: n.url || "/contribute",
    localize: false,
    lang: n.lang,
  }));
  return [...events, ...notes].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

function esc(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nativeName(lang: string): string {
  try {
    return new Intl.DisplayNames([lang], { type: "language" }).of(lang) || lang;
  } catch {
    return lang;
  }
}

function rfc822(day: string): string {
  return new Date(`${day}T09:00:00Z`).toUTCString();
}

function rssBody(lang: string, kind: FeedKind): string {
  const list = items();
  const page = rosterPage(lang);
  const self = `${SITE}/${kind}${lang === "en" ? "" : `-${lang}`}.xml`;
  // lastBuildDate is when this roster was last compiled, never the newest item date:
  // an event can be dated in the future (an effective date), which would put the
  // feed's own timestamp ahead of now.
  const newest = isoDay(String(roster.meta?.generated || ""), new Date().toISOString().slice(0, 10));
  const rows = list
    .map((it) => {
      const url = it.path.startsWith("http") ? it.path : it.localize ? page + it.path.slice("/arctic-capital".length) : SITE + it.path;
      return [
        "    <item>",
        `      <title>${esc(it.title)}</title>`,
        `      <link>${esc(url)}</link>`,
        `      <guid isPermaLink="false">tag:arctictradelanes.com,2026:${esc(it.id)}</guid>`,
        `      <pubDate>${rfc822(it.date)}</pubDate>`,
        `      <description>${esc(it.description)}</description>`,
        ...(kind === "mrss" ? [`      <media:thumbnail url="${esc(OG_IMAGE)}" />`] : []),
        "    </item>",
      ].join("\n");
    })
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"${kind === "mrss" ? ' xmlns:media="http://search.yahoo.com/mrss/"' : ""}>`,
    "  <channel>",
    `    <title>ArcticTradeLanes.com · ${esc(nativeName(lang))}</title>`,
    `    <link>${esc(page)}</link>`,
    "    <description>Arctic shipping capital and liquidity events, with source labels. Roster notes are English; this edition links the " + esc(nativeName(lang)) + " roster page.</description>",
    `    <language>${esc(lang)}</language>`,
    `    <lastBuildDate>${rfc822(newest)}</lastBuildDate>`,
    `    <atom:link href="${esc(self)}" rel="self" type="application/rss+xml" />`,
    rows,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

function atomBody(lang: string): string {
  const list = items();
  const page = rosterPage(lang);
  const self = `${SITE}/atom${lang === "en" ? "" : `-${lang}`}.xml`;
  // lastBuildDate is when this roster was last compiled, never the newest item date:
  // an event can be dated in the future (an effective date), which would put the
  // feed's own timestamp ahead of now.
  const newest = isoDay(String(roster.meta?.generated || ""), new Date().toISOString().slice(0, 10));
  const rows = list
    .map((it) => {
      const url = it.path.startsWith("http") ? it.path : it.localize ? page + it.path.slice("/arctic-capital".length) : SITE + it.path;
      return [
        "  <entry>",
        `    <title>${esc(it.title)}</title>`,
        `    <link href="${esc(url)}" />`,
        `    <id>tag:arctictradelanes.com,2026:${esc(it.id)}</id>`,
        `    <updated>${it.date}T09:00:00Z</updated>`,
        `    <summary>${esc(it.description)}</summary>`,
        "  </entry>",
      ].join("\n");
    })
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${esc(lang)}">`,
    `  <title>ArcticTradeLanes.com · ${esc(nativeName(lang))}</title>`,
    `  <link href="${esc(page)}" />`,
    `  <link href="${esc(self)}" rel="self" type="application/atom+xml" />`,
    `  <id>tag:arctictradelanes.com,2026:atom:${esc(lang)}</id>`,
    `  <updated>${newest}T09:00:00Z</updated>`,
    "  <author><name>ArcticTradeLanes.com</name><uri>https://arctictradelanes.com</uri></author>",
    rows,
    "</feed>",
    "",
  ].join("\n");
}

const memo = new Map<string, { body: string; etag: string }>();
function feedArtifact(kind: FeedKind, lang: string): { body: string; etag: string } {
  const key = `${kind}:${lang}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const body = kind === "atom" ? atomBody(lang) : rssBody(lang, kind);
  const etag = `"${createHash("sha256").update(body).digest("hex").slice(0, 20)}"`;
  const entry = { body, etag };
  memo.set(key, entry);
  return entry;
}

export function feedResponse(c: Context, kind: FeedKind, lang: string): Response {
  if (!(LOCALES as readonly string[]).includes(lang)) {
    return new Response("feed not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const { body, etag } = feedArtifact(kind, lang);
  const headers: Record<string, string> = {
    "Content-Type": `${FEED_TYPES[kind]}; charset=utf-8`,
    "Cache-Control": "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400",
    ETag: etag,
    Vary: "Accept-Encoding",
    "X-ATL-Feed": `${kind}:${lang}`,
  };
  if (c.req.header("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers });
}
