# Scholytics 14.5.3 — Responsive Design Verification

## Scope

This release refines the existing visual system without adding or removing website content, changing research data, or introducing functionality. The original logo, illustrations, header, compact footer structure, backend, serving dataset, JavaScript sources and bundle, and Vercel configuration are byte-identical to version 14.5.2. The HTML asset version was updated to avoid stale CSS. Editable typography lives in `frontend/theme/typography.css`; the serving bundle was regenerated.

## Responsive typography

| Width | H1 | H2 | H3 | H4 | Body / minimum HTML text |
|---|---:|---:|---:|---:|---|
| 1024 px and above | 48 | 35 | 25 | 16 | 14 px minimum; spacious landing copy 16–17 px |
| 768–1023 px | 40 | 30 | 22 | 16 | 14 px minimum |
| 360–767 px | 30 | 24 | 20 | 16 | 14 px body; 13 px minimum |
| Up to 359 px | 30 | 24 | 20 | 16 | 13 px body and minimum |

All sizes are CSS pixels at default browser zoom. Tablets use a smaller hierarchy than larger computers to prevent overflow while honoring the 48 px maximum. The range checks apply to tested visible authored HTML text; native map SVG graphics, embedded logo artwork, external tiles and third-party API documentation UI are not covered by this font contract. Users may zoom or enlarge text. Shorter phones retain natural scrolling; content is not hidden to force an exact viewport height.

Shared section gaps (12 px), paragraph spacing (8 px) and body line height (1.55) unify the reading sections. Panel padding adapts by viewport, and dense functional controls retain appropriate spacing. Five principal reading colors are white #f1f5f9, cyan #83e5f5, pale blue #b9d9f5, soft white-blue #dbe6ef, and warm gold #f0d39b for the landing limitations; secondary muted text uses #a6b7c6. Colors are not used as the sole indicator of evidence or safety. The approved full-bleed illustrations remain, with 78% desktop/tablet copy width and full-width phone copy.

## Executed verification

| Check | Result |
|---|---|
| `python -m pytest -q` | 51 passed |
| `python -m scripts.browser_check` (two final batches) | 48 main-page checks passed across 12 viewport sizes |
| Dedicated methodology chapter navigation | 72 checks passed, plus six desktop direct-link checks |
| Computed heading sizes, visible HTML text bounds and landing palette | Passed on all tested main pages; heading and text-size bounds also checked on the chapter views and selected-school record dialogs on desktop and phone |
| `python -m scripts.communication_check` | 18 recovery and consent checks passed |
| JavaScript syntax and frontend bundle consistency | Passed |
| Local HTTP browser-origin smoke test | Blocked by browser localhost policy (`ERR_BLOCKED_BY_ADMINISTRATOR`); not a pass |

The tested sizes were 1920×1080, 1440×900, 1280×800, 1024×768, 901×768, 768×1024, 767×900, 600×800, 430×932, 390×844, 375×667, and 320×700. All six desktop/tablet sizes have matched landing top/bottom coordinates across the four routes. The measured records are in `artifacts/browser-checks.json`. Controlled Chromium tests exercise the actual frontend against local API responses, including navigation, all six evidence links, school search and reset, school comparison, school details, calculator, publisher search and reset, footer, mobile navigation, and error recovery. No uncaught page errors were observed. Real network map tiles and external provider availability were not tested. The optional `scripts/origin_check.py` can be run on a machine permitting localhost browser access.

## Release boundary

Prepared for protected staging, not a certification of unrestricted public production readiness. Live Vercel deployment, physical-device/Safari checks, independently verified accessibility, security and scientific/equity validation, redistribution approval and Lighthouse scores remain outstanding. The older full research-archive test suite was not run. Preserve evidence-only publishing restrictions and the original private research archive. The SHA-256 inventory verifies file integrity, not authenticity or security certification.
