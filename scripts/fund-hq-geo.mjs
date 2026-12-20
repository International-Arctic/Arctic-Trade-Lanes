#!/usr/bin/env node
/**
 * FUND-HQ-GEO-20261220 -- the meter-close headquarters point of every fund in
 * the register.
 *
 * The register rows used to carry a city centroid for latitude/longitude:
 * three Oslo funds on one point, four Helsinki funds on another, four Beijing
 * funds on a fourth. This table replaces each with the published head-office
 * address and the OpenStreetMap geocode of that address (Nominatim, ODbL),
 * and records how close the result is: `building` (house number matched),
 * `street` (the road or area around the address), `area` (district), `city`
 * (no geocode; the register city point is kept and said so).
 *
 * Nothing is invented: every address comes from the fund's own site or an
 * official filing (the source URL is in the table and lands in `geo_source`),
 * and the coordinate is what OSM returned for that address, not a guess.
 * A pin is only relabelled `building` when the geocoder resolved a building
 * or house carrying the street's house number.
 *
 * Usage:
 *   node scripts/fund-hq-geo.mjs --apply   write hq_address/geo_precision/geo_source
 *                                         and the HQ point into latitude/longitude
 *   node scripts/fund-hq-geo.mjs --check   fail if the CSV differs from this table
 *   node scripts/fund-hq-geo.mjs           print the table
 */
import { readFileSync, writeFileSync } from "node:fs";

const CSV = new URL("../dataset/arctic_pension_sovereign_funds.csv", import.meta.url);

/* id: [address, lat, lng, precision, source] */
export const HQ = {
  "ARC-FUND-001": ["Bankplassen 2, 0151 Oslo, Norway", 59.908624, 10.742356, "building", "https://www.nbim.no/en/about-us/contact-us/oslo-contact/"],
  "ARC-FUND-002": ["Haakon VIIs gate 2, 0161 Oslo, Norway", 59.912877, 10.731079, "building", "https://www.folketrygdfondet.no/en"],
  "ARC-FUND-003": ["Dronning Eufemias gate 10, 0191 Oslo, Norway", 59.908265, 10.75718, "building", "https://www.klp.no/kontakt-oss/vare-adresser"],
  "ARC-FUND-004": ["Professor Kohts vei 9, 1327 Lysaker, Norway", 59.9115807, 10.6305721, "building", "https://www.storebrand.no/kontakt"],
  "ARC-FUND-005": ["801 W 10th Street, Suite 302, Juneau, AK 99801, United States", 58.301872, -134.422167, "building", "https://apfc.org/contact-us/"],
  "ARC-FUND-006": ["333 Willoughby Avenue, 11th Floor, Juneau, AK 99801, United States", 58.3009045, -134.411597, "building", "https://drb.alaska.gov/docs/reports/PERSinvestment_2025.pdf"],
  "ARC-FUND-007": ["141 Bay Street, Suite 3100, Toronto M5J 0G3, Canada", 43.64553, -79.3785341, "building", "https://www.cppinvestments.com/contact-us/"],
  "ARC-FUND-008": ["1000 Place Jean-Paul-Riopelle, Montreal H2Z 2B3, Canada", 45.5036975, -73.5613571, "street", "https://www.cdpq.com/en/contact-us"],
  "ARC-FUND-009": ["160 Front Street West, Suite 3200, Toronto M5J 0G4, Canada", 43.6450007, -79.3845446, "building", "https://www.otpp.com/en-ca/privacy"],
  "ARC-FUND-010": ["10250 101 Street NW, Edmonton T5J 3P4, Canada", 53.5440384, -113.4942473, "building", "https://www.aimco.ca/contact"],
  "ARC-FUND-011": ["750 Pandora Ave, Victoria V8W 0E4, Canada", 48.4273472, -123.3603028, "building", "https://www.bci.ca/contact"],
  "ARC-FUND-012": ["1250 Rene-Levesque Boulevard West, Suite 1400, Montreal H3B 5E9, Canada", 45.4971344, -73.5702894, "building", "https://investpsp.com/en/offices"],
  "ARC-FUND-013": ["100 Adelaide St W, Suite 900, Toronto M5H 0E2, Canada", 43.649652, -79.382332, "building", "https://www.omers.com/contact-us"],
  "ARC-FUND-014": ["Kyrkogatan 48, 404 24 Goteborg, Sweden", 57.7054918, 11.969436, "building", "https://www.ap2.se/sv/kontakt/"],
  "ARC-FUND-015": ["Regeringsgatan 28, 111 53 Stockholm, Sweden", 59.3317588, 18.0684109, "building", "https://www.ap3.se/kontakta-ap3"],
  "ARC-FUND-016": ["Jakobsbergsgatan 16, 111 43 Stockholm, Sweden", 59.3348892, 18.0707314, "building", "https://www.ap4.se/en/news/integrity-policy"],
  "ARC-FUND-017": ["Vasagatan 16, 9 tr, 111 20 Stockholm, Sweden", 59.3325465, 18.0618287, "building", "https://www.ap7.se/kontakt/"],
  "ARC-FUND-018": ["Unioninkatu 43, 00170 Helsinki, Finland", 60.174766, 24.9512732, "building", "https://www.keva.fi/en/this-is-keva/contact"],
  "ARC-FUND-019": ["Salmisaarenranta 11, 00180 Helsinki, Finland", 60.1661756, 24.8989398, "building", "https://www.varma.fi/en/contact-us/contact-us"],
  "ARC-FUND-020": ["Porkkalankatu 1, 00180 Helsinki, Finland", 60.1649783, 24.913599, "building", "https://www.ilmarinen.fi/en/contact-us"],
  "ARC-FUND-021": ["Mikonkatu 15 A, 6th floor, 00100 Helsinki, Finland", 60.1713394, 24.9454997, "building", "https://www.ver.fi/en-US/Contacts"],
  "ARC-FUND-022": ["Kongens Vaenge 8, 3400 Hillerod, Denmark", 55.9313255, 12.29196, "building", "https://www.atp.dk/en/contact"],
  "ARC-FUND-023": ["Sundkrogsgade 4, 2100 Copenhagen O, Denmark", 55.708655, 12.591288, "building", "https://english.pfa.dk/contact"],
  "ARC-FUND-024": ["Issortarfimmut 11/102, 3900 Nuuk, Greenland", 64.183146, -51.720718, "street", "https://www.sisa.gl/dk/kontakt/skriv-til-os/"],
  "ARC-FUND-025": ["Odinshaedd 11, 2nd floor, FO-110 Torshavn, Faroe Islands", 62.0114951, -6.773017, "building", "https://www.liv.fo/en"],
  "ARC-FUND-026": ["Engjateigi 11, 105 Reykjavik, Iceland", 64.1406767, -21.888069, "street", "https://www.lsr.is/"],
  "ARC-FUND-027": ["Kringlan 7, 103 Reykjavik, Iceland", 64.1312737, -21.8968556, "building", "https://www.live.is/en/contact-us"],
  "ARC-FUND-028": ["Sundagordum 2, 104 Reykjavik, Iceland", 64.1501435, -21.8717481, "street", "https://birta.is/um-sjodinn/birta"],
  "ARC-FUND-029": ["9 Ilyinka Street, 109097 Moscow, Russia", 55.7562428, 37.6294507, "building", "https://minfin.gov.ru/en/ministry/contacts"],
  "ARC-FUND-030": ["Presnenskaya Naberezhnaya 8, Building 1, South Tower, floors 7-8, 123112 Moscow, Russia", 55.7471791, 37.5396663, "building", "https://www.rdif.ru/Contacts"],
  "ARC-FUND-031": ["Toranomon Hills Mori Tower 7F, 1-23-1 Toranomon, Minato-ku, 105-6377 Tokyo, Japan", 35.6668445, 139.7491506, "building", "https://www.gpif.go.jp/about/access.html"],
  "ARC-FUND-032": ["180 Giji-ro, Deokjin-gu, 54870 Jeonju-si, South Korea", 35.8381937, 127.0724283, "street", "https://nps.or.kr/eng/ntnlpnssrvc/ognzcart/getOHAI0005M0.do?menuId=MN24001362"],
  "ARC-FUND-033": ["100 Toegye-ro, Jung-gu, State Tower Namsan 15F & 17-19F, 04631 Seoul, South Korea", 37.5601376, 126.982944, "building", "https://www.kic.kr/ko/about-kic/location"],
  "ARC-FUND-034": ["Building 3, No. 9 Dongzhimenwai Xiejie, Dongcheng District, 100028 Beijing, China", 39.9426407, 116.4331962, "street", "https://www.china-inv.cn/chinainven/home/Contact_Us.shtml"],
  "ARC-FUND-035": ["No. 30 Jinrong Dajie (Financial Street), Xicheng District, 100033 Beijing, China", 39.907793, 116.3541506, "building", "https://www.safe.gov.cn/safe/lxwm/index.html"],
  "ARC-FUND-036": ["No. 11 Fenghuiyuan, Feng Hui Shi Dai Building, South Wing, Xicheng District, 100032 Beijing, China", 39.9134644, 116.3604275, "area", "https://www.ssf.gov.cn/portal/xxgk/fdzdgknr/jgjs/jgzz/A0010030103index_1.htm"],
  "ARC-FUND-037": ["211 Corniche, PO Box 3600, Abu Dhabi, United Arab Emirates", 24.461675, 54.322811, "street", "https://www.adia.ae/en/contact"],
  "ARC-FUND-038": ["Al Mamoura Building A, Muroor Road / 15th Street, PO Box 45005, Abu Dhabi, United Arab Emirates", 24.466103, 54.3930347, "area", "https://www.sec.gov/Archives/edgar/data/1964504/000101143824000390/form_sc13g-aris.htm"],
  "ARC-FUND-039": ["Ooredoo Tower (Building 14), Dafna Street (Street 801), Al Dafna, PO Box 23224, Doha, Qatar", 25.3212282, 51.525591, "building", "https://qia.qa/en/Contact-us/Pages/default.aspx"],
  "ARC-FUND-040": ["Block 1, Street 201, Building 900028, Sharq, PO Box 64, Safat, 13001 Kuwait City, Kuwait", 29.3819948, 47.9794316, "building", "https://www.kia.gov.kw/contact-us"],
  "ARC-FUND-041": ["PIF Tower, King Abdullah Financial District, Al Aqiq District, 13519 Riyadh, Saudi Arabia", 24.7671203, 46.645625, "building", "https://www.sec.gov/Archives/edgar/data/1767640/0001104659-23-074791.txt"],
  "ARC-FUND-042": ["168 Robinson Road, #37-01 Capital Tower, 068912 Singapore", 1.2776808, 103.8476541, "building", "https://www.gic.com.sg/contact-us"],
  "ARC-FUND-043": ["60B Orchard Road, #06-18 Tower 2, The Atrium@Orchard, 238891 Singapore", 1.2999782, 103.8455914, "building", "https://www.temasek.com.sg/en/contact-us"],
  "ARC-FUND-044": ["Coriovallumstraat 46, 6411 CD Heerlen, Netherlands", 50.8844501, 5.9728978, "building", "https://www.dnb.nl/en/public-register/information-detail?registerCode=PWPNF&relationNumber=00030"],
  "ARC-FUND-045": ["Noordweg Noord 150, 3704 JG Zeist, Netherlands", 52.093832, 5.2098438, "building", "https://www.pfzw.nl/sociale-partners/actueel/archief/ontbijtsessie-2-oktober-2025.html"],
  "ARC-FUND-046": ["77 K Street NE, Suite 1000, Washington, DC 20002, United States", 38.9019993, -77.0063631, "building", "https://www.frtib.gov/contacts"],
  "ARC-FUND-047": ["2/F, Tower B, Winland IFC, 7 Financial Street, Xicheng District, 100033 Beijing, China", 39.9042, 116.4074, "city", "https://www.silkroadfund.com.cn/enweb/wzdt/lxwm/index.html"],
  "ARC-FUND-048": ["Toranomon Twin Building, 2-10-1 Toranomon, Minato-ku, 105-0001 Tokyo, Japan", 35.6674729, 139.7451545, "building", "https://www.jogmec.go.jp/english/about/overview.html"],
};

/* Register-city corrections the HQ address proves (the old label was the
   metro or province, not the municipality the office is in). */
export const CITY_FIX = { "ARC-FUND-004": "Lysaker", "ARC-FUND-045": "Zeist" };

export const PRECISIONS = ["building", "street", "area", "city"];

export function parseCsv(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.length)) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); if (row.some((c) => c.length)) rows.push(row); }
  const head = rows.shift() || [];
  return { head, rows: rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""]))) };
}

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const EXTRA = ["hq_address", "geo_precision", "geo_source"];

export function expectedRows(text) {
  const { head, rows } = parseCsv(text);
  const h = [...head.filter((c) => !EXTRA.includes(c)), ...EXTRA];
  return {
    head: h,
    rows: rows.map((r) => {
      const q = HQ[r.program_id];
      if (!q) throw new Error(`no HQ entry for ${r.program_id}`);
      const out = { ...r, hq_address: q[0], geo_precision: q[3], geo_source: q[4] };
      out.latitude = String(q[1]);
      out.longitude = String(q[2]);
      if (CITY_FIX[r.program_id]) out.city = CITY_FIX[r.program_id];
      return out;
    }),
  };
}

export function serialize({ head, rows }) {
  const lines = [head.join(",")];
  for (const r of rows) lines.push(head.map((h) => csvCell(r[h])).join(","));
  return lines.join("\r\n") + "\r\n";
}

const mode = process.argv[2];
const text = readFileSync(CSV, "utf8");
if (mode === "--apply") {
  writeFileSync(CSV, serialize(expectedRows(text)));
  console.log("applied", Object.keys(HQ).length, "HQ points");
} else if (mode === "--check") {
  if (serialize(expectedRows(text)) !== text) {
    console.error("FAIL the register does not match scripts/fund-hq-geo.mjs (run --apply)");
    process.exit(1);
  }
  console.log("OK register matches the HQ table");
} else {
  for (const [id, q] of Object.entries(HQ)) console.log(id, q[3].padEnd(8), q[1], q[2], "|", q[0]);
}
