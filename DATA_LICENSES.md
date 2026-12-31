# Where the data and fonts come from

No government data file and no hospital document is in this folder.

| What | Source | Terms |
|---|---|---|
| Poverty guidelines for 2026, six numbers in `src/engine/data/poverty.ts` | [HHS notice, 91 FR 1797](https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm), read 2026-12-31 | US government work, facts |
| 120 and 240 days in `src/engine/check.ts` | [26 CFR 1.501(r)-6](https://www.law.cornell.edu/cfr/text/26/1.501%28r%29-6), read 2026-12-31 | US government work, in our words |
| Policies used to test the reader | Published by hospitals on their own websites. Read once for testing | Owned by the hospitals. Not copied here |
| Sample hospitals, policies, forms, patients and accounts | Made up for this product | Ours |
| Sofia Sans Semi Condensed | @fontsource-variable package | SIL Open Font License 1.1 |
| pdf-lib | npm | MIT |
| pdf.js (pdfjs-dist) | npm, Mozilla | Apache-2.0 |

The rest of the packages are listed in `package.json` with their own licences.
