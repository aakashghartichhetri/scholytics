# Scholytics

**Education. Evidence. Insight.** Independent academic group project · New York City

Scholytics helps families find schools, understand historical school and neighborhood records, and compare their options. It combines public records, geographic analysis and an interactive research interface. Families can use the information to decide what to investigate and what to ask a school before making their own decisions.

## 1. What the website provides

| Page | What you can do |
|---|---|
| Overview | Learn about the project, six research measures and the available evidence. |
| School Explorer | Search by school name, ZIP code or grade; filter results, explore the map and save schools to compare. |
| School Comparison | Compare two to four schools, check dates and missing records, and open school details. |
| Research & Methodology | Read the research framework, source directory, coverage, governance and release status; explore the illustrative scoring model. |

The frozen catalog includes **1,394 mapped schools**, **16 source families** and six research measures. The historical traffic cohort contains 273,484 collision records and 30,142 pedestrian records from 2023–2025. Reporting periods differ by measure; 1,076 mapped schools have all six observations. Private-school coverage is incomplete.

Scholytics is independent of NYC Public Schools and NYSED. Historical observations are not predictions, safety ratings, admissions decisions or guarantees of school quality. Missing data does not mean zero incidents. The proposed weighted model is illustrative; public composite scores and rankings are disabled. Confirm current eligibility, programs and services with schools or NYC MySchools.

## 2. Run the project locally

Install **Python 3.13** and open Terminal in the extracted `scholytics/` folder. On macOS or Linux:

```sh
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m scripts.verify_release
python -m scripts.build_web --check
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Visit **http://127.0.0.1:8000/**. On Windows, create the environment with `py -3.13 -m venv .venv` and activate it in Command Prompt with `.venv\Scripts\activate`. Stop the server with Ctrl+C.

No database setup, Node installation, AI API key or raw research download is required. Internet access is needed for live street tiles and optional address lookup.

## 3. Deploy with Vercel

1. Create a **private Git repository** from the contents of `scholytics/`, not its parent folder. Do not commit `.venv`, credentials or the separate private research archive.
2. Import the repository into Vercel. Select **FastAPI**, Python 3.13 and the root directory containing `vercel.json`. The entry point is `app/main.py` (`app`). Keep the included build command and function configuration.
3. Evidence mode is the default. If setting an environment variable, use `SCHOLYTICS_MODE=evidence`; other modes are rejected. No external database is required.
4. Enable **Deployment Protection / Vercel Authentication** on every accessible staging deployment before sharing any URL. Review HTTPS, ingress rate limits, access permissions, request logging and retention. `noindex` is not access control.
5. Deploy and test the actual protected URL. Check all four pages, six methodology views, school search, comparison, map and mobile navigation. Verify `/api/health` (1,394 schools, evidence mode), `/api/evidence-quality` (1,076 complete schools) and `/api/sources` (16 sources). Confirm that signed-out visitors cannot bypass protection.

Reference: [Vercel FastAPI](https://vercel.com/docs/frameworks/backend/fastapi) · [Deployment Protection](https://vercel.com/docs/deployment-protection).

---

## 4. Project structure and maintenance

| Folder or file | Purpose |
|---|---|
| `app/` | FastAPI backend, search and evidence validation |
| `frontend/` | Editable JavaScript and CSS source |
| `web/`, `theme/` | HTML, generated browser bundles and artwork |
| `data/` | Frozen aggregate school evidence, geometry metadata and source descriptions |
| `scripts/`, `tests/` | Build, integrity and functional verification |
| `docs/`, `artifacts/` | Research provenance, communication standards, test records and checksums |
| `requirements.txt`, `constraints-runtime.txt` | Python runtime dependencies |
| `vercel.json`, `.vercelignore` | Hosting configuration and exclusions |
| `SECURITY.md` | Responsible release and security guidance |

Edit the source under `frontend/` or `web/index.html`; do not edit generated bundles directly. Run `python -m scripts.build_web` to rebuild, then verify with `--check`. Update asset version strings when releasing new bundles. Refresh the SHA-256 inventory after approved changes. Keep the original full research archive separately for reproducibility and future data processing.

## 5. Verify before each release

```sh
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m scripts.verify_release
python -m scripts.build_web --check
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The browser suite checks twelve screen sizes, navigation, research chapters, typography and practical user journeys with controlled local API responses. The communication suite tests recovery and address-sharing consent. Set `CHROMIUM_PATH` if using a separately installed Chromium. Set `SCHOLYTICS_QA_SCREENSHOTS` to save previews outside the project. Read `docs/VERIFICATION.md` for this release's actual results and limitations. For a real local browser-origin smoke test, run `python -m scripts.origin_check` on a machine that permits browser access to localhost.

## 6. Privacy, accessibility and release approval

Shortlists stay in the browser. Address lookup requires confirmation before sending an address to NYC Planning GeoSearch. Street tiles are requested from OpenStreetMap. The serving package excludes raw individual pedestrian records and private composite values. Review provider terms, redistribution permissions and server logging before launch.

The responsive type system uses H1/H2/H3/H4 at 48/35/25/16 px for laptops and desktops, 40/30/22/16 px for tablets, and 30/24/20/16 px for phones. Body text is 14 px or larger on larger screens, with 13 px permitted on compact phones. Map graphics scale independently. Shared spacing and text-color tokens, keyboard focus styles and reduced-motion support provide a consistent reading experience. WCAG 2.2 AA is a target, not a verified certification. Short screens may scroll to avoid hiding text. The site imagery is generated illustration, not a photograph of a named school.

**Release status:** prepared for protected staging. A successful local test run is not a live deployment or independent audit. Before opening public access, obtain scientific validation, redistribution approval, accessibility evaluation, production security review and real-device usability testing. Retain the evidence-only restrictions until the project team approves any change. Report concerns privately through the project maintainers; no public contact address has been verified.

For evidence definitions, provenance and release boundaries, see `docs/DATA_AND_RELEASE.md`; for consistent family-facing language, see `docs/COMMUNICATION_GUIDE.md`.
