# Scholytics communication system

## Purpose and audience
Scholytics helps families find NYC schools, compare available historical records, and know what to verify with schools and original publishers. It is an independent academic project, not a school rating, admissions service, or safety prediction. The research is the evidence; the family's needs guide its use. Parents with limited time, technical experience, English fluency, or vision are design perspectives, not verified demographic findings. Researchers and stakeholders can follow the evidence back to its sources and limitations.

## Voice and structure
Be professional, concrete, warm where useful, and precise when discussing research. Write about the reader's task before the system's implementation. Put the next useful action immediately after the opening explanation; then explain the available records, interpretation, and limits. Keep deeper methods available via dedicated chapter routes. Use short sentences, active verbs, and clear labels. Do not make promises about safety, admission, school quality, current conditions or research validation. Avoid repetitive marketing language. Preserve official names, reporting periods, quantitative definitions, and scientific qualifications.

## Preferred terminology
| Prefer | Use or explain when necessary |
|---|---|
| School record | The school's available historical data; not an official rating |
| Saved schools / comparison | Shortlist; no implied recommendation |
| Measures reported | Coverage; six records available does not mean a safer school |
| Not reported | Unknown, not zero; do not replace unknown with a numerical zero |
| Reporting dates | Period of observations; distinct from a publisher update or download date |
| Public sources | Publisher families are groups of source records, not necessarily distinct agencies |
| Relative index | A transformed value for a single measure, not a safety score |
| Guardian agreement | Share of responding parents/guardians who agreed, not all families |
| Straight-line distance | 200 m traffic study radius or 1 km address search radius, not a travel route |
| School ID | DBN and other identifiers remain in technical explanations and source data |
| STEM programs listed in directory | A historical mention, not verified current availability |

## Interaction patterns
- Action labels: say what will happen (Find schools, View record, Add to comparison, Remove from comparison, Search schools, Clear filters). Retain the approved four navigation names and compact mobile dock labels. Do not imply a shortlist is sent to a school.
- Loading: say what is loading; leave a route or close action available where possible. Avoid pretending the result is complete.
- No matches: state that this search returned no matches, give a useful alternative, and preserve the ability to edit or clear the search. Distinguish this from an outage and from incomplete private-school coverage.
- Failure: say what did not load, what stayed unchanged, and offer a retry or exit. A research-source failure must not leave a permanent loading label on the audit panels. Do not show invented replacement values. A verified bundled aggregate may be used with an explicit fallback note.
- Success: confirm the action and its real effect (selection count, link copied, download started). Do not claim a file has been saved by the browser.
- Consequences: before sending an entered address to NYC Planning GeoSearch, explain the destination and allow cancellation. Share only permitted public filters or public school IDs; no private school-search text in share links. Do not claim that no server/provider logging occurs.
- Accessibility: use actual DOM reading order, clear button names, semantic headings, visible focus, appropriate status text, keyboard navigation and natural reflow. The owner's existing type scale is retained (48/38/28/16/12 CSS px). 12 px body text may be difficult for some users; a larger default body size and assistive-technology review need owner approval and real testing.
- Languages: existing brief Spanish, Simplified Chinese and Bengali guidance remains. Do not imply full localization; qualified human translation review is outstanding.

## Cross-page narrative
Overview: understand what exists and what Scholytics can and cannot tell you. Explorer: find schools and open records. Comparison: compare the same measures and dates, see unknowns, and change selections freely. Research & Methodology: verify the source, understand the proposed calculations and see pending review. Direct links support independent entry to any chapter; no forced sequence. No removed feature is restored by this guide.

## Editorial maintenance
For each proposed edit, check actual UI behavior, factual meaning, context, and the next action; review the rendering on narrow and wide screens. Keep source data and API contracts separate from display copy. Record changes and rerun the deployment, responsive and recovery tests. Validate representative assistive-technology tasks with people before public release. Never describe heuristic evaluation as human usability testing.
