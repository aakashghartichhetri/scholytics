# Contributing

Work in a separate branch or copy. Preserve research inputs, source receipts, methodological limitations, publication restrictions, existing user changes, and legitimate regression coverage. Review the [architecture guide](docs/ARCHITECTURE.md) before changing source ownership, theme rules, external integrations or deployment settings. Consult [the methodology](docs/METHODOLOGY.md) before modifying research logic; material methodology changes need explicit team approval.

Edit the ordered sources in `frontend/` and rebuild generated assets. Keep the four-page navigation, approved mobile dock, keyboard access, reduced-motion behavior, and scientific interpretation intact. Run the development checks in [README.md](README.md) and relevant browser checks before sharing changes. Record any failed, blocked or unverified checks accurately. Store generated QA output in `artifacts/qa/` rather than committing historical screenshots and logs.

Keep changes small and reviewable. Document meaningful privacy, dependency, research and API changes. Do not weaken tests, publish unapproved rankings, or deploy without team authorization. Licensing decisions belong to the project team.

## Release checks

The GitHub workflow verifies the evidence snapshot, generated bundles, API contracts, browser journeys, communication consent and JavaScript syntax. Locally, install Python 3.13 dependencies from `requirements.txt` and `requirements-test.txt`, then run:

```sh
python -m scripts.verify_release
python -m scripts.build_web --check
python -m pytest -q tests/test_deployment.py
python -m scripts.communication_check
python -m scripts.browser_check
node --check web/assets/app.js
```

Keep raw research inputs and the private research archive outside this release tree. This release's checks do not certify a protected live deployment or public production readiness; see [VERIFICATION.md](docs/VERIFICATION.md).
