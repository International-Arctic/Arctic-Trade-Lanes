import { readFileSync } from "node:fs";

// GIS-SOURCES-20261215: the Arctic GIS source registry (data/arctic-gis-sources.json)
// served as JSON for agents and partners. Read-only, regenerated from the file at boot.

let cache: string | null = null;

export function gisSourcesRegistry(): unknown {
  if (cache === null) cache = readFileSync(new URL("../../data/arctic-gis-sources.json", import.meta.url), "utf8");
  return JSON.parse(cache);
}

export function gisSourcesJson(): Response {
  let body: string;
  try {
    body = JSON.stringify(gisSourcesRegistry());
  } catch {
    return Response.json({ error: "registry unavailable" }, { status: 503 });
  }
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}
