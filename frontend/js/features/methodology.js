// #region 12 · METHODOLOGY & DATA SOURCES PAGE
// Research model, explanations, audit, calculator, governance and official source directory.

async function methodology() {
    let e = epoch;
    main.innerHTML = `<section class="wrap method-page">\
<div class="method-stage editorial-heading research-studio">\
<div class="landing-screen"><div class="heading stage-heading research-banner landing-hero landing-method" style="--landing-image:url('/assets/landing-method.webp')">\
<div class="research-intro landing-copy">\
<div class="eyebrow">RESEARCH FRAMEWORK</div>\
<h1>See how research works</h1>\
<h2 class="landing-headline">Check sources and methods.</h2>\
<p class="landing-lead"><strong>See where the information comes from.</strong> Follow our independent study as we link public records to schools, check coverage and document the methods.</p>\
<div class="landing-highlights"><div><h3>6 measures</h3><p>Research framework</p></div><div><h3>200 m</h3><p>Traffic study radius</p></div><div><h3>16 sources</h3><p>Dates and coverage</p></div></div>\
<section class="landing-context"><h3>Follow the sources</h3><p>Match school IDs, check which dates the records cover and identify missing information before combining records. Original publishers and source files are listed in the directory.</p></section><section class="landing-context"><h3>Explore the model</h3><p>Six indicators contribute to a proposed 100-point model. Use the illustrative calculator to understand the weights; missing measures prevent a composite score.</p></section><section class="landing-context"><h3>Know the limits</h3><p>The 200 m traffic radius measures proximity, not risk. Shared school sites, incomplete coverage and different reporting practices can affect interpretation.</p></section><p class="landing-note">Independent validation pending. No public safety ranking is approved.</p>\
<div class="research-banner-actions">\
<a class="button secondary" href="#method/source-summary">View source status</a>\
<a class="button secondary" href="#method/calculator-section">Explore the model</a>\
</div>\
</div>\
</div>\
</div>\
<article class="panel research-weights"><nav class="method-contents" aria-label="Methodology contents"><strong>Research guide</strong><div><a href="#method/research-questions">Purpose &amp; scope</a> <a href="#method/calculator-section">Scoring model</a> <a href="#method/indicator-guide">Indicators</a> <a href="#method/research-limitations">Limitations</a>${realMode()?'<a href="#method/evidence-coverage-title">Evidence coverage</a>':''}<a href="#method/data-pipeline-title">Data governance</a> <a href="#method/source-heading">Source directory</a></div></nav>\
<div class="research-section-head">\
<div>\
<div class="eyebrow">Weighting framework · Six proposed weights</div>\
<h2>Proposed measures and weights</h2>\
<p class="muted">These weights show how the proposed index is constructed. They are not validated measures of school performance.</p>\
</div>\
<div class="method-formula">\
<strong>6 indicators · 100 points</strong> \
<span>Research scores are provisional; no public safety ranking is approved.</span>\
</div>\
</div>\
<div class="editorial-weight-band" aria-hidden="true">${weights.map((w,i)=>`<span style="flex:${w}" data-weight-band="${i}"></span>`).join('')}</div>\
<div class="method-weights">${metrics.map((m, i) => `<div class="metric">\
<div>\
<span>${m}</span> \
<b>${weights[i]}%</b>\
</div>\
<div class="bar"><i style="width:${weights[i]}%"></i>\
</div>\
</div>`).join('')}</div>\
</article>\
<div class="feature-grid research-board">\
<article class="panel research-principles">\
<div class="eyebrow">Interpretation</div>\
<h2>How the proposed index works</h2><p class="section-purpose">The proposed index combines different kinds of records. These four ideas explain how to read it and why it is not a school safety rating.</p>\
<div class="research-principles-grid">\
<article>\
<h3>Normalization: a common scale</h3>\
<p>Higher adverse-measure indices mean fewer reported events, not proof of lower risk. Missing indicators suppress the composite.</p>\
</article>\
<article>\
<h3>Weighted evidence: each measure’s share</h3>\
<p>Six proposed measures form a weighted index. Exposure, normalization and reporting bias still need independent validation.</p>\
</article>\
<article>\
<h3>Geographic scope: distance from school</h3>\
<p>A 200 m buffer is proximity, not a route or cause. STEM is not scored.</p>\
</article>\
<article>\
<h3>Comparability: compare like with like</h3>\
<p>Compare matching periods, survey instruments and denominators.</p>\
</article>\
</div>\
<details open id="research-limitations">\
<summary>Reporting bias and validation</summary>\
<p>Incident reporting varies; survey response rates and instrument changes matter; traffic counts are not exposure-adjusted risk; cafeteria inspections can be shared across schools. No guarantee of safety.</p>\
</details>\
</article>\
</div>${realMode() ? '<div id="research-summary" class="snapshot-panel">Loading snapshot audit…</div>' : ''}</div>\
<div class="method-body research-documentation">\
<section class="panel" aria-labelledby="data-use-title"><h2 id="data-use-title">Privacy and responsible use</h2><p>You do not need an account. Your saved school IDs stay in this browser. We do not save search text or addresses in browser storage. If you agree to an address lookup, the address goes to NYC Planning. Street map images come from OpenStreetMap. Server log retention still needs review before release.</p><p>For official admissions and enrollment information, use <a href="https://www.myschools.nyc/" target="_blank" rel="noopener noreferrer">NYC MySchools</a>. Scholytics is independent and does not determine eligibility.</p></section>\
<section class="panel" aria-labelledby="research-questions"><div class="eyebrow">Purpose and scope</div><h2 id="research-questions">What the research can tell you</h2><div class="purpose-copy"><p>Site imagery is AI-generated illustration, not photographs of identified schools or actual conditions.</p><p>See which schools serve a grade and which nearby conditions are reported. Missing observations invite questions; they do not predict safety or school quality.</p></div><details open><summary>Exact research formulas and reporting periods</summary><div class="formula-text"><p>Five adverse measures use reverse midrank percentile: 100 × (1 − (average rank − 0.5) / n), using ascending ranks over available mapped schools. Ties share average rank. Guardian agreement retains its actual reported percentage. Filters do not recalculate percentiles.</p><p>Composite = (25 × child + 20 × incidents + 20 × cafeteria + 15 × traffic + 10 × environment + 10 × perceived safety) / 100. All six inputs must be present; otherwise the composite is withheld. This experimental composite is available only in local research mode.</p><p>Periods: collisions and pedestrians 2023-25; incidents 2024-25; cafeteria latest permit visit January 2025 to December 5, 2026; PM2.5 2024; guardian survey 2026. Guardian survey requires at least 10 responses and a 20% response rate, an exploratory research threshold.</p></div></details></section>\
${realMode()?'<section class="panel" aria-labelledby="evidence-coverage-title"><div class="eyebrow">Reproducible evidence</div><h2 id="evidence-coverage-title">Which schools have records, and where they come from</h2><p>Some records are available for more schools than others. These counts describe our historical dataset, not school quality or safety.</p><div id="evidence-coverage" role="region" aria-label="Evidence coverage statistics">Loading coverage information…</div></section>':''}\
<section class="panel family-language-guide" aria-labelledby="family-language-title"><h2 id="family-language-title">A guide for families</h2><p>Compare records from the same period. Missing information does not mean zero incidents. Check current details with the school.</p><details open lang="es"><summary>Guía breve en español</summary><p>Busque una escuela por nombre, código postal o dirección. Revise los datos históricos y compare las mismas medidas y los mismos períodos. Un dato faltante no significa que no hubo incidentes. Los colores y los índices no predicen la seguridad de su hijo ni constituyen una clasificación oficial. Confirme los requisitos de admisión, los programas y los servicios con la escuela o en <a href="https://www.myschools.nyc/" target="_blank" rel="noopener noreferrer">MySchools</a>.</p><p>Esta guía breve está en español; el resto de la interfaz y las fuentes originales están en inglés.</p></details></section>\
<div class="panel method-explain" id="calculator-section">\
<div class="eyebrow">Try the model</div>\
<h2>Explore the scoring model</h2>\
<p>Try changing the child pedestrian input from 80 to 100: its contribution rises from 20 to 25 points. The total rises by 5 points. These are illustrative values, not school scores.</p>\
<div class="calculator-workbench"><div class="calculator-inputs"><div id="calculator">${metrics.map((m, i) => `<label class="calc-row">\
<span>${esc(m)} · ${weights[i]}%</span>\
<input type="range" data-category="${i}" min="0" max="100" value="80" data-weight="${weights[i]}" aria-label="${esc(m)}"><output>80</output>\
</label>`).join('')}<div class="calc-total" aria-live="polite">\
<span>Illustrative weighted score</span> <strong id="calc-score">80.0 / 100</strong>\
</div>\
</div>\
<div class="calculator-controls"><button type="button" class="secondary" id="calculator-reset">Reset to 80</button><span>All inputs range from 0 to 100.</span></div>\
</div>\
<aside class="contribution-figure" aria-labelledby="contribution-title"><div class="eyebrow">Live arithmetic</div><h3 id="contribution-title">How each measure adds to the example score</h3><p>Each bar shows the points the example input contributes out of the maximum for that measure.</p><div id="contribution-bars">${metrics.map((m,i)=>`<div class="contribution-row"><div><span>${esc(m)}</span> <strong data-contribution-value="${i}">${(weights[i]*.8).toFixed(1)} / ${weights[i]}</strong></div><div class="contribution-track" aria-hidden="true"><i data-contribution-bar="${i}" style="width:80%"></i></div></div>`).join('')}</div><p class="contribution-note">Illustrative inputs only; not real school data.</p></aside>\
</div></div>\
<section class="panel indicator-section" aria-labelledby="indicator-guide">\
<div class="eyebrow">Measure by measure</div>\
<h2 id="indicator-guide">What each measure tells you</h2><p class="section-purpose">Read what is counted in each measure and what it cannot tell you. Use the original records to prepare questions for a school visit.</p><div class="indicator-directory">${metrics.map((m, i) => `<details open class="indicator-guide">\
<summary><b class="indicator-weight">${weights[i]}%</b> <span>${esc(m)}</span></summary>\
<p>${esc(metricDescriptions[i])}</p>\
</details>`).join('')}</div><p class="notice">These are proposed measures. No real school safety score is approved for publication. ${realMode() ? 'The bundled evidence has undergone internal integrity and sensitivity checks, not independent predictive or equity validation.' : 'Source-specific normalization remains unapproved.'}</p>\
<details open class="parent-evidence">\
<summary>\
<strong>For families: turn evidence into better questions</strong>\
</summary>\
<div class="parent-evidence-grid">\
<article>\
<h3>What can I learn?</h3>\
<p>Review reported school and neighborhood observations. Compare like with like, then identify questions to ask during a visit.</p>\
</article>\
<article>\
<h3>What can I not conclude?</h3>\
<p>Historical records cannot predict your child's safety. Missing information does not mean zero incidents. No public safety ranking is approved.</p>\
</article>\
<article>\
<h3>What should I do next?</h3>\
<p>Check reporting periods and sources. Confirm eligibility and programs, and ask schools how they support your child's needs.</p>\
</article>\
</div>\
</details>\
</section>\
<section class="panel method-governance" aria-labelledby="data-pipeline-title">\
<div class="eyebrow">From publisher to record</div>\
<h2 id="data-pipeline-title">Data governance and review</h2><p class="section-purpose">Follow the checks used to match school records and document gaps. Independent validation is still pending.</p>\
<div class="steps pipeline">\
<article class="step">\
<b>01</b>\
<h3>Collect records</h3>\
<p>Log publisher, period and row count.</p>\
</article>\
<article class="step">\
<b>02</b>\
<h3>Match schools</h3>\
<p>Match school IDs; flag shared sites.</p>\
</article>\
<article class="step">\
<b>03</b>\
<h3>Check the data</h3>\
<p>Review coverage, exposure and bias.</p>\
</article>\
</div>\
<details open>\
<summary>School identifiers and geographic calculations</summary>\
<p>Use the district-borough-number (DBN) and reporting year to match NYC school records. NYSED identifiers, building IDs and cafeteria permits require reviewed crosswalks. A 200-meter buffer is centered on a school location; overlapping buffers are not independent observations.</p>\
</details>\
<details open>\
<summary>Normalization and missing data</summary>\
<p>Each proposed indicator must be transformed to a 0-100 scale with documented direction, denominator and reference period. The source-specific transformations have not been validated. If any indicator is missing, the overall score is suppressed rather than treating missing data as zero.</p>\
</details>\
<details open>\
<summary>Reporting periods and update schedules</summary>\
<p>The proposed collision cohort covers 2023-2025. Other datasets have different release schedules. Use the publisher dates and record the actual snapshot date; there is no verified automated refresh schedule yet. The 2026 student survey uses a revised instrument and is not directly comparable with earlier years.</p>\
</details>\
<details open>\
<summary>STEM verification and responsible use</summary>\
<p>Confirm program name, eligible grades, type, reporting year and official school or directory source. Unknown is different from confirmed unavailable. STEM does not contribute to the score. Do not use a ranking alone to make admissions or safety decisions.</p>\
</details>\
</section>\
<section class="panel method-sources" aria-labelledby="source-heading">\
<div class="eyebrow">Trace the evidence</div>\
<h2 id="source-heading">Find original public records</h2>\
<p class="muted">Find the original publisher, reporting period and file links. Check these before using a reported figure; a listing alone does not establish acquisition or validation.</p>\
<div class="notice" id="source-summary" role="status">Checking acquisition receipts…</div>\
<div class="source-directory-caption">\
<span>Publisher records</span> \
<span>Search by publisher or measure.</span>\
</div>\
<details open class="source-directory"><summary>Browse publisher records</summary><div class="source-search-tools"><label for="source-query">Search by publisher or topic</label><input id="source-query" type="search" placeholder="Try traffic or school survey" maxlength="120"><button type="button" class="secondary small" data-clear-sources>Clear search</button><p id="source-match-count" role="status">Loading source inventory…</p></div><div class="source-scroll" id="sources" role="region" aria-label="Find original public records">Loading source inventory…</div></details>\
</section>\
<section class="panel research-practice"><div class="eyebrow">Research into practice</div><h2>Use evidence to ask better questions.</h2><p>Check periods and unknowns, then verify current details with the school. This is not a safety prediction or validated ranking.</p><div class="next-step-actions"><a class="button" href="#map">Explore schools</a> <a class="button secondary" href="#compare">Compare schools</a></div></section>\
</div>\
</section>`;
    try {
        let data = await api('sources');
        if (e !== epoch)
            return;
        if (realMode()) {
            try {
                const a = await api('research-summary');
                if (e !== epoch)
                    return;
                const v = a.audit;
                const coverageTarget=$('#evidence-coverage');
                if(coverageTarget && a.eda && a.snapshot){
                    const labels={child:'Child pedestrian records',incidents:'School incident records',cafeteria:'Cafeteria inspection records',traffic:'Traffic collision records',air:'Environmental records',perception:'Guardian safety survey'};
                    const total=a.eda.rows, fmt=n=>Number(n).toLocaleString(), pct=(n,d)=>d?((n/d)*100).toFixed(1)+'%':'Not available';
                    const groups=(data)=>Object.entries(data).map(([key,r])=>`<tr><th scope="row">${esc(key==='public'?'Traditional public':key==='charter'?'Charter':key==='private'?'Private':key)}</th><td>${fmt(r.schools)}</td><td>${fmt(r.complete)}</td><td>${pct(r.complete,r.schools)}</td></tr>`).join('');
                    coverageTarget.innerHTML=`<div class="coverage-measures"><h3>Reported measures</h3><div class="table-scroll" tabindex="0" role="region" aria-label="Measure reporting coverage"><table class="coverage-table"><thead><tr><th scope="col">Observation</th><th scope="col">Available</th><th scope="col">Missing</th><th scope="col">Reported share</th></tr></thead><tbody>${Object.entries(a.eda.distributions).map(([key,r])=>`<tr><th scope="row">${esc(labels[key]||key)}</th><td>${fmt(r.n)}</td><td>${fmt(r.missing)}</td><td>${pct(r.n,total)}</td></tr>`).join('')}</tbody></table></div></div><details open class="coverage-groups"><summary>Coverage by borough and school sector</summary><p>Complete means all six observations are available. It does not imply greater safety; different reporting and matching practices affect coverage.</p>${[['Borough',a.eda.coverage_by_borough],['Sector',a.eda.coverage_by_sector]].map(([label,data])=>`<h3>${label}</h3><div class="table-scroll" tabindex="0" role="region" aria-label="Coverage by ${label.toLowerCase()}"><table class="coverage-table"><thead><tr><th scope="col">${label}</th><th scope="col">Schools</th><th scope="col">All six reported</th><th scope="col">Reported share</th></tr></thead><tbody>${groups(data)}</tbody></table></div>`).join('')}<p>The single private-school record is a targeted supplement, not citywide private-sector representation.</p></details><details open class="coverage-receipt"><summary>Snapshot receipt and reproducibility</summary><p>Identity periods in the catalog:</p><ul>${a.snapshot.identity_periods.map(r=>`<li>${displayEsc(r.period)} · ${fmt(r.schools)} school records</li>`).join('')}</ul><p>Aggregate evidence file SHA-256 (verified by the serving backend):</p><code class="snapshot-digest">${esc(a.snapshot.evidence_sha256)}</code><p>Schema version ${esc(a.snapshot.schema_version)}. The digest identifies the frozen evidence file; it is not a digital signature or independent validation.</p><a class="button secondary" href="/api/research-summary" download="scholytics-research-summary.json">Download audit receipt (JSON)</a></details>`;
                    // Keep the receipt below the shorter measures table to avoid a blank grid cell.
                    coverageTarget.querySelector('.coverage-measures').append(coverageTarget.querySelector('.coverage-receipt'));
                }
                $('#research-summary').innerHTML = `<h3>Snapshot audit</h3>\
<div class="history-grid snapshot-counts">\
<div>\
<strong>${v.identity.catalog.toLocaleString()}</strong> <span>reconciled schools</span>\
</div>\
<div>\
<strong>${v.traffic.crashes.toLocaleString()}</strong> <span>crash records</span>\
</div>\
<div>\
<strong>${v.traffic.pedestrians.toLocaleString()}</strong> <span>pedestrian records</span>\
</div>\
</div>\
<details open>\
<summary>Snapshot validation and sensitivity</summary>\
<p>${v.spatial_check.independent_brute_force_checks} independent buffer cross-checks; ${v.spatial_check.mismatches} mismatches. ${v.traffic.invalid_crash_coordinates.toLocaleString()} crashes without usable coordinates and ${v.traffic.unknown_or_invalid_age.toLocaleString()} pedestrian records with unknown/invalid ages. Scores and rankings not approved.</p>${mode === 'research' && v.composite ? `<p>${v.composite.complete_cases} complete research composites. Equal weights change the composite by ${v.composite.equal_weight_sensitivity_mean_absolute_points} points on average; 100 m / 300 m buffer sensitivity is documented in the analytics report.</p>` : ''}</details>`;
            }
            catch {
                if (e === epoch && $('#research-summary')) {
                    $('#research-summary').innerHTML = '<p role="alert">We couldn’t load the research checks. <button type="button" class="secondary small" data-retry-research>Try again</button></p>';
                    if ($('#evidence-coverage')) $('#evidence-coverage').innerHTML = '<p role="alert">Coverage records could not load. <button type="button" class="secondary small" data-retry-research>Try again</button></p>';
                }
            }
        }
        const retrieved = data.sources.filter(s => s.status === 'downloaded; not normalized or verified' || s.snapshot_included).length;
        $('#source-summary').textContent = `${retrieved} of ${data.sources.length} source families ${realMode() ? 'are included in the verified build snapshot' : 'have acquisition receipts and files present'}. Data validation and approval of public scores are separate requirements.`;
        $('.source-directory > summary').textContent = `Browse all ${data.sources.length} publisher records`;
        // Display the identical build-time note once, while retaining every source-specific note.
        const sharedReceiptNote = 'Snapshot receipt and analysis were checked at build time; consult the reporting period.';
        const commonReceipt = data.sources.length > 0 && data.sources.every(s => (s.review_note || '').trim().endsWith(sharedReceiptNote));
        if (commonReceipt) $('#source-summary').append(' ' + sharedReceiptNote);
        const sourceReview = s => commonReceipt ? (s.review_note || '').trim().slice(0,-sharedReceiptNote.length).trim() : s.review_note;
        $('#sources').innerHTML = data.sources.map(s => `<article class="source">\
<div class="source-identity">\
<a href="${safeLink(s.url)}" target="_blank" rel="noopener noreferrer">${displayEsc(s.name)}</a> \
<span class="source-state">${esc(s.snapshot_included ? 'Bundled snapshot · reviewed in analysis' : sourceLabel(s.status))}</span></div><div class="source-description"><small>${displayEsc(s.role)}</small> ${realMode() ? sourcePeriodNote(s.id) : ''}${sourceReview(s) ? `<small>${displayEsc(sourceReview(s))}</small> ` : ''}${s.refresh_warning ? `<small>${displayEsc(s.refresh_warning)}</small>` : ''}</div><div class="source-files">${s.downloads ? `<details open>\
<summary>Publisher files</summary>${Object.entries(s.downloads).map(([name, url]) => `<p>\
<a href="${safeLink(url)}" target="_blank" rel="noopener noreferrer">${displayEsc(name.replaceAll('_', ' '))}</a>\
</p>`).join('')}</details>` : ''}</div>\
</article>`).join('');
        updateSourceFilter();
    }
    catch {
        if (e === epoch) {
            $('#sources').innerHTML = '<p role="alert">We couldn’t load the original source list. <button type="button" class="secondary small" data-retry-research>Try again</button></p>';
            $('#source-summary').textContent = 'Source status could not load.';
            if ($('#research-summary')) $('#research-summary').innerHTML = '<p role="alert">Research checks could not load. <button type="button" class="secondary small" data-retry-research>Try again</button></p>';
            if ($('#evidence-coverage')) $('#evidence-coverage').innerHTML = '<p role="alert">Coverage records could not load. <button type="button" class="secondary small" data-retry-research>Try again</button></p>';
        }
    }
}

// #endregion

