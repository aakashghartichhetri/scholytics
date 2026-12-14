# Scholytics 14.5.1 — Human-centered communication review

## Scope and approach
Baseline: the supplied 14.5.0 Typography Deployment ZIP. Applied the owner's communication-intelligence directive to the current evidence-only website. The work focused on the user-facing source templates and reachable flows rather than a redesign or new feature set. The review used a source inspection, a targeted wording inventory, actual frontend edits, and controlled browser journeys. No interviews, surveys or user testing were performed; audience perspectives are heuristic design considerations.

## Review inventory
| Surface | Files or route | Review / implementation |
|---|---|---|
| Shared chrome, metadata, startup | `web/index.html`, `components/navigation.js`, `startup.js`, `routing.js` | Navigation labels, footer and branding retained; page descriptions, loading/error messages and action order refined. |
| Overview | `features/home.js`, `features/release-experience.js`, `#home` | Mission, six measures, evidence coverage, next actions and public-source context; no invented values. |
| Explorer | `features/explore.js`, `features/map-engine.js`, `shared/catalog-state.js`, `#map`, `#map/measure/*`, `#map/view/*` | Search fields, filters, suggestions, cards, map legend, grouping, no-match and retry states; address consent and alternative search. |
| School profiles and drawer | `features/school-details.js`, `features/family-decisions.js`, `#map/school/*` | Record labels, missing observations, program caveats, opening state, close and retry, focus after load, download/share feedback. |
| Comparison | `features/comparison.js`, `features/comparison-picker.js`, `shared/school-search.js`, `#compare`, shared-selection flow | Search and selection, count feedback, unknowns, table explanations, catalog and comparison recovery. Existing data and selection rules retained. |
| Research | `features/methodology.js`, `features/editorial-layout.js`, `features/release-experience.js`, six explicit chapter/document links | Proposed model, glossary, coverage, governance, publisher search, release disclosures, language guidance; recovery on publisher and audit requests. |
| Shared helper and legacy templates | `shared/utilities.js`, `shared/frozen-aggregates.js`, `features/neighborhood-preview.js`, other conditional handlers | Reviewed relevant helper terminology and conditional branches. Retired demo/preview-only paths are not supported by the evidence-only package and were not end-to-end tested. |
| Technical page and backend contracts | `web/api-reference.html`, `app/main.py`, API error definitions | Clarified technical introduction; preserved routes, request/response shapes, security and data rules. API error bodies retained. |
| Data-driven labels and content | `data/sources.json`, aggregate serving files, research formulas and source metadata | Reviewed rendering and representative records. Original school names, publisher text, multilingual guidance, numeric records and methodological claims retained. Not an independent record-by-record verification of all 1,394 schools. |
| Device and accessibility behavior | All four main pages and six research views | Layout, headings, text reflow, keyboard-relevant focus, button and error patterns checked in controlled Chromium. Existing 12 px paragraph size remains an accessibility concern. |

## Significant findings and changes
The baseline mixed system-oriented terms with familiar words, placed actions after long introductory details on phones, and provided inconsistent recovery from request failures. Some copy described counts without explaining their meaning. We moved the existing actions immediately after the lead paragraph in actual DOM order, clarified the evidence vocabulary and made actionable recovery available for school search, school details, comparison catalog, comparison results and research data. School-detail requests now open a loading dialog that can be closed; successful responses focus the school heading. Address lookup requires a separate explicit confirmation; declining sends no request. Publisher and audit failure states no longer leave indefinite loading messages. These are narrowly scoped interaction changes within the existing feature set.

## Before and after (representative)
| Before | After | Purpose |
|---|---|---|
| Find, understand and compare. | Find schools. Compare records. | Concrete actions. |
| Details | View record | Clear destination. |
| Compare / Added / remove | Add to comparison / Remove from comparison | Clarify that the action changes the selection. |
| Source-linked records | Records with source information | Explain the system term. |
| Data completeness | Measures reported (out of 6) | Clarify that coverage is a count, not a rating. |
| School details unavailable. Try again. | We couldn’t open this school’s record. Try again or close this window to return to your results. | Persistent recovery choice. |
| School catalog unavailable. Search again to retry. | We couldn’t load the school list. Your search and selected schools have not changed. [Try again] | Preserve context and expose recovery. |
| Snapshot audit unavailable | We couldn’t load the research checks. [Try again] | Clear failure and recovery. |
| Evidence quality & release status | What records are available? | Put the reader's question first. |
| Evidence summary downloaded. | Evidence summary download started. | Avoid promising browser-side completion. |

See `COMMUNICATION_CHANGES.json` for the tracked implementation changes and `COMMUNICATION_GUIDE.md` for maintainable voice, terminology and interaction conventions.

## Human-perspective review
A first-time family needs to identify the tool and reach search quickly; returning users should not need to read the opening every time; the early buttons and direct routes support these tasks. A parent with limited technical familiarity benefits from clear grouping, dates, and “Not reported” terminology. A skeptical reader can inspect source links, reporting periods and pending review. A family with a failed request can retry without reconstructing the search or selection. A privacy-conscious visitor can decline address sharing and search by name or ZIP code. Phone users can reach actions sooner and scroll naturally; small text is retained at the owner's direction. These are design walkthroughs and tested interactions, not evidence of actual user satisfaction.

## Preserved requirements and limitations
The approved header, compact footer, typography, logo, photo illustrations, 78% desktop hero text area, four main navigation names, dedicated chapters and previously removed panels are preserved. Backend, serving data, weights, routes, configuration and scientific/public-release restrictions are unchanged. No new research results or claims of effectiveness are introduced. The historical data includes incomplete private-school coverage. No account/email/payment functionality is part of this serving package. No authenticated Vercel environment, real provider responses, user interviews, translation reviewers, physical phones, Safari, or assistive-technology users were available. Review did not establish full WCAG compliance, external security, scientific validity, or readiness for unrestricted public release. For full coverage, conduct human usability testing across literacy and language levels, verify source data independently, review translations, and run deployed-origin accessibility, security and provider tests. A larger default body type requires owner approval.

See `VERIFICATION.md` for the test counts and release status.
