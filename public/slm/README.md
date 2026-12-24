# /slm — local model surface

This folder is the public, machine-readable half of ATL's edge layer. It ships no weights.

- `manifest.json` — the model ladder by device class, the embedding model, the engines an
  OpenAI-compatible client can talk to, and where weights may be fetched from.
- `model-card.md` — what runs where, what is measured, and what is not bundled.
- `models/` — empty on purpose. A deployment that wants a bundled model drops it here and
  records its name, sha256 and licence in the manifest.

Weights are never downloaded automatically. The page at `/edge` only reads this manifest;
a visitor chooses an engine and a model themselves.
