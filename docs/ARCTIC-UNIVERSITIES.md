# Arctic universities register

`/arctic-universities` is the sourced register of Arctic universities, the people responsible for their Arctic work (full name, role, unit, public source URL) and the R&D / business challenges ArcticTradeLanes reads around each of them.

- **16 universities** in **9 countries**, **60 named people**, **48 challenge analyses**, 48 sources, as of 2026-12-19.
- Data: `data/arctic-universities.json` (schema `atl-arctic-universities/1`), `data/arctic-universities.geojson`, `dataset/arctic_universities.csv`, schema `data/schemas/arctic-universities.schema.json`.
- Live views: `/api/arctic-universities.json`, `/api/arctic-universities.geojson`, `/api/arctic-universities.csv`, `/api/schemas/arctic-universities.schema.json`.
- Reproducible: `python3 scripts/build-arctic-universities.py` writes the three outputs; `--check` proves no drift.
- Standalone mirror: https://github.com/alexdolbun/arctic-universities-rd-challenges

## Method

- Only people named in a public source, with their full name, role, unit and the source URL. No person is inferred.
- ArcticTradeLanes analysis (grade C), not a statement by the university. Each row names the theme, the business problem and the ATL product answer.
- Grades: A = primary record, B = reliable secondary record, C = our analysis.
- Pins sit at the university's home city, not a campus building address.

Challenge rows are ArcticTradeLanes analysis and are never attributed to a university as its statement.
