const $ = s => document.querySelector(s), main = $('#main'), dialog = $('#drawer');
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const displayText = value => String(value ?? '').replace(/[\u2013\u2014]/g, '-');
const displayEsc = value => esc(displayText(value));
const metrics = [
    'Child pedestrian safety',
    'School violence & bullying',
    'Cafeteria health & sanitation',
    'General traffic safety',
    'Environmental conditions',
    'Perceived school safety'
], weights = [25, 20, 20, 15, 10, 10];
const metricDescriptions = [
    'Reported child pedestrian injuries and fatalities near a school; age and collision linkage must be verified.',
    'Reported school incidents and bullying; enrollment, definitions and reporting practices must be reviewed.',
    'Cafeteria inspection evidence; shared facilities and repeat inspection records require reconciliation.',
    'Reported traffic collisions near schools; counts are not adjusted for pedestrian or vehicle exposure.',
    'Area-level environmental indicators such as air quality; these do not measure a student’s individual exposure.',
    'Responses to school safety survey questions; compare only compatible survey instruments and populations.'
];
const programs = [
    'Computer science',
    'Scratch',
    'Python',
    'Robotics',
    'LEGO robotics',
    'Engineering design',
    'Science lab',
    'Environmental science',
    'Advanced mathematics',
    'Algebra I',
    'Game development',
    'STEM club',
    'Science fair',
    'After-school STEM'
];
const bands = [
    [85, '#19623c', '85-100 higher relative index'],
    [70, '#39793e', '70-<85 higher relative index'],
    [55, '#836600', '55-<70 middle relative index'],
    [40, '#a34b12', '40-<55 lower relative index'],
    [0, '#b22730', '0-<40 lower relative index']
];
const color = v => !Number.isFinite(v) || v < 0 || v > 100 ? '#666' : (bands.find(b => v >= b[0])?.[1] || '#555');
const val = v => v == null ? 'N/A' : esc(v);
const grade = v => v === 0 ? 'K' : String(v);
const range = s => displayEsc(s.grade_label || `${grade(s.grade_min)}-${grade(s.grade_max)}`);
let homeStemFocus = false;
let catalogTotal = 0;
let mode = 'unknown', chosen = [], filters = {}, all = [], geo = null, zoom = 1, pan = [0, 0], showBuffers = false, epoch = 0;
let timer, detailEpoch = 0, requestEpoch = 0, previousPage = 'home';
// Continuous page photography; the existing four assignments are authoritative.
const pageScenes = Object.freeze({home:'/assets/landing-home.webp',map:'/assets/landing-map.webp',compare:'/assets/landing-compare.webp',method:'/assets/landing-method.webp'});
const routes = ['home', 'map', 'compare', 'method'];
// Request the current photograph; embedded test images do not need a version parameter.
const comparisonPhoto = '/assets/comparison-family.jpg';
const comparisonPhotoURL = comparisonPhoto.startsWith('data:') ? comparisonPhoto : comparisonPhoto + '?v=compare-hd-5';
const realMode = () => mode === 'research' || mode === 'evidence';
let layerRequest = null;
let mapLayer = '', mapMeasure = '', mapRecords = [], relatedRecords = [], zipGeometry = null, layerGeometry = null, layerEpoch = 0, addressCandidates = [], activeOrigin = null;
const mapMeasures = {
    research: 'Research index (local only)',
    incidents: 'Reported incident categories per 100 enrolled (2024-25)',
    traffic: 'Crashes within 200 m (2023-25)',
    child: 'Injured/killed pedestrians under 18 (200 m, 2023-25)',
    cafeteria: 'Coded violations per latest permit visit (shared lot)',
    air: 'PM2.5 community district (2024, µg/m³)',
    survey: 'Guardian safety agreement (2026, %)'
};
const plotted = () => realMode() ? mapRecords : all;
const layerChoices = {
    'school_district_boundaries.geojson': 'School districts',
    'elementary_school_zones_2024_2025.geojson': 'Elementary zones (2024-25)',
    'middle_school_zones_2024_2025.geojson': 'Middle zones (2024-25)',
    'zip_code_boundaries.geojson': 'ZIP areas',
    'neighborhood_boundaries.geojson': 'Neighborhoods',
    'traffic_grid.geojson': 'Reported crash density (2023-25)'
};
const present = x => x !== null && x !== undefined && (typeof x !== 'string' || x.trim() !== '') && (typeof x !== 'number' || Number.isFinite(x));
const countVal = x => present(x) ? displayEsc(x) : 'Not reported';
const hasProgram = (s, p) => realMode() ? !!s.program_evidence?.[p] : s.programs?.[p] === 'available';
const sectorName = s => ({ public: 'Public', charter: 'Public charter', private: 'Private', 'early-childhood': 'Early childhood' }[s.sector] || 'Public');
const displayBand = v => v == null ? 'Insufficient evidence' : v >= 85 ? '85-100 · higher relative index' : v >= 70 ? '70-<85 · higher relative index' : v >= 55 ? '55-<70 · middle relative index' : v >= 40 ? '40-<55 · lower relative index' : '0-<40 · lower relative index';
const mapIndex = s => mapMeasure === 'research' ? s.research_index : s.map_indices?.[mapMeasure];
const listIndex = s => s.display_index !== undefined ? s.display_index : (mode === 'research' ? s.research?.composite : s.map_indices?.traffic);
const indexLegend = () => !mapMeasure ? '<span class="legend-note">Each marker is a school. Numbered circles group schools. Choose a type of record to see its relative index or reported percentage.</span>' : `<span class="legend-note"><strong>${esc(mapMeasures[mapMeasure] || 'Evidence measure')}</strong> · ${mapMeasure === 'survey' ? 'reported agreement, 0-100%' : 'relative index, 0-100'}</span>` + bands.map(b => `<span><i class="dot" style="background:${b[1]}"></i>${b[0] === 85 ? '85-100' : b[0] === 70 ? '70-<85' : b[0] === 55 ? '55-<70' : b[0] === 40 ? '40-<55' : '0-<40'}</span>`).join('') + '<span><i class="dot" style="background:#666"></i>Missing</span> <span class="legend-note">' + (mapMeasure === 'survey' ? 'Share of responding guardians who agreed, not a prediction of safety.' : 'Relative index (0–100) for this measure only, not a school rating or safety prediction.') + ' Numbered circles count schools.</span>';
const measureOptions = () => Object.entries(mapMeasures).filter(([k]) => k !== 'research' || mode === 'research');
function updateCount() {
    const c = $('#count');
    if (c) {
        c.textContent = chosen.length;
        c.hidden = !chosen.length;
        const mapCount = $('#map-shortlist-count');
        if (mapCount) mapCount.textContent = `${chosen.length} of 4 selected`;
    }
}
const coverage = s => s.research?.coverage ?? s.observed_coverage ?? (s.evidence ? observedCount(s) : s.coverage);

// #endregion

function dataModeLabel() { return mode === 'demo' ? 'Fictional demonstration' : mode === 'research' ? 'Local exploratory research' : mode === 'evidence' ? 'Source-linked evidence' : 'Reviewed identities'; }
// #region 02 · SHARED UTILITIES & ACCESSIBILITY
// Pagination, motion preferences, source status and safe links.

let pageOffset = 0;
let pageSize = 250;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('less-motion');
const sourceLabel = v => ({ 'bundled snapshot': 'Bundled · integrity checked', 'download failed': 'Retrieval unsuccessful', 'manual download required': 'Manual retrieval required', 'downloaded; not normalized or verified': 'Retrieved; validation pending', 'not downloaded': 'Not retrieved', 'acquisition manifest invalid': 'Manifest needs repair', 'invalid acquisition receipt': 'Invalid receipt', 'incomplete acquisition receipt': 'Incomplete receipt', 'downloaded file missing or unavailable': 'Source file missing', 'downloaded file checksum mismatch': 'Checksum mismatch', 'downloaded file unreadable': 'Source file unreadable' }[v] || 'Status unavailable');
const programLabel = v => ({ available: 'Available (demo)', unavailable: 'Not offered (demo)', unknown: 'Not verified' }[v] || 'Not verified');
const safeLink = u => {
    try {
        const a = new URL(u);
        return a.protocol === 'https:' ? esc(a.href) : '#';
    }
    catch {
        return '#';
    }
};
function motion(el, frames, options) {
    if (!reduced() && el?.animate)
        el.animate(frames, options);
}

// #endregion

// #region 03 · HEADER & RESPONSIVE NAVIGATION
// Desktop links remain unchanged; the mobile dock is a separate fixed landmark.
const masthead = document.querySelector('header');
function setupNavigation() {
    const nav = masthead.querySelector('nav');
    const dock = document.querySelector('.mobile-dock');
    if (!nav || !dock) return;
    nav.id = 'main-navigation';
    // Retain the desktop text wrapper and count layout from the previous release.
    for (const link of nav.querySelectorAll('a')) {
        const count = link.querySelector('b');
        const title = link.firstChild.textContent.trim();
        const copy = document.createElement('span');
        copy.className = 'nav-destination-copy';
        const label = document.createElement('span');
        label.className = 'nav-destination-title';
        label.textContent = title;
        copy.append(label);
        link.replaceChildren(copy);
        if (count) link.append(count);
    }
    const compact = matchMedia('(max-width: 900px)');
    let lastFocusedNavigationLink = null;
    document.addEventListener('focusin', event => {
        const target = event.target;
        const link = target instanceof Element ? target.closest('a') : null;
        if (link && (nav.contains(link) || dock.contains(link))) {
            lastFocusedNavigationLink = link;
        } else if (target !== document.body) {
            lastFocusedNavigationLink = null;
        }
    });
    // Transfer keyboard focus when a viewport resize swaps navigation landmarks.
    function syncNavigation() {
        const from = compact.matches ? nav : dock;
        const to = compact.matches ? dock : nav;
        const focused = document.activeElement;
        const sourceLink = from.contains(focused)
            ? focused.closest('a')
            : focused === document.body && from.contains(lastFocusedNavigationLink)
                ? lastFocusedNavigationLink
                : null;
        if (sourceLink) {
            const href = sourceLink.getAttribute('href');
            ([...to.querySelectorAll('a')].find(a => a.getAttribute('href') === href) || to.querySelector('a[aria-current=page]') || to.querySelector('a'))?.focus({preventScroll:true});
        }
    }
    if (compact.addEventListener) compact.addEventListener('change', syncNavigation);
    else compact.addListener(syncNavigation);
    dock.addEventListener('click', e => {
        if (e.target.closest('a') && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
            // Focus the page, not a link in the previously viewed section.
            main.focus({preventScroll:true});
        }
    });
}
setupNavigation();
function syncMasthead() {
    document.documentElement.style.setProperty('--masthead-height', masthead.getBoundingClientRect().height + 'px');
}
syncMasthead();
if (window.ResizeObserver)
    new ResizeObserver(syncMasthead).observe(masthead);
else
    window.addEventListener('resize', syncMasthead);
function enhance() {}

// Approved brand is static and identical on every route.
// #region 04 · SHARED SCHOOL & SEARCH HELPERS
// Saved comparison selections, API requests, grade labels and buttons.

function tryReadShortlist(){try{return localStorage.getItem('scholytics-compare-v1');}catch{return null;}}
function persistShortlist(){try{sessionStorage.setItem('scholytics-compare',JSON.stringify(chosen));}catch{} try{localStorage.setItem('scholytics-compare-v1',JSON.stringify(chosen));}catch{}}
try {
    chosen = JSON.parse((tryReadShortlist() || sessionStorage.getItem('scholytics-compare') || sessionStorage.getItem('gravity-compare')) || '[]');
    if (!Array.isArray(chosen))
        chosen = [];
    chosen = [...new Set(chosen.filter(v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v)))].slice(0, 4);
}
catch {
    chosen = [];
}
function toast(t) {
    $('#toast').textContent = t;
    clearTimeout(timer);
    timer = setTimeout(() => $('#toast').textContent = '', 3200);
}
async function requestJSON(path, signal, timeout=15000) {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), timeout);
    const abort = () => controller.abort();
    if(signal?.aborted) controller.abort(); else signal?.addEventListener('abort',abort,{once:true});
    try {
        const r = await fetch(path, {signal:controller.signal});
        if (!r.ok) throw Error(`Request failed (${r.status})`);
        return await r.json();
    } finally { clearTimeout(deadline); signal?.removeEventListener('abort',abort); }
}
function api(path, signal) { return requestJSON('/api/' + path, signal); }
function score(s) {
    if (realMode()) {
        if (s.display_measure === 'name')
            return `<span class="evidence-count">\
<b>${coverage(s)}/6</b> \
<small>evidence</small>\
</span>`;
        const v = listIndex(s);
        const what = s.display_measure === 'name' ? 'Evidence' : (s.display_measure === 'research' || (!s.display_measure && mode === 'research')) ? 'Research index' : (s.display_measure === 'survey' ? 'Survey %' : 'Relative index');
        return `<span class="evidence-count index-badge" style="--index-color:${color(v)}" aria-label="${esc(mapMeasures[s.display_measure] || what)}; ${esc(what)} ${v == null ? 'unavailable' : v}; ${coverage(s)} of six evidence measures">\
<small>${esc(what)}</small> \
<b>${v == null ? 'N/A' : Number(v).toFixed(1)}</b> \
<small>${coverage(s)}/6 evidence</small>\
</span>`;
    }
    return `<span class="score" style="color:${color(s.score)}" aria-label="${s.score == null ? 'No score' : s.score + ' out of 100'}, ${displayEsc(s.band)}">${val(s.score)}<small>${s.score == null ? ' N/A' : ' /100'}</small>\
</span>`;
}
const opt = (v, l, selected) => `<option value="${esc(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${displayEsc(l)}</option>`;
const grades = v => opt('', 'Any grade', v) + Array.from({ length: 9 }, (_, i) => opt(i, i ? 'Grade ' + i : 'Kindergarten', v)).join('');
const go = p => {
    if (location.hash === '#' + p)
        render();
    else
        location.hash = p;
};
const label = (s) => `${realMode() ? esc(sectorName(s)) + ' · ' : ''}${displayEsc(s.borough)} · District ${esc(s.district || 'unknown')} · ${range(s)}`;
function add(id) {
    if (chosen.includes(id)) {
        chosen = chosen.filter(x => x !== id);
        toast(`School removed. ${chosen.length} of 4 selected.`);
    }
    else if (chosen.length === 4) {
        toast('Compare up to four schools. Remove one first.');
        return;
    }
    else {
        chosen.push(id);
        toast(`School added. ${chosen.length} of 4 selected.${chosen.length===1?' Add one more to compare.':''}`);
    }
    try {
        persistShortlist();
    }
    catch { }
    ;
    updateCount();
    document.querySelectorAll('[data-add]').forEach(b => {
        b.textContent = chosen.includes(b.dataset.add) ? 'Remove from comparison' : 'Add to comparison';
        b.setAttribute('aria-pressed', String(chosen.includes(b.dataset.add)));
    });
}
function compareButton(s) {
    return `<button class="secondary small" data-add="${esc(s.id)}" aria-pressed="${chosen.includes(s.id)}">${chosen.includes(s.id) ? 'Remove from comparison' : 'Add to comparison'}</button>`;
}

// #endregion

// Public aggregate fallback derived from the checksum-verified bundled snapshot; never used in demo mode.
const frozenAggregates = {"quality": {"mapped": 1394, "unmapped": 42, "complete": 1076, "coverage": {"child": 1394, "incidents": 1381, "cafeteria": 1165, "traffic": 1394, "air": 1393, "survey": 1214}, "source_families": 16, "traffic_period": "2023–2025", "snapshot_sha256": "c739b4d10baba18425d9fa979da989f2890db473f528e9857a6f4afa9aef8e2b"}, "traffic": {"crashes": 273484, "pedestrians": 30142}};
// Reference-derived cinematic educational landing. All links enter the four approved screens.
const homeIcon = (kind) => `<svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({map:'<path d="m3 6 9-3 8 3 9-3v23l-9 3-8-3-9 3zM12 3v23M20 6v23"/><circle cx="20" cy="15" r="3"/>',school:'<path d="M4 28V12l12-8 12 8v16M1 28h30M13 28v-8h6v8M9 14v3m14-3v3"/>',compare:'<path d="M3 28h26M6 24v-9h5v9m3 0V5h5v19m3 0V11h5v13"/>',source:'<path d="M8 3h13l6 6v20H8zM21 3v7h6M12 15h11M12 20h11M12 25h7"/>',collision:'<path d="M5 15l3-7h16l3 7M4 15h24v10H4zM7 25v3m18-3v3M8 19h3m10 0h3M16 15v-4"/>',radius:'<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="6"/><circle cx="16" cy="16" r="1.5"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4"/>',pedestrian:'<circle cx="17" cy="5" r="3"/><path d="m16 10-5 7-5 2m10-9 5 7 5 1m-10-6-2 9-5 8m5-8 7 8"/>',people:'<circle cx="16" cy="9" r="5"/><path d="M6 27v-4a10 10 0 0 1 20 0v4M3 8a4 4 0 0 1 5-4m21 4a4 4 0 0 0-5-4"/>'})[kind] || ''}</svg>`;
function home() {
    const caps=[['map','Find schools nearby','Find schools serving your child’s grade and review nearby records.','map','Find schools'],['school','Review school records','Open a school record to see what was reported, when and what is missing.','map','Find schools'],['compare','Compare school records','Compare two to four schools using the same measures and periods.','compare','Compare schools'],['source','Check the sources','Verify the publisher, reporting period and limits before drawing conclusions.','method','Review sources']];
    const themes=[['/assets/case-pedestrian.webp','Pedestrian conditions','child','Reported youth pedestrian injuries and fatalities.'],['/assets/case-school.webp','School environment','incidents','Types of incidents schools reported.'],['/assets/case-traffic.webp','Traffic conditions','traffic','Past traffic crashes within 200 meters of schools.'],['/assets/case-family.webp','Perceived school safety','survey','How responding parents and guardians answered safety questions.'],['/assets/school-campus.webp','Cafeteria inspections','cafeteria','Reported inspection violations. Some schools share cafeterias.'],['/assets/city-learning.webp','Environmental conditions','air','Fine particles in the surrounding air (PM2.5), not a child’s personal exposure.']];
    const stages=[['Discover','Search by name, ZIP code or borough.','map'],['Explore','Read school and neighborhood records.','map'],['Understand','Check dates, sources and missing information.','method'],['Compare','Read records side by side.','compare'],['Verify','Confirm current details with schools.','compare']];
    const visitQuestions=Object.fromEntries(evidenceMeasures({}).map(m=>[m.key,m.question]));
    main.innerHTML=`<div class="landing-screen home-screen"><section class="cin-hero landing-hero landing-home" style="--landing-image:url('/assets/landing-home.webp')"><div class="cin-hero-inner"><div class="cin-hero-copy landing-copy"><div class="cin-tag"><span class="landing-wide-copy">INDEPENDENT NYC SCHOOL RESEARCH</span><span class="landing-phone-copy">NYC SCHOOL RESEARCH</span></div><h1>Make informed school choices</h1><h2 class="landing-headline">Find schools. Compare records.</h2>${mode==='demo'?'<p class="landing-lead">Explore fictional demonstration records and practice school comparisons.</p><div class="landing-highlights"><div><h3>Explore</h3><p>Demonstration school records</p></div><div><h3>Compare</h3><p>Sample school evidence</p></div><div><h3>Understand</h3><p>Research methods</p></div></div><p class="landing-note">Demonstration data only; not real school evidence.</p>':'<p class="landing-lead"><strong>Start with your child’s grade and location.</strong> Scholytics brings school and neighborhood records together to help you find and compare schools.</p><div class="landing-highlights"><div><h3>1,394</h3><p>Mapped schools</p></div><div><h3>6 measures</h3><p>Types of records</p></div><div><h3>16 sources</h3><p>Groups of public sources</p></div></div><section class="landing-context"><h3>What you can learn</h3><p>Review child pedestrian injuries and deaths, school incidents, traffic crashes, family safety surveys, cafeteria inspections and local air quality.</p></section><section class="landing-context"><h3>Know what is covered</h3><p><strong>273,484 collision records and 30,142 pedestrian records</strong> from 2023–2025. All six measures are available for 1,076 of 1,394 mapped schools. Most private schools are not covered.</p></section><section class="landing-context"><h3>Choose what to explore</h3><p>Find schools for your child’s grade, compare records, then check current admission rules and programs with the school.</p></section><p class="landing-note">Historical records do not predict safety or determine school quality.</p>'}<div class="action-row"><a class="button" href="#map">Find schools</a> <a class="button secondary" href="#compare">Compare schools</a></div></div></div></section>
<section class="cin-section capabilities panel home-capabilities"><div class="cap-intro"><div class="cap-heading"><div class="eyebrow">Built around evidence</div><h2>Find the information your family needs</h2></div><p>Choose a task to get started.</p><a class="button secondary" href="#method">Read our research methods</a></div><div class="cap-cards">${caps.map(([icon,title,desc,route,action])=>`<article class="cap-card"><div class="cap-card-heading">${homeIcon(icon)}<h3>${title}</h3></div><p>${desc}</p><a href="#${route}">${action}</a></article>`).join('')}</div></section>

<section class="cin-section themes"><div class="section-line"><h2>Six research measures</h2><a href="#method/indicator-guide">Read measure definitions</a></div><p class="section-purpose">Choose a topic to view the records on the map. Each question helps you check current conditions with the school.</p><div class="theme-grid">${themes.map(([file,title,key,desc])=>`<a class="theme-card" href="#map/measure/${key}"><img src="${file}" alt="" loading="lazy" decoding="async" width="824" height="464"><div><h3>${title}</h3><p>${desc}</p><p class="measure-question"><strong>Ask:</strong> ${esc(visitQuestions[key])}</p><span class="measure-action">Explore records</span></div></a>`).join('')}</div></section>
<section class="cin-section process"><h2>Find, compare and check</h2><p class="section-purpose">Start with your child’s grade and location. Save schools, check the records, and confirm details before applying.</p><div class="process-line">${stages.map(([title,desc,route])=>`<a href="#${route}"><span class="process-node" aria-hidden="true"></span><h3>${title}</h3><p>${desc}</p></a>`).join('')}</div></section>
</div>`;
    // Put the six research measures directly after the landing section.
    const screen = main.querySelector('.home-screen');
    screen.querySelector('.landing-hero').after(screen.querySelector('.themes'));
}
// #region 06 · HOME PAGE - NEIGHBORHOOD PREVIEW
// Borough selector, preview map and featured school records.

let homeReq = 0, homeMapObserver, previewState = null;
const boroughCenters = {
    Brooklyn: [-73.953, 40.655],
    Manhattan: [-73.972, 40.778],
    Queens: [-73.825, 40.735],
    Bronx: [-73.869, 40.849],
    'Staten Island': [-74.15, 40.58]
};
function boroughMap(borough, schools = [], showStreets = true) {
    previewState = { borough, schools, showStreets };
    const el = $('#home-map-preview');
    if (!el)
        return;
    const [cx, cy] = project(...boroughCenters[borough]);
    const ratio = Math.max(1, Math.min(2.6, el.clientWidth / Math.max(1, el.clientHeight)));
    const w = 440, h = w / ratio, x = cx - w / 2, y = cy - h / 2;
    const outlines = (geo?.boroughs || []).map(b => `<path d="${b.rings.map(r => r.map((p, i) => {
        const [a, b] = project(...p);
        return `${i ? 'L' : 'M'}${a.toFixed(2)} ${b.toFixed(2)}`;
    }).join(' ') + 'Z').join(' ')}" fill="var(--ch-gray)" fill-rule="evenodd" stroke="var(--ch-border-strong)" stroke-width="1"/>`).join('');
    el.innerHTML = `<svg viewBox="${x} ${y} ${w} ${h}" role="group" aria-label="${esc(borough)} map and school locations"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--ch-blue-soft)"/>${outlines}<g class="street-tiles">${showStreets ? tileMarkup(x, y, w, h, 2) : ''}</g>${schools.map(s => {
        const [a, b] = project(s.lon, s.lat);
        return `<g class="marker" role="button" tabindex="0" data-featured="${esc(s.id)}" aria-label="Find ${displayEsc(s.name)} on map"><circle cx="${a}" cy="${b}" r="8" fill="${mode === 'evidence' ? 'var(--ch-blue-strong)' : realMode() ? color(listIndex(s)) : color(s.score)}" stroke="white" stroke-width="1.5"/>${mode === 'evidence' ? `<circle cx="${a}" cy="${b}" r="2.7" fill="white" pointer-events="none"/>` : `<text x="${a}" y="${b + 2.5}" text-anchor="middle" font-size="6.5" class="map-marker-label" fill="white" pointer-events="none">${realMode() ? (listIndex(s) == null ? '?' : Math.round(listIndex(s))) : s.score == null ? '?' : Math.round(s.score)}</text>`}\
</g>`;
    }).join('')}</svg>\
<div class="preview-map-label">\
<b>${esc(borough)}</b> \
<span id="home-basemap-status" role="status">${streetEnabled && showStreets ? 'Loading streets…' : 'Offline geographic preview'}</span>\
</div>\
<div class="preview-map-credit">\
<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>\
</div>`;
    watchTiles(el, $('#home-basemap-status'), 'Street map');
}
async function homePreview(borough) {
    const e = epoch, req = ++homeReq;
    const el = $('#home-map-preview');
    if (!el)
        return;
    homeMapObserver?.disconnect();
    $('#featured-title').textContent = borough + ' school preview';
    $('#featured-schools').textContent = 'Loading school preview…';
    document.querySelectorAll('[data-home-borough]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.homeBorough === borough)));
    let schools = [];
    let visible = false;
    const paint = () => {
        if (e === epoch && req === homeReq)
            boroughMap(borough, schools, visible);
    };
    if (window.IntersectionObserver) {
        homeMapObserver = new IntersectionObserver(entries => {
            if (entries.some(x => x.isIntersecting)) {
                visible = true;
                homeMapObserver.disconnect();
                paint();
            }
        }, { threshold: .01 });
        homeMapObserver.observe(el);
    }
    else {
        visible = true;
        paint();
    }
    try {
        const data = await api('schools?' + new URLSearchParams({ borough, limit: realMode() ? '2' : '3', ...(mode === 'evidence' ? {sort:'name'} : {}) }));
        if (e !== epoch || req !== homeReq)
            return;
        schools = data.schools;
        $('#featured-schools').innerHTML = schools.length ? schools.map(r => `<article class="featured-school">\
<div>\
<b>${displayEsc(r.name)}</b>\
<p class="muted">${label(r)}</p>\
<button class="secondary small" data-featured="${esc(r.id)}">Find on map</button>\
</div>${score(r)}</article>`).join('') : '<p class="notice">No reviewed records available for this borough.</p>';
        paint();
    }
    catch {
        if (e === epoch && req === homeReq)
            $('#featured-schools').textContent = 'School preview could not load. Choose a borough to try again.';
    }
}

// #endregion

// #region 07 · EXPLORE MAP PAGE
// School result cards, heading, filters, map controls, guidance and search results.

// Applied filters stay visible even when advanced filters are collapsed.
function appliedFilters() {
    const names = { q: 'Search', grade: 'Grade', borough: 'Borough', district: 'District', minimum: 'Minimum score', stem: 'STEM', sector: 'School type', grade_range: 'Grade range' };
    const chips = Object.entries(names).filter(([key]) => filters[key] != null && String(filters[key]) !== '').map(([key, title]) => {
        const value = key === 'grade' ? grade(Number(filters[key])) : key === 'sector' ? sectorName({sector: filters[key]}) : filters[key];
        return `<button type="button" class="filter-chip" data-clear-filter="${key}" aria-label="Remove ${esc(title)} filter"><span>${esc(title)}: ${esc(value)}</span><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>`;
    });
    if (filters.lat && filters.lon && filters.radius) chips.push('<button type="button" class="filter-chip" data-clear-filter="proximity" aria-label="Remove proximity filter">Nearby search <span aria-hidden="true">×</span></button>');
    return chips.length ? `<div class="applied-filters" role="group" aria-label="Applied filters">${chips.join('')}</div>` : '';
}
function listCard(s) {
    // Use the authoritative per-measure field; composite research remains restricted.
    const index = listIndex(s);
    const showIndex = realMode() && s.display_measure !== 'name' && (s.display_measure !== 'research' || mode === 'research');
    const indexLabel = s.display_measure === 'research' ? 'Research index' : s.display_measure === 'survey' ? 'Survey %' : 'Relative index';
    return `<article class="school" data-school-id="${esc(s.id)}">
<div class="school-identity"><div class="school-title"><button data-detail="${esc(s.id)}">${s.research_rank ? '#' + s.research_rank + ' · ' : s.rank ? '#' + s.rank + ' · ' : ''}${displayEsc(s.name)}</button></div>
<p class="muted">${label(s)}</p>${realMode() ? `<p class="school-address">${displayEsc(s.address || 'Address unavailable')} · ${esc(s.zip)}</p>` : ''}<p class="muted">${realMode() ? 'Records with source information' : displayEsc(s.band) + ' · ' + s.coverage + '/6 indicators'}</p>${realMode() && s.program_mentions?.length ? `<p class="mention-line">${esc(s.program_mentions.slice(0, 3).join(' · '))} <small>directory mentions</small></p>` : ''}</div>
<div class="school-evidence">${realMode() ? `${showIndex ? `<div class="school-evidence-item"><span>${esc(indexLabel)}:</span> <b>${index == null ? 'Not reported' : Number(index).toFixed(1)}</b></div>` : ''}<div class="school-evidence-item"><span>Measures reported:</span> <b>${coverage(s)}/6</b></div>` : score(s)}</div>
<div class="school-actions">${compareButton(s)}<button class="secondary small" data-detail="${esc(s.id)}">View record</button>${Number.isFinite(s.lat) && Number.isFinite(s.lon) ? `<button type="button" class="secondary small" data-locate-school="${esc(s.id)}">Show on map</button>` : ''}</div></article>`;
}
let restoreMapCamera = false, mapWorkspaceView = 'both', mapListRequest = null, suggestionRequest = null, suggestionTimer, mapPanelWidth = 28, layersExpanded = true;

function setupMapSuggestions(){
    const field=$('#filters [name=q]'), box=$('#map-suggestions'), status=$('#map-suggestion-status');
    if(!field||!box||!status)return;
    function dismiss(){
        clearTimeout(suggestionTimer);suggestionRequest?.abort();
        box.hidden=true;status.textContent='';
    }
    function announce(text){status.textContent=text;}
    function options(){return [...box.querySelectorAll('button[data-suggest-school]')];}
    field.addEventListener('input',()=>{
        dismiss();box.replaceChildren();
        const q=field.value.trim();if(q.length<3)return;
        suggestionTimer=setTimeout(async()=>{
            const controller=new AbortController();suggestionRequest=controller;
            try{
                const r=await api('schools?'+new URLSearchParams({q,limit:'5',sort:'name'}),controller.signal);
                if(controller.signal.aborted||!box.isConnected||field.value.trim()!==q)return;
                if(!r.schools?.length){box.innerHTML='<p>No suggestions match yet. Try a shorter name or choose Apply filters.</p>';box.hidden=false;announce('No matching school suggestions.');return;}
                box.innerHTML=r.schools.map(s=>`<button type="button" data-suggest-school="${esc(s.id)}">${displayEsc(s.name)} · ${esc(s.borough)}</button>`).join('');box.hidden=false;
                announce(`${r.schools.length} school suggestions available. Press Down Arrow to review.`);
            }catch{if(!controller.signal.aborted&&box.isConnected){box.innerHTML='<p>Suggestions could not load. You can still choose Apply filters to search.</p>';box.hidden=false;announce('School suggestions unavailable.');}}
        },250);
    });
    box.addEventListener('click',e=>{const button=e.target.closest('[data-suggest-school]');if(button){dismiss();field.focus({preventScroll:true});detail(button.dataset.suggestSchool);}});
    field.addEventListener('keydown',e=>{
        if(e.key==='Escape'){dismiss();return;}
        if(e.key==='ArrowDown'&&!box.hidden&&options().length){e.preventDefault();options()[0].focus();}
    });
    box.addEventListener('keydown',e=>{
        const buttons=options(), index=buttons.indexOf(document.activeElement);
        if(e.key==='Escape'){e.preventDefault();dismiss();field.focus();return;}
        if(index<0||!['ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();
        if(e.key==='ArrowUp'&&index===0)field.focus();
        else buttons[Math.max(0,Math.min(buttons.length-1,index+(e.key==='ArrowDown'?1:-1)))].focus();
    });
    // Close on focus leaving the entire input/suggestions region, not when moving between them.
    field.closest('.map-search-control').addEventListener('focusout',e=>{
        if(e.relatedTarget&&!field.closest('.map-search-control').contains(e.relatedTarget))dismiss();
        else if(!e.relatedTarget)setTimeout(()=>{if(box.isConnected&&!field.closest('.map-search-control').contains(document.activeElement))dismiss();},0);
    });
}

function currentMapBounds(){
    const svg=$('#map-svg');if(!svg)return null;
    const v=svg.viewBox.baseVal;
    const coord=(x,y)=>{const mx=origin[0]+(x-400)/2,my=origin[1]+(y-400)/2;return [Math.max(-180,Math.min(180,mx/world*360-180)),Math.max(-85.0511,Math.min(85.0511,Math.atan(Math.sinh(Math.PI*(1-2*my/world)))*180/Math.PI))];};
    const [west,north]=coord(v.x,v.y),[east,south]=coord(v.x+v.width,v.y+v.height);
    if(!(west<east&&south<north))return null;
    return [west,south,east,north].map(x=>x.toFixed(6)).join(',');
}
function applyViewportResults(){
    const button=$('#viewport-results');if(button)button.disabled=!$('#map-svg')||workspaceInList();
}
function workspaceInList(){return $('.workspace')?.dataset.mobileView==='list';}
function setExpandedWorkspace(enabled){
    const shell=$('#map-workspace-shell'),button=$('#expand-workspace');if(!shell||!button)return;
    shell.classList.toggle('map-workspace-expanded',enabled);button.setAttribute('aria-pressed',String(enabled));button.textContent=enabled?'Close expanded view':'Expand workspace';
    // The header remains available. Disable controls behind the workspace while expanded.
    for(let node=shell;node&&node!==main;node=node.parentElement){for(const peer of node.parentElement.children){if(peer!==node){if(enabled&&!peer.inert){peer.inert=true;peer.dataset.workspaceInert='true';}else if(!enabled&&peer.dataset.workspaceInert){peer.inert=false;delete peer.dataset.workspaceInert;}}}}
    const footer=document.querySelector('footer');if(footer){if(enabled&&!footer.inert){footer.inert=true;footer.dataset.workspaceInert='true';}else if(!enabled&&footer.dataset.workspaceInert){footer.inert=false;delete footer.dataset.workspaceInert;}}
    document.body.classList.toggle('workspace-open',enabled);
    if($('#map-svg'))requestAnimationFrame(()=>{if($('#map-svg'))drawMap();});
}
function closeExpandedWorkspace(){
    if($('#map-workspace-shell')?.classList.contains('map-workspace-expanded'))setExpandedWorkspace(false);
}
function mapScreen() {
    restoreMapCamera = previousPage !== 'map' && mapRecords.length > 0;
    main.innerHTML = `<section class="wrap map-page">\
<div class="map-stage editorial-heading">\
<div class="landing-screen"><div class="heading stage-heading landing-hero landing-map" style="--landing-image:url('/assets/landing-map.webp')">\
<div class="landing-copy">\
<div class="eyebrow">GEOGRAPHIC RESEARCH</div>\
<h1>Find schools for your child</h1>\
<h2 class="landing-headline">Search by grade or location.</h2>\
<p class="landing-lead"><strong>Start with a school name, ZIP code or grade.</strong> Use the map to find nearby schools and add the ones you want to compare.</p>\
<div class="landing-highlights"><div><h3>Find</h3><p>Five NYC boroughs</p></div><div><h3>Explore</h3><p>Local records</p></div><div><h3>Save schools</h3><p>Up to four schools</p></div></div>\
<section class="landing-context"><h3>Narrow your search</h3><p>Narrow your results by borough, district, grade or school type. Search near an address to find schools within 1 km (about 0.6 miles) in a straight line, not along a walking route.</p></section><section class="landing-context"><h3>Read the map</h3><p>View past traffic records, district boundaries and historical school zones. A numbered circle shows how many schools are grouped together, not a safety score.</p></section><section class="landing-context"><h3>Save your options</h3><p>Open a school record to check its address, grades, available records and dates. Add up to four schools to compare.</p></section><p class="landing-note">Check current admission rules and programs with the school. Historical zones do not establish eligibility.</p>\
<div class="map-landing-actions"><a class="button" href="#filters" data-scroll="filters">Start exploring</a> <a class="button secondary" href="#compare">Compare selected schools</a></div>\
</div>\
</div>\
<section class="map-filter-panel" aria-labelledby="map-filter-title">\
<div class="map-filter-head">\
<h2 id="map-filter-title">Find schools</h2>\
<p class="section-purpose">Start with your child’s grade or a ZIP code. Add filters only if you need fewer results.</p>\
</div>\
<form class="filters" id="filters">\
<div class="map-search-control"><label>Search<input name="q" value="${esc(filters.q || '')}" maxlength="150" placeholder="School name, address or ZIP" aria-describedby="map-suggestion-hint" autocomplete="off">\
<span id="map-suggestion-hint" class="sr-only">Type at least three characters for school suggestions. Use Down Arrow to review suggestions and Escape to close.</span></label><span id="map-suggestion-status" class="sr-only" role="status"></span><div class="map-suggestions" id="map-suggestions" hidden aria-label="School suggestions"></div></div>\
<label>Entering grade<select name="grade">${grades(filters.grade ?? '')}</select>\
</label>\
<label>Borough<select name="borough">${opt('', 'All boroughs', filters.borough)}${['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island'].map(v => opt(v, v, filters.borough)).join('')}</select>\
</label>\
<label>District<select name="district">${opt('', 'All districts', filters.district)}${Array.from({ length: 32 }, (_, i) => opt(i + 1, i + 1, filters.district)).join('')}</select>\
</label>\
<label ${realMode() ? 'hidden' : ''}>${realMode() ? 'Safety ranking' : 'Minimum score'}<select name="minimum" ${realMode() ? 'disabled aria-label="Safety rankings are not published"' : ''}>${opt('', realMode() ? 'Not approved' : 'Any score', filters.minimum)}${realMode() ? '' : [40, 55, 70, 85].map(v => opt(v, v + '+', filters.minimum)).join('')}</select>\
</label>\
<label>${realMode() ? 'STEM programs listed in directory' : 'STEM program'}<select name="stem">${opt('', 'Any program', filters.stem)}${programs.map(p => opt(p, p, filters.stem)).join('')}</select>\
</label>${realMode() ? `<label>School type<select name="sector">${opt('', 'All types', filters.sector)}${['public', 'charter', 'private'].map(v => opt(v, sectorName({ sector: v }), filters.sector)).join('')}</select>\
</label>\
<label>Sort by<select name="sort">${opt('name', 'Name (A–Z)', filters.sort || (mode === 'research' ? 'research' : 'name'))}${measureOptions().map(([v, l]) => opt(v, l, filters.sort || (mode === 'research' ? 'research' : 'name'))).join('')}</select>\
</label>` : ''}<label>School grade range<select name="grade_range">${opt('', 'Any range', filters.grade_range)}${(realMode() ? ['0-5', '0-6', '0-8', '0-12', '5-8', '6-8', '6-9', '6-12'] : ['0-5', '0-6', '0-8', '6-8']).map(v => opt(v, v.replace(/^0-/, 'K-'), filters.grade_range)).join('')}</select>\
</label>\
<div class="filter-actions">\
<button>Apply filters</button>\
<button type="button" class="secondary" id="reset">Clear filters</button>\
</div>${realMode() ? `<button type="button" class="secondary map-more-filters" id="map-more-filters" aria-expanded="true">Fewer filters</button>` : ''}</form>${realMode() ? `<div class="address-action map-address-action">\
<button class="secondary small" type="button" data-near-address="filters">Search near an address</button>${filters.lat && activeOrigin ? `<span>Within 1 km of ${displayEsc(activeOrigin.label)} · straight-line distance</span>` : `<span>Address lookup sends the address to NYC Planning only after you agree.</span>`}</div>` : ''}</section>\
</div><div id="map-workspace-shell"><div class="reading-intro workspace-intro"><h2>Explore matching schools</h2><p>Choose a school from the list to see its details, or use the map to find schools nearby. Choose Add to comparison to save a school for later.</p></div><div class="map-workspace-toolbar"><div class="map-view-switch" role="group" aria-label="Workspace view"><button type="button" data-map-view="both" aria-pressed="true">Map and list</button><button type="button" data-map-view="map" aria-pressed="false">Map</button><button type="button" data-map-view="list" aria-pressed="false">List</button></div><div class="map-workspace-tools"><button type="button" class="secondary small" id="expand-workspace" aria-pressed="false">Expand workspace</button><button type="button" class="secondary small" id="viewport-results">Search this map area</button><button type="button" class="secondary small" id="clear-map-area" ${filters.bbox?'':'hidden'}>Clear area</button><button type="button" class="secondary small" id="share-map-view" ${mode==='evidence'&&/^https?:$/.test(location.protocol)?'':'hidden'}>Share map filters</button></div><label class="map-panel-resize">List width <input id="results-width" type="range" min="25" max="45" value="${mapPanelWidth}" aria-label="Results panel width percentage"></label><a href="#compare" class="map-shortlist-link"><span id="map-shortlist-count" aria-live="polite">${chosen.length} of 4 selected</span> · Compare</a></div>\
<div class="workspace" data-mobile-view="${mapWorkspaceView}" style="--results-width:${mapPanelWidth}%">\
<section class="results" aria-label="School results" tabindex="0" id="results" aria-live="polite">\
<p class="notice">Loading schools…</p>\
</section>\
<section class="mapbox" aria-label="Interactive geographic overview">\
<div class="map-label">\
<b>${/^\d{5}$/.test(String(filters.q || '').trim()) ? 'ZIP ' + esc(filters.q.trim()) : 'New York City'}</b><br>\
<span id="basemap-status" role="status">${streetEnabled ? 'Loading street map…' : 'Offline location preview'}</span>\
</div>\
<div id="map" tabindex="0" aria-label="Map: arrow keys to pan, plus or minus to zoom">\
</div>\
<div class="map-tools">\
<button id="zin" aria-label="Zoom in">Zoom in</button>\
<button id="zout" aria-label="Zoom out">Zoom out</button>\
<button id="center" aria-label="Reset map">Reset map</button>\
<button id="fit" aria-label="Fit matching schools">Fit schools</button>\
<button id="buffers" aria-pressed="${showBuffers}" aria-label="Toggle 200 meter buffers">200 m radius</button>\
</div>${realMode() ? `<details class="map-layer-manager" open><summary>Map layers and evidence</summary><div class="layer-control">\
<label for="layer-select">Map layer</label>\
<select id="layer-select">${opt('', 'Street map only', mapLayer)}${Object.entries(layerChoices).map(([v, l]) => opt(v, l, mapLayer)).join('')}</select>\
<label for="measure-select">Records to display</label>\
<select id="measure-select">${opt('', 'School locations', mapMeasure)}${measureOptions().map(([v, l]) => opt(v, l, mapMeasure)).join('')}</select>\
<small id="layer-status" role="status">\
</small>\
</div></details>` : ''}<div class="map-credit">\
<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/#map=11/40.71/-73.97" target="_blank" rel="noopener noreferrer">Open full map</a>\
</div>\
<div class="legend">${realMode() ? '<span id="measure-legend">' + indexLegend() + '</span> <span id="grid-legend" hidden>Crash cells: green 1-4 · yellow-green 5-14 · yellow 15-29 · orange 30-59 · red 60+ (2023-25; no exposure adjustment).</span>' : bands.map(b => `<span><i class="dot" style="background:${b[1]}"></i>${esc(b[2])}</span>`).join('') + '<span><i class="dot" style="background:#666"></i>Insufficient data</span>'}</div>\
</section>\
</div></div>\
</div>\
<details open class="map-notes">\
<summary>Map details: what the map can and cannot show</summary>\
<p>200-meter buffers are approximate screening buffers, not route distances. Markers remain at their coordinates; zoom in to separate nearby schools. The street basemap is supplied by OpenStreetMap when available. Street tiles are requested directly from OpenStreetMap; only the visible map area is requested, not school search text. Map coverage and availability depend on the provider. ${realMode() ? 'District, ZIP, historical attendance-zone and neighborhood polygons are available. Private-sector citywide coverage is incomplete; schools without reconciled map points are not mapped. Switch the evidence selector to see aggregated school observations. Cluster numbers are counts of schools, not metric values. Zoom to separate. The crash-density grid shows reported geocoded events in approximately 250 m cells. Blank cells are not scored; colored cells are not exposure-adjusted risk predictions. No individual collision locations are served.' : 'District, ZIP, attendance-zone, neighborhood, traffic and environmental layers require verified imports.'} Offline preview is not a street map.</p>\
</details>\
<section class="map-guide" aria-label="Reading the map">\
<div class="map-guide-intro"><div class="eyebrow">Map guidance</div><h2>What does the map tell me?</h2><p>Use the map to find schools and understand nearby records. It cannot tell you how safe a school is today.</p></div>\
<article class="feature">\
<div class="eyebrow">Location</div>\
<h3>Find schools near home</h3>\
<p>ZIP searches match postal codes; address searches cover a 1 km straight-line radius. Check the actual journey separately.</p>\
</article>\
<article class="feature">\
<div class="eyebrow">Evidence</div>\
<h3>Understand the colors and numbers</h3>\
<p>${realMode()?'Map colors represent reported evidence, not predicted safety.':'Map colors represent illustrative scores, not predicted safety.'} Clusters count schools; crash cells count reported events.</p>\
</article>\
<article class="feature">\
<div class="eyebrow">Next step</div>\
<h3>Build a shortlist</h3>\
<p>Use Details to check coverage and Compare to save up to four schools. Confirm admissions, travel and programs with official sources.</p>\
<a href="#compare">Review your shortlist</a> · <a href="#method">Review methodology</a>\
</article>\
</section>\
</section>`;
    const workspace = $('.workspace');
    setupMapSuggestions();
    $('#results-width').addEventListener('input',e=>{mapPanelWidth=Number(e.target.value);workspace.style.setProperty('--results-width',mapPanelWidth+'%');if($('#map-svg'))drawMap();});
    $('.map-layer-manager')?.addEventListener('toggle',e=>{layersExpanded=e.target.open;if($('#map-svg'))drawMap();});
    const expand = $('#expand-workspace'), shell=$('#map-workspace-shell'), viewport=$('#viewport-results');
    expand.addEventListener('click',()=>setExpandedWorkspace(expand.getAttribute('aria-pressed')!=='true'));
    shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&shell.classList.contains('map-workspace-expanded')&&!dialog.open){setExpandedWorkspace(false);expand.focus();}});
    viewport.addEventListener('click',()=>{const bbox=currentMapBounds();if(!bbox)return;filters.bbox=bbox;pageOffset=0;restoreMapCamera=true;$('#clear-map-area').hidden=false;loadSchools();});
    $('#clear-map-area').addEventListener('click',()=>{delete filters.bbox;pageOffset=0;$('#clear-map-area').hidden=true;loadSchools();});
    $('#share-map-view').addEventListener('click',()=>{
        const params=new URLSearchParams();for(const key of ['borough','sector','grade'])if(filters[key])params.set(key,filters[key]);if(mapMeasure&&mapMeasure!=='research')params.set('measure',mapMeasure);if(mapLayer)params.set('layer',mapLayer);
        const url=new URL(location.href);url.pathname='/';url.search='';url.hash='map/view/'+params.toString();
        const existing=$('#map-share-panel');if(existing)existing.remove();
        const panel=document.createElement('div');panel.id='map-share-panel';panel.className='notice';panel.innerHTML='<p>This link includes the borough, school type, grade and map layer you selected, when set. It does not include your search text, address, coordinates or saved schools.</p><label>Shareable map link<input type="url" readonly></label><button type="button" class="secondary small">Copy link</button><span role="status"></span>';
        shell.querySelector('.map-workspace-toolbar').after(panel);const input=panel.querySelector('input');input.value=url.href;input.focus();input.select();panel.querySelector('button').onclick=async()=>{try{await navigator.clipboard.writeText(input.value);panel.querySelector('[role=status]').textContent=' Link copied.';}catch{input.focus();input.select();panel.querySelector('[role=status]').textContent=' We couldn’t copy automatically. Copy the selected link yourself.';}};
    });
    document.querySelectorAll('[data-map-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapView===mapWorkspaceView)));

    workspace.addEventListener('click', event => {
        const locate = event.target.closest('[data-locate-school]');
        if (!locate) return;
        const school = [...all, ...mapRecords].find(record => record.id === locate.dataset.locateSchool);
        if (!school || !Number.isFinite(school.lat) || !Number.isFinite(school.lon)) return;
        if (workspace.dataset.mobileView === 'list') $('[data-map-view="map"]')?.click();
        focusMapSchool(school.id);
        const [x,y] = project(school.lon, school.lat);
        zoom = Math.max(zoom,12); pan = [x-400,y-400]; drawMap();
        $('#map')?.scrollIntoView({block:'center',behavior:reduced()?'instant':'smooth'});
        $('#map')?.focus({preventScroll:true});
    });
    document.querySelectorAll('[data-map-view]').forEach(button => button.addEventListener('click', () => {
        workspace.dataset.mobileView = mapWorkspaceView = button.dataset.mapView;
        applyViewportResults();
        document.querySelectorAll('[data-map-view]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        if (button.dataset.mapView !== 'list' && $('#map-svg')) requestAnimationFrame(drawMap);
    }));
    const more = $('#map-more-filters');
    if (more) {
        const extra = ['district', 'stem', 'sort', 'grade_range'];
        const ids = extra.map(name => {
            const label = $(`#filters [name="${name}"]`)?.closest('label');
            if (!label)
                return null;
            label.classList.add('map-extra-filter');
            label.id = 'map-filter-' + name;
            return label.id;
        }).filter(Boolean);
        more.setAttribute('aria-controls', ids.join(' '));
        more.addEventListener('click', () => {
            const open = more.getAttribute('aria-expanded') !== 'true';
            more.setAttribute('aria-expanded', String(open));
            more.textContent = open ? 'Fewer filters' : 'More filters';
            if ($('#map-svg'))
                drawMap();
        });
    }
    loadSchools();
}
async function loadSchools() {
    const e = epoch, req = ++requestEpoch;
    mapListRequest?.abort(); const request=new AbortController();mapListRequest=request;
    $('#results')?.setAttribute('aria-busy','true');
    try {
        const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== ''));
        params.set('limit', String(pageSize));
        params.set('offset', String(pageOffset));
        if (realMode())
            params.set('map_points', 'true');
        const res = await api('schools?' + params,request.signal);
        if (e !== epoch || req !== requestEpoch || !$('#results'))
            return;
        all = res.schools;
        mapRecords = realMode() ? (res.map_points || all) : [];
        if (realMode() && res.sort && !restoreMapCamera) {
            mapMeasure = res.sort === 'name' ? '' : res.sort;
            $('#measure-select').value = mapMeasure;
        }
        const related = res.related || [];
        relatedRecords = related;
        const unmapped = res.unmapped || [];
        zipGeometry = null;
        const zip = String(filters.q || '').trim();
        if (realMode() && /^\d{5}$/.test(zip)) {
            try {
                const d = await requestJSON('/assets/layers/zip_code_boundaries.geojson',request.signal);
                if (e !== epoch || req !== requestEpoch)
                    return;
                zipGeometry = { features: d.features.filter(f => f.properties?.zip === zip) };
            }
            catch { }
        }
        if (e !== epoch || req !== requestEpoch)
            return;
        const title = $('.map-label b');
        if (title)
            title.textContent = /^\d{5}$/.test(zip) ? 'ZIP ' + zip : 'New York City';
        $('#results').innerHTML = `<div class="listhead">\
<b>${res.total.toLocaleString()} matching ${res.total === 1 ? 'school' : 'schools'}</b><p class="muted result-range">${filters.bbox?'Filtered to selected map area · ':''}${all.length ? `Showing ${(pageOffset + 1).toLocaleString()}-${(pageOffset + all.length).toLocaleString()} of ${res.total.toLocaleString()}.` : 'No mapped schools match yet.'}</p><div class="muted">${realMode() ? `<span class="map-sector-summary">${(res.sector_counts?.public || 0).toLocaleString()} public · ${(res.sector_counts?.charter || 0).toLocaleString()} charter · ${(res.sector_counts?.private || 0).toLocaleString()} private</span> <span class="map-sort-summary">${res.sort === 'name' ? 'Alphabetical' : res.sort === 'research' ? 'Exploratory index, highest first; missing values last' : res.sort === 'survey' ? 'Highest reported guardian agreement first (not a school rating)' : 'Highest relative measure index first (not a school rating)'}</span> <span class="map-evidence-caution">Private-school coverage is incomplete. No public safety ranking is approved.</span>` : 'Sorted by score within your results; unscored records appear last. The map shows the current page of results.'}</div>
${appliedFilters()}</div>${all.length ? all.map(listCard).join('') : '<p class="notice">No mapped schools match this search. Try a shorter name, a nearby ZIP code or fewer filters. Some schools, especially private schools, are not in this map.</p><div class="recovery-actions"><button type="button" class="secondary" data-scroll="filters">Edit search</button><button type="button" class="secondary" data-reset-map>Clear all filters</button></div>'}${unmapped.length ? `<section class="related-list">\
<h3>${unmapped.length} additional catalog ${unmapped.length === 1 ? 'record' : 'records'} - location not yet matched</h3>\
<details open>\
<summary>See schools without a verified map location</summary>${unmapped.map(r => `<article>\
<b>${displayEsc(r.name)}</b>\
<p>${esc(sectorName(r))} · ${displayEsc(r.grade_label)} · ${displayEsc(r.address)} · ${esc(r.zip)}</p>\
<p>${displayEsc(r.note)}</p>\
<a href="${safeLink(r.source)}" target="_blank" rel="noopener noreferrer">Source</a>\
</article>`).join('')}</details>\
</section>` : ''}${related.length ? `<section class="related-list">\
<h3>Related early-childhood option</h3>${related.map(r => `<article>\
<b>${displayEsc(r.name)}</b>\
<p>${displayEsc(r.address)} · ${displayEsc(r.grade_label)}</p>\
<p>${displayEsc(r.note)}</p>\
<a href="${safeLink(r.source)}" target="_blank" rel="noopener noreferrer">Official record</a>\
</article>`).join('')}</section>` : ''}${res.total > pageSize ? `<div class="pagination">\
<button id="prev-results" ${pageOffset === 0 ? 'disabled' : ''}>Previous</button>\
<button id="next-results" ${pageOffset + all.length >= res.total ? 'disabled' : ''}>Next</button>\
</div>` : ''}`;
        if (restoreMapCamera) { restoreMapCamera = false; drawMap(); }
        else if ((activeOrigin && filters.lat) || (plotted().length && (plotted().length <= 40 || (realMode() && (filters.q || filters.borough || filters.district || filters.radius)))))
            fitResults();
        else {
            zoom = 1;
            pan = [0, 0];
            drawMap();
        }
        if (realMode() && mapLayer && !layerGeometry)
            setLayer(mapLayer);
        if (realMode() && $('#grid-legend'))
            $('#grid-legend').hidden = mapLayer !== 'traffic_grid.geojson';
        enhance();
    }
    catch (err) {
        if (!request.signal.aborted && e === epoch && req === requestEpoch && $('#results')) {
            all = [];
            mapRecords = [];
            relatedRecords = [];
            zipGeometry = null;
            drawMap();
            $('#results').innerHTML = '<p class="notice" role="alert">We couldn’t load schools. Your filters are still here. <button id="retry">Try again</button></p>';
        }
    } finally {
        if(e===epoch && req===requestEpoch) $('#results')?.removeAttribute('aria-busy');
    }
}

// #endregion

// #region 08 · MAP ENGINE & GEOGRAPHIC LAYERS
// Projection, map tiles, zoom, panning, markers, address lookup and official layers.

// Web Mercator: SVG world units are exactly zoom-10 tile pixels.
const streetEnabled=/^https?:$/.test(location.protocol);
const world = 262144, radians = d => d * Math.PI / 180;
const merc = (lon, lat) => [(lon + 180) / 360 * world, (1 - Math.asinh(Math.tan(radians(Math.max(-85, Math.min(85, lat))))) / Math.PI) / 2 * world];
const origin = merc(-73.98, 40.71);
const project = (lon, lat) => {
    const [x, y] = merc(lon, lat);
    return [400 + (x - origin[0]) * 2, 400 + (y - origin[1]) * 2];
};
function tileMarkup(x, y, w, h, scale = zoom) {
    if (!streetEnabled)
        return '';
    const z = Math.max(10, Math.min(18, Math.round(11 + Math.log2(scale))));
    const size = 2 * world / (2 ** z);
    const ox = 400 - origin[0] * 2, oy = 400 - origin[1] * 2;
    const out = [];
    for (let ty = Math.floor((y - oy) / size); ty <= Math.ceil((y + h - oy) / size) - 1; ty++)
        for (let tx = Math.floor((x - ox) / size); tx <= Math.ceil((x + w - ox) / size) - 1; tx++) {
            if (tx < 0 || ty < 0 || tx >= 2 ** z || ty >= 2 ** z)
                continue;
            out.push(`<image class="street-tile" href="https://tile.openstreetmap.org/${z}/${tx}/${ty}.png" x="${ox + tx * size}" y="${oy + ty * size}" width="${size + .15}" height="${size + .15}"/>`);
        }
    return out.join('');
}
function watchTiles(el, status, success) {
    if (!status)
        return;
    const tiles = el.querySelectorAll('.street-tile');
    if (!tiles.length)
        return;
    let loaded = 0, failed = 0;
    const update = () => {
        if (!el.isConnected)
            return;
        status.textContent = loaded === tiles.length ? success : failed ? (loaded ? 'Street map partially available' : (geo ? 'Street tiles unavailable · geographic preview' : 'Street tiles unavailable · no basemap')) : 'Loading street map…';
    };
    for (const tile of tiles) {
        tile.addEventListener('load', () => {
            loaded++;
            update();
        }, { once: true });
        tile.addEventListener('error', () => {
            failed++;
            update();
        }, { once: true });
    }
}
function fitResults() {
    const schools = [...plotted(), ...relatedRecords, ...(activeOrigin && filters.lat ? [activeOrigin] : [])];
    if (!schools.length)
        return;
    const pts = schools.map(s => project(s.lon, s.lat));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys), el = $('#map'), ratio = Math.max(.55, Math.min(3, (el?.clientWidth || 800) / Math.max(1, el?.clientHeight || 500)));
    zoom = realMode() ? Math.min(48, Math.max(1, 800 / Math.max(18, (right - left) * 1.35 / Math.max(1, ratio), (bottom - top) * 1.35 / Math.max(1, 1 / ratio)))) : Math.min(24, Math.max(1, 800 / Math.max(right - left + 150, bottom - top + 150)));
    pan = [(left + right) / 2 - 400, (top + bottom) / 2 - 400];
    drawMap();
}
function sizeMap() {
    const el = $('#map'), box = el?.closest('.mapbox');
    if (!el || !box)
        return;
    if (window.innerWidth <= 760) {
        box.style.removeProperty('--map-height');
        return;
    }
    const top = box.getBoundingClientRect().top + window.scrollY;
    const foot = box.querySelector('.legend').offsetHeight + box.querySelector('.map-credit').offsetHeight + (box.querySelector('.layer-control')?.offsetHeight || 0);
    const height = Math.max(340, Math.floor(window.innerHeight - top - foot - 12));
    box.style.setProperty('--map-height', height + 'px');
}
let focusedMapSchool = null;
function focusMapSchool(id) {
    focusedMapSchool = id;
    for (const card of document.querySelectorAll('.school[data-school-id]')) card.dataset.mapFocused = String(card.dataset.schoolId === id);
    for (const marker of document.querySelectorAll('#map .marker[data-detail]')) marker.dataset.mapFocused = String(marker.dataset.detail === id);
}
function drawMap() {
    const el = $('#map');
    if (!el)
        return;
    const legend = $('#measure-legend');
    if (legend) legend.innerHTML = indexLegend();
    sizeMap();
    const focused = el.contains(document.activeElement) ? document.activeElement?.dataset?.detail : null;
    const ratio = Math.max(.55, Math.min(3, el.clientWidth / Math.max(1, el.clientHeight || window.innerHeight * .57)));
    const width = 800 / zoom * Math.max(1, ratio), height = 800 / zoom * Math.max(1, 1 / ratio);
    const x0 = 400 - width / 2 + pan[0], y0 = 400 - height / 2 + pan[1];
    const rings = geo?.boroughs || [];
    const path = r => r.map((p, i) => {
        const [x, y] = project(...p);
        return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
    }).join(' ') + 'Z';
    const fallback = rings.map(b => `<path d="${b.rings.map(path).join(' ')}" fill="var(--ch-gray)" fill-rule="evenodd" stroke="var(--ch-border-strong)" stroke-width="${1 / zoom}"/>`).join('');
    el.innerHTML = `<svg id="map-svg" viewBox="${x0} ${y0} ${width} ${height}" role="group" aria-label="NYC school markers. Use the school list as an alternative."><rect x="-3000" y="-3000" width="7000" height="7000" fill="var(--ch-blue-soft)"/>${fallback}<g class="street-tiles">${tileMarkup(x0, y0, width, height)}</g>${realMode() ? renderLayer(x0, y0, width, height) + renderZip() + renderRelated() + renderAddressOrigin() : ''}${realMode() ? realMarkers(Math.max(width / Math.max(1, el.clientWidth), height / Math.max(1, el.clientHeight))) : all.map(s => {
        const [x, y] = project(s.lon, s.lat);
        const buffer = 200 / (Math.cos(radians(s.lat)) * 40075016 / world) * 2;
        return `${showBuffers ? `<circle class="safety-buffer" cx="${x}" cy="${y}" r="${buffer}" fill="#19623c22" stroke="#19623c" stroke-width="${1 / zoom}"/>` : ''}<g class="marker" tabindex="0" role="button" aria-label="${displayEsc(s.name)}, ${s.score == null ? 'score unavailable' : 'score ' + s.score + ' out of 100'}" data-detail="${esc(s.id)}"><circle cx="${x}" cy="${y}" r="${(zoom < 2 ? 12 : 18) / zoom}" fill="${color(s.score)}" stroke="white" stroke-width="${2 / zoom}"/><text x="${x}" y="${y + 4 / zoom}" text-anchor="middle" fill="white" font-size="${(zoom < 2 ? 9 : 12) / zoom}" class="map-marker-label" pointer-events="none">${s.score == null ? '?' : zoom < 2 ? Math.round(s.score) : s.score}</text>\
</g>`;
    }).join('')}</svg>`;
    const svg = $('#map-svg');
    applyViewportResults();
    svg.style.setProperty('--map-zoom',zoom);
    if (focusedMapSchool) focusMapSchool(focusedMapSchool);
    let start = null;
    const status = $('#basemap-status');
    if (status)
        status.textContent = streetEnabled ? 'Loading street map…' : 'Offline location preview · zoom to separate schools';
    watchTiles(svg, status, 'Street map · drag or zoom');
    const update = () => {
        pan = pan.map(v => Math.max(-1000, Math.min(1000, v)));
        svg.setAttribute('viewBox', `${400 - width / 2 + pan[0]} ${400 - height / 2 + pan[1]} ${width} ${height}`);
    };
    svg.addEventListener('pointerdown', e => {
        if (e.target.closest('[data-detail],[data-cluster]') || e.button !== 0)
            return;
        start = [e.clientX, e.clientY, ...pan];
        svg.setPointerCapture(e.pointerId);
        svg.classList.add('dragging');
    });
    svg.addEventListener('pointermove', e => {
        if (!start)
            return;
        const scale = Math.max(width / svg.clientWidth, height / svg.clientHeight);
        pan = [start[2] - (e.clientX - start[0]) * scale, start[3] - (e.clientY - start[1]) * scale];
        update();
    });
    const stop = () => {
        if (!start)
            return;
        start = null;
        drawMap();
    };
    svg.addEventListener('pointerup', stop);
    svg.addEventListener('pointercancel', stop);
    svg.addEventListener('lostpointercapture', stop);
    svg.addEventListener('wheel', e => {
        if (!e.ctrlKey && !e.metaKey)
            return;
        e.preventDefault();
        zoom = Math.max(1, Math.min(64, zoom * (e.deltaY < 0 ? 1.35 : 1 / 1.35)));
        drawMap();
    }, { passive: false });
    svg.addEventListener('dblclick', e => {
        if (!e.target.closest('[data-detail]')) {
            zoom = Math.min(64, zoom * 1.6);
            drawMap();
        }
    });
    if (focused)
        Array.from(svg.querySelectorAll('[data-detail]')).find(n => n.dataset.detail === focused)?.focus();
}
function realMarkers(unit) {
    const groups = new Map(), step = (mapMeasure ? 55 : 43) * unit;
    for (const school of plotted()) {
        const [x, y] = project(school.lon, school.lat), key = zoom >= 40 || plotted().length <= 12 ? school.id : `${Math.floor(x / step)}:${Math.floor(y / step)}`;
        if (!groups.has(key))
            groups.set(key, []);
        groups.get(key).push({ school, x, y });
    }
    return [...groups.values()].map(group => {
        if (group.length > 1) {
            const x = group.reduce((a, g) => a + g.x, 0) / group.length, y = group.reduce((a, g) => a + g.y, 0) / group.length;
            return `<g class="marker cluster" tabindex="0" role="button" aria-label="Zoom to ${group.length} schools" data-cluster="${x},${y}"><circle cx="${x}" cy="${y}" r="${18 * unit}" fill="var(--ch-text-muted)" stroke="white" stroke-width="${2 / zoom}"/><circle cx="${x}" cy="${y}" r="${14 * unit}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="${.7 / zoom}"/><text x="${x}" y="${y + 5 * unit}" font-size="${14 * unit}" text-anchor="middle" fill="white" pointer-events="none">${group.length}</text>\
</g>`;
        }
        const { school: s, x, y } = group[0], value = mapIndex(s), showValue = !!mapMeasure, shade = showValue ? color(value) : 'var(--ch-text-muted)', buffer = 200 / (Math.cos(radians(s.lat)) * 40075016 / world) * 2;
        return `${showBuffers ? `<circle cx="${x}" cy="${y}" r="${buffer}" fill="${shade}" fill-opacity=".149" stroke="${shade}" stroke-width="${1 / zoom}" class="safety-buffer"/>` : ''}<g class="marker" tabindex="0" role="button" aria-label="${displayEsc(s.name)}, ${showValue ? esc(mapMeasures[mapMeasure]) + (mapMeasure === 'survey' ? ': reported agreement percentage ' : ': relative index ') + countVal(value) : 'school evidence'}" data-detail="${esc(s.id)}"><title>${displayEsc(s.name)} · ${showValue ? countVal(value) : "Location"}</title><circle cx="${x}" cy="${y}" r="${(showValue ? 20 : 9) * unit}" fill="${shade}" stroke="white" stroke-width="${2 / zoom}"/>${showValue ? `<text x="${x}" y="${y + 5 * unit}" text-anchor="middle" font-size="${14 * unit}" fill="white" pointer-events="none">${value == null ? '?' : Math.round(value)}</text>` : `<circle cx="${x}" cy="${y}" r="${2.5 * unit}" fill="white" pointer-events="none"/>`}</g>`;
    }).join('');
}
function ringPath(ring) {
    return ring.map((p, i) => {
        const [x, y] = project(...p);
        return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
    }).join(' ') + 'Z';
}
function polygons(d) {
    return d.features.flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
}
function renderZip() {
    if (!zipGeometry?.features?.length)
        return '';
    return `<g class="zip-outline" pointer-events="none">${polygons(zipGeometry).map(poly => `<path d="${poly.map(ringPath).join(' ')}" fill="var(--ch-action-a26)" stroke="var(--ch-blue-strong)" stroke-width="${2.5 / zoom}" fill-rule="evenodd" stroke-dasharray="${4 / zoom} ${2 / zoom}"/>`).join('')}</g>`;
}
function renderAddressOrigin() {
    if (!activeOrigin || !filters.lat)
        return '';
    const [x, y] = project(activeOrigin.lon, activeOrigin.lat);
    return `<g role="img" aria-label="Selected address" class="address-origin" pointer-events="none"><circle cx="${x}" cy="${y}" r="${8 / zoom}" fill="var(--ch-blue-strong)" stroke="white" stroke-width="${2 / zoom}"/><circle cx="${x}" cy="${y}" r="${2.4 / zoom}" fill="white"/><title>Selected address · straight-line search</title>\
</g>`;
}
async function nearAddress(formId) {
    const value = document.querySelector('#' + formId + ' [name=q]')?.value.trim();
    if (!value || value.length < 3) {
        toast('Enter a full NYC street address with borough or ZIP.');
        return;
    }
    if (!window.confirm('Send the address you entered to NYC Planning GeoSearch to find nearby schools? You can cancel and search by school name or ZIP code instead.')) return;
    // Address choices and school details share one dialog: only the latest intent may render.
    const req = ++detailEpoch, screen = epoch;
    toast('Looking up address with NYC Planning…');
    const controller=new AbortController(), deadline=setTimeout(()=>controller.abort(),15000);
    try {
        const res = await fetch('/api/geocode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address: value, consent: true }),signal:controller.signal });
        if (!res.ok)
            throw Error('NYC GeoSearch unavailable; use ZIP or school name.');
        const d = await res.json();
        if (req !== detailEpoch || screen !== epoch)
            return;
        addressCandidates = d.candidates || [];
        if (!addressCandidates.length) {
            toast('No confirmed address match. Try a complete street address and borough.');
            return;
        }
        dialog.innerHTML = `<div class="drawer-head">\
<div>\
<h2 id="detail-title">Choose an address</h2>\
<p class="muted">NYC Planning GeoSearch · Search within 1 km, not walking distance.</p>\
</div>\
<button id="close" class="secondary" aria-label="Close address choices">×</button>\
</div>\
<div class="address-candidates">${addressCandidates.map((r, i) => `<button class="secondary" data-address-choice="${i}">${displayEsc(r.label)}</button>`).join('')}</div>`;
        if (!dialog.open)
            dialog.showModal();
    }
    catch (e) {
        if (req === detailEpoch && screen === epoch)
            toast('Address lookup unavailable. Try again or use a ZIP or school name.');
    } finally {clearTimeout(deadline);}
}
function chooseAddress(index) {
    const r = addressCandidates[index];
    if (!r)
        return;
    activeOrigin = r;
    const gradeValue = $('#search [name=grade]')?.value || $('#filters [name=grade]')?.value || '';
    filters = { lat: String(r.lat), lon: String(r.lon), radius: '1', grade: gradeValue };
    pageOffset = 0;
    addressCandidates = [];
    dialog.close();
    go('map');
}
function renderRelated() {
    return relatedRecords.map(s => {
        const [x, y] = project(s.lon, s.lat);
        return `<g class="related-marker" role="img" aria-label="${displayEsc(s.name)} - early childhood, not scored"><title>${displayEsc(s.name)} · 3-K / Pre-K only</title><rect x="${x - 5 / zoom}" y="${y - 5 / zoom}" width="${10 / zoom}" height="${10 / zoom}" fill="#fff" stroke="var(--ch-text-muted)" stroke-width="${2 / zoom}" transform="rotate(45 ${x} ${y})"/>\
</g>`;
    }).join('');
}
function renderLayer(x0, y0, w, h) {
    if (!layerGeometry || !mapLayer)
        return '';
    if (mapLayer === 'traffic_grid.geojson') {
        const shades = ['#278449', '#83b949', '#e0b43d', '#d87b2a', '#b62d38'];
        return `<g class="official-boundaries crash-grid" pointer-events="none">${layerGeometry.features.map(f => {
            const r = f.geometry.coordinates[0], a = project(...r[0]), b = project(...r[2]);
            if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x0 + w || Math.max(a[1], b[1]) < y0 || Math.min(a[1], b[1]) > y0 + h)
                return '';
            return `<path d="${ringPath(r)}" fill="${shades[f.properties.band]}" fill-opacity=".34" stroke="none"><title>${f.properties.crashes} reported geocoded crashes · 2023-25</title></path>`;
        }).join('')}</g>`;
    }
    return `<g class="official-boundaries" pointer-events="none">${polygons(layerGeometry).map(poly => `<path d="${poly.map(ringPath).join(' ')}" fill="var(--ch-text-muted-a12)" fill-rule="evenodd" stroke="var(--ch-text-muted)" stroke-opacity=".65" stroke-width="${1.1 / zoom}"/>`).join('')}</g>`;
}
async function setLayer(value) {
    const req = ++layerEpoch, e = epoch;
    layerRequest?.abort();
    const request = new AbortController(); layerRequest = request;
    mapLayer = value;
    layerGeometry = null;
    drawMap();
    const status = $('#layer-status'), legend = $('#grid-legend');
    if (legend)
        legend.hidden = value !== 'traffic_grid.geojson';
    if (!value) {
        if (status)
            status.textContent = '';
        return;
    }
    if (!Object.hasOwn(layerChoices, value))
        return;
    if (status)
        status.textContent = 'Loading geographic layer…';
    try {
        const data = await requestJSON('/assets/layers/' + value, request.signal);
        if (e !== epoch || req !== layerEpoch)
            return;
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features))
            throw Error('Invalid geography');
        layerGeometry = data;
        drawMap();
        if (status)
            status.textContent = value === 'traffic_grid.geojson' ? 'Reported crashes, 2023-25 · counts only' : 'Official snapshot · historical zones not eligibility';
    }
    catch {
        if (e === epoch && req === layerEpoch) {
            // A failed render must not leave invalid geometry in subsequent redraws.
            layerGeometry = null;
            if (status) status.textContent = 'Map boundaries could not load. You can still search for schools.';
        }
    }
}
function zoomCluster(node) {
    const [x, y] = node.dataset.cluster.split(',').map(Number);
    pan = [x - 400, y - 400];
    zoom = Math.min(64, Math.max(zoom * 2, 3));
    drawMap();
}

// #endregion

// #region 09 · SCHOOL DETAILS & EVIDENCE DRAWER
// Reported records, STEM mentions, admissions, individual school details.

// One definition of reported evidence for the detail guide, coverage and comparison.
// Availability is a data property, not a judgment about school quality.
function evidenceMeasures(s) {
    const e=s.evidence || {}, t=e.traffic || {}, c=e.cafeteria, a=e.air, g=e.survey?.guardian_q27;
    const inc=e.incidents?.annual?.find(r=>r.year==='2024-2025');
    return [
        {key:'child',name:'Child pedestrian injuries / deaths',short:'Child pedestrian',value:t.child_injured_or_killed_200m,scope:'Under 18 · 200 m · 2023-25',question:'Which crossings and arrival routes do families use, and how are they supervised?'},
        {key:'traffic',name:'Traffic crashes',short:'Nearby traffic',value:t.crashes_200m,scope:'200 m · 2023-25 · not exposure-adjusted',question:'What is the typical drop-off and pick-up arrangement, including busy intersections?'},
        {key:'incidents',name:'Reported incident categories per 100 enrolled',short:'School incidents',value:inc?.rate_per_100,scope:'NYSED 2024-25 · not unique incidents',question:'How are incidents reported, addressed and communicated to families today?'},
        {key:'cafeteria',name:'Coded violations per latest permit visit',short:'Cafeteria inspections',value:c?.codes_per_latest_visit,scope:[c?.scope || '2025-26 · permit-level evidence',c?.latest_inspection_dates?.length?'Latest visit(s): '+c.latest_inspection_dates.join(', '):''].filter(Boolean).join(' · '),question:'Which food facility serves this school, and what were its latest inspection findings?'},
        {key:'air',name:'Annual PM2.5 (µg/m³)',short:'Area air quality',value:present(a?.pm25_ug_m3)?Number(a.pm25_ug_m3).toFixed(2):null,scope:'Community district · 2024 · area-level',question:'What ventilation, filtration and outdoor activity practices does the school use?'},
        {key:'survey',name:'Guardian agreement that their child feels safe (%)',short:'Guardian survey',value:g?.positive_pct,scope:'2026 survey · minimum 10 responses and 20% response rate',question:'What recent family feedback is available, and how does the school act on it?'}
    ];
}
const observedCount=s=>evidenceMeasures(s).filter(m=>present(m.value)).length;
function coverageStrip(s) {
    const measures=evidenceMeasures(s);
    return `<span class="evidence-strip" role="img" aria-label="${esc(measures.map(m=>m.short+': '+(present(m.value)?'reported':'not reported')).join('; '))}">${measures.map(m=>`<i class="${present(m.value)?'reported':'unreported'}" aria-hidden="true" title="${esc(m.short+': '+(present(m.value)?'reported':'not reported'))}"></i>`).join('')}</span>`;
}
function evidenceCompass(s) {
    const measures=evidenceMeasures(s), count=observedCount(s);
    return `<section class="evidence-compass" aria-labelledby="compass-heading"><div class="compass-heading"><div><p class="compass-kicker">EVIDENCE COVERAGE</p><h3 id="compass-heading">Check which records are available</h3></div><div class="compass-count"><strong>${count}<small>/6</small></strong> <span>reported</span></div></div>${coverageStrip(s)}<p class="compass-description">${count===6?'All six measures have records. Check what they cover and their dates.':`${6-count} of six measures have no reported record in this dataset. Missing does not mean zero.`} This shows available records, not safety. Solid bars mean reported; striped bars mean missing.</p><details open class="compass-details"><summary>Explore evidence &amp; questions</summary><div class="compass-list">${measures.map((m,i)=>`<article class="compass-item" data-measure="${m.key}" data-reported="${present(m.value)}"><div class="compass-index" aria-hidden="true">0${i+1}</div><div><h4>${displayEsc(m.short)}</h4><p class="compass-observation"><span class="compass-state">${present(m.value)?'Reported':'Not reported'}</span>${present(m.value)?` · ${displayEsc(m.name)}: ${esc(m.value)}`:''}</p><p class="compass-scope">${displayEsc(m.scope)}</p><p class="compass-question">${displayEsc(m.question)}</p></div></article>`).join('')}</div><button type="button" class="secondary" data-export-compass>Download visit guide</button><p class="compass-footnote">Includes all six questions and the evidence limits. No private notes included.</p><p id="compass-feedback" role="status"></p></details></section>`;
}
function exportCompass(s) {
    const lines=['Scholytics | School visit guide',s.name,dataModeLabel(),'Reporting snapshot; not a safety score, ranking or admissions recommendation. Missing means unknown, not zero. Confirm current conditions directly.',''];
    for(const m of evidenceMeasures(s)) lines.push(m.short, m.name+': '+(present(m.value)?String(m.value):'Not reported'),m.scope,'Ask: '+m.question,'');
    const url=URL.createObjectURL(new Blob([displayText(lines.join('\n'))],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='scholytics-visit-guide.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('#compass-feedback').textContent='Visit guide download started.';
}
function evidenceMarkup(s) {
    const e = s.evidence || {}, t = e.traffic || {}, c = e.cafeteria, g = e.survey?.guardian_q27;
    const sourceNames={child:'NYPD collision and person records',traffic:'NYPD collision records',incidents:'NYSED SSEC incident records',cafeteria:'NYC DOHMH cafeteria inspections',air:'NYC air quality and health impacts',survey:'NYC School Survey'};
    const boxes=evidenceMeasures(s).filter(m=>present(m.value)).map(m=>[m.name,m.value,m.scope,sourceNames[m.key]]);
    const normalized = s.research?.values || [];
    const histories = (e.incidents?.annual || []).filter(r => present(r.rate_per_100)).map(r => `<p>\
<b>${displayEsc(r.year)}</b> · ${esc(r.reported_category_sum)} category count / ${esc(r.enrollment)} enrolled · ${esc(r.rate_per_100)} per 100</p>`).join('');
    const otherSurvey = [['Student', e.survey?.student_q39_43], ['Teacher (elementary items)', e.survey?.teacher_q129_132]].map(([n, r]) => present(r?.positive_pct) ? `<p>${esc(n)}: ${esc(r.positive_pct)}% average positive across ${esc(r.questions)} selected questions; ${esc(r.responses)} respondents. Not directly comparable to guardian q27.</p>` : '').join('');
    const inspection = c ? `<p>${esc(c.facilities)} permit(s); dates ${esc(c.latest_inspection_dates.join(', '))}; ${esc(c.distinct_coded_violations)} distinct coded violations. ${c.shared_lot_catalog_schools == null ? displayEsc(c.scope || 'Named permit match') : esc(c.shared_lot_catalog_schools) + ' catalog schools share the tax lot.'}</p>` : '';
    const guardian = present(g?.positive_pct) ? `<p>Guardian survey: ${esc(g.responses)} respondents, ${esc(g.response_rate_pct)}% response rate; ${esc(g.positive_pct)}% agreement.</p>` : '';
    const history = t.annual?.length ? `<details open>\
<summary>Traffic history and reporting coverage</summary>\
<div class="history-grid traffic-history">${t.annual.map(r => `<div>\
<b class="history-year">${displayEsc(r.year)}</b> \
<div class="history-count"><strong>${esc(r.crashes)}</strong> <span>reported crashes</span></div> \
<small><b>${esc(r.child_injured_or_killed)}</b> injured or killed pedestrians under 18</small>\
</div>`).join('')}</div>${present(t.unknown_age_injured_or_killed_200m) ? `<p>${esc(t.unknown_age_injured_or_killed_200m)} injured or killed pedestrian records with unknown age in buffer.</p>` : ''}${present(t.crashes_100m) && present(t.crashes_300m) ? `<p>Reported counts at 100 m / 300 m: ${esc(t.crashes_100m)} / ${esc(t.crashes_300m)}.</p>` : ''}<a href="https://data.cityofnewyork.us/d/h9gi-nx95" target="_blank" rel="noopener noreferrer">NYPD crash data</a>\
</details>` : '';
    return `<section class="research-evidence">\
<h3>Reported records</h3>\
<p class="muted">${boxes.length} of 6 measures reported. Only available observations are shown; omitted measures are unknown, not zero. Counts describe reported observations, not a guarantee of safety.</p>${boxes.length ? `<div class="evidence-grid">${boxes.map(([label, v, scope, sourceName]) => `<div>\
<b class="evidence-label">${displayEsc(label)}</b> \
<strong class="evidence-value">${esc(v)}</strong> \
<small class="evidence-context">${displayEsc(scope)}</small> <a class="evidence-source-link" href="#method/source-heading">${displayEsc(sourceName)} · sources</a>\
</div>`).join('')}</div>` : ''}${mode === 'research' && normalized.some(present) ? `<details open class="research-index">\
<summary>Exploratory normalization${present(s.research.composite) ? ' and composite' : ''} - not a safety ranking</summary>\
<p>Relative research indices use adverse-measure midrank percentiles, except guardian agreement (actual percentage). Weights are provisional; incomplete evidence suppresses the composite. Do not use this index for admissions or safety decisions.</p>${present(s.research.composite) ? `<p>\
<b>${esc(s.research.composite)} / 100 exploratory index</b> · ${esc(s.research.coverage)}/6</p>` : ''}${metrics.map((m, i) => present(normalized[i]) ? `<div class="metric">\
<div>\
<span>${esc(m)} · ${weights[i]}%</span> \
<b>${esc(normalized[i])}</b>\
</div>\
<div class="bar"><i style="width:${normalized[i]}%;background:var(--ch-border-strong)"></i>\
</div>\
</div>` : '').join('')}</details>` : ''}${history}${histories || inspection || guardian || otherSurvey ? `<details open>\
<summary>Additional reported evidence</summary>${histories}${inspection}${guardian}${otherSurvey}</details>` : ''}</section>`;
}
function directoryMarkup(s) {
    const matches = programs.filter(p => hasProgram(s, p));
    const admissions = (s.admissions || []).filter(r => present(r.program) || present(r.method) || present(r.first_priority));
    const enrollment = (s.evidence?.enrollment || []).filter(r => present(r.students));
    const quality = s.evidence?.quality_safety_2024_25;
    return `${matches.length ? `<section class="stem-evidence">\
<h3>STEM programs listed in the directory</h3>\
<p class="muted">Reported in Fall 2026 NYCPS directory text. Confirm current offerings with the school.</p>\
<div class="program-grid">${matches.map(p => `<div>\
<b>${esc(p)}</b> \
<span class="program-state">Directory mention</span> ${present(s.program_evidence[p].excerpt) ? `<small>${displayEsc(s.program_evidence[p].excerpt)}</small>` : ''}</div>`).join('')}</div>\
</section>` : ''}${admissions.length ? `<details open>\
<summary>Admissions and eligibility</summary>${admissions.map(r => `<article class="directory-entry">${present(r.program) ? `<b>${displayEsc(r.program)}</b>` : ''}${present(r.method) ? `<p>${displayEsc(r.method)}</p>` : ''}${present(r.first_priority) ? `<p>${displayEsc(r.first_priority)}</p>` : ''}<small>${displayEsc(r.period)} · ${displayEsc(r.directory)}</small>\
</article>`).join('')}<p>Verify the current cycle and address eligibility with <a href="https://www.schools.nyc.gov/enrollment" target="_blank" rel="noopener noreferrer">NYC Public Schools</a>.</p>\
</details>` : ''}${enrollment.length || present(quality) ? `<details open>\
<summary>Enrollment and school quality records</summary>${enrollment.map(r => `<p>${displayEsc(r.year)}: ${esc(r.students)} enrolled</p>`).join('')}${present(quality) ? `<p>School Quality Report 2024-25 safety-positive field: ${esc(quality)}.</p>` : ''}<a href="https://infohub.nyced.org/reports/admissions-and-enrollment/directory-data" target="_blank" rel="noopener noreferrer">Official directory snapshot</a>\
</details>` : ''}<p class="muted">We show only the information available in the records. A missing program or measure does not mean it is absent. <a href="#method">Check research methods and coverage</a>.</p>`;
}
function metricBars(s) {
    return metrics.map((m, i) => `<div class="metric">\
<div>\
<span>${esc(m)} · ${weights[i]}%</span> \
<b>${val(s.metrics[i])}</b>\
</div>\
<div class="bar"><i style="width:${s.metrics[i] ?? 0}%;background:${color(s.metrics[i])}"></i>\
</div>\
</div>`).join('');
}
let currentDetailSchool = null;
async function detail(id) {
    const e = epoch, req = ++detailEpoch;
    currentDetailSchool = null;
    dialog.innerHTML = '<div class="drawer-head"><h2 id="detail-title">Opening school record</h2><button class="secondary" id="close" aria-label="Close school details">×</button></div><p role="status">Loading the school’s reported records…</p>';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    try {
        let s = await api('schools/' + encodeURIComponent(id));
        if (e !== epoch || req !== detailEpoch)
            return;
        currentDetailSchool = s;
        dialog.innerHTML = `<div class="drawer-head">\
<div>\
<div class="eyebrow">School record</div>\
<h2 id="detail-title">${displayEsc(s.name)}</h2>\
<p class="muted">${label(s)} · ${displayEsc(s.address || 'Address not available')}</p>\
</div>\
<button class="secondary" id="close" aria-label="Close school details">×</button>\
</div>${schoolProfileActions(s)}${realMode() ? `<div class="notice">${mode === 'research' ? 'Local research snapshot' : 'Historical records from public sources'} · Safety rankings not approved · ${displayEsc(s.period)}${s.coordinate_source ? ` · <a href="${safeLink(s.coordinate_source)}" target="_blank" rel="noopener noreferrer">Map location source</a>` : ''} · <a href="${safeLink(s.sector === 'private' ? s.source : 'https://www.schools.nyc.gov/schools/' + s.id.slice(2))}" target="_blank" rel="noopener noreferrer">School information</a>\
</div>${evidenceCompass(s)}${evidenceMarkup(s)}${directoryMarkup(s)}` : `<div class="notice">${mode === 'demo' ? 'Fictional demonstration record' : 'Reviewed identity only; safety evidence not yet validated'} · ${displayEsc(s.period)}</div>\
<div class="scorebig" style="color:${color(s.score)}">${s.score == null ? '<span class="unscored">Not scored</span>' : `${val(s.score)} <small class="metric-unit">/100</small>`}</div>\
<p>\
<b>${displayEsc(s.band)}</b> · ${s.coverage}/6 indicators</p>${all.find(r => r.id === s.id)?.rank ? `<p class="muted">Rank ${all.find(r => r.id === s.id).rank} within the current filtered results; not a citywide ranking.</p>` : ''}<h3>Understanding the score</h3>\
<p>${s.score == null ? 'Incomplete evidence prevents an overall score.' : `This demo combines six weighted indicators. Strongest measure: ${esc(metrics[s.metrics.indexOf(Math.max(...s.metrics))])}. Lowest measured indicator: ${esc(metrics[s.metrics.indexOf(Math.min(...s.metrics))])}.`}</p>${metricBars(s)}<h3>Supporting evidence</h3>\
<div class="evidence-grid">${['Child pedestrian collisions', 'General traffic collisions', 'Cafeteria inspections', 'Reported school incidents', 'Environmental observations', 'Safety survey responses'].map(t => `<div>\
<b>${t}</b> \
<span>Source records not available</span>\
</div>`).join('')}</div>\
<p class="muted">Illustrative indicator values are not incident counts. A missing record must not be interpreted as zero incidents.</p>\
<h3>STEM opportunities</h3>\
<p class="muted">${mode === 'demo' ? 'Program availability is fictional in this demonstration.' : 'Program availability has not been independently verified.'} Unknown information does not establish that a program is absent.</p>\
<div class="program-grid">${programs.map(p => `<div>\
<b>${esc(p)}</b> \
<span class="program-state ${esc(s.programs?.[p] || 'unknown')}">${esc(programLabel(s.programs?.[p]))}</span>\
</div>`).join('')}</div>\
<details open>\
<summary>Admissions and eligibility</summary>\
<p>Admissions priority has not been verified. Confirm eligibility using the <a href="https://www.schools.nyc.gov/enrollment" target="_blank" rel="noopener noreferrer">NYC Public Schools enrollment guidance</a>.</p>\
</details>\
<details open>\
<summary>Historical evidence and improvement opportunities</summary>\
<p>Historical trends and causal improvement estimates are not validated. Investigate the lowest measured indicator using source evidence before proposing an intervention. Individual indicator values are not evidence that an intervention will improve safety.</p>\
</details>\
<details open>\
<summary>Data provenance and coverage</summary>\
<p>Reporting period: ${displayEsc(s.period)}. ${s.coverage} of 6 proposed indicators are populated. ${s.source ? `<a href="${safeLink(s.source)}" rel="noopener noreferrer" target="_blank">Identity source</a>` : 'No official school record is attached to this demonstration.'}</p>\
</details>`}<p>${compareButton(s)} <a class="button" href="#compare" id="compare-link">Compare schools</a>\
</p>`;
        if (realMode()) dialog.insertAdjacentHTML("beforeend", historicalEvidence([s]));
        if (!dialog.open)
            dialog.showModal();
        dialog.scrollTop = 0;
        const title = dialog.querySelector("#detail-title");
        title.tabIndex = -1;
        title.focus({preventScroll:true});
        motion(dialog, [{ transform: 'translateX(100%)', opacity: 1 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    catch {
        if (e === epoch && req === detailEpoch && dialog.open) {
            dialog.innerHTML = '<div class="drawer-head"><h2 id="detail-title">School record unavailable</h2><button class="secondary" id="close" aria-label="Close school details">×</button></div><p role="alert">We couldn’t open this school’s record. Try again or close this window to return to your results.</p><button type="button" id="retry-detail">Try again</button>';
            $('#retry-detail').addEventListener('click',()=>detail(id),{once:true});
            $('#retry-detail').focus();
        }
    }
}

// #endregion

// #region 10 · COMPARE SCHOOLS - FILMSTRIP & SELECTION
// Catalog navigation, search, shortlist, selected school cards and focus.

let pickerEpoch = 0, pickerQuery = '', pickerFocus = null;
// Preserve catalog position when a school is selected or removed.
let filmstripOffset = 0, filmstripObserver;
function bindFilmstrip(results) {
    const previous = $('[data-filmstrip-step="-1"]'), next = $('[data-filmstrip-step="1"]');
    if (!previous || !next)
        return;
    const update = () => {
        const closed = !results.closest("details")?.open;
        previous.disabled = closed || results.scrollLeft <= 2;
        next.disabled = closed || results.scrollLeft + results.clientWidth >= results.scrollWidth - 2;
    };
    results.scrollLeft = filmstripOffset;
    results.onscroll = () => {
        filmstripOffset = results.scrollLeft;
        update();
    };
    for (const button of [previous, next])
        button.onclick = () => {
            const card = results.querySelector('.picker-option');
            const stride = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(results).columnGap || 0) : results.clientWidth;
            const count = Math.max(1, Math.floor(results.clientWidth / Math.max(1, stride)));
            results.scrollBy({ left: Number(button.dataset.filmstripStep) * stride * count, behavior: reduced() ? 'instant' : 'smooth' });
        };
    requestAnimationFrame(update);
    filmstripObserver?.disconnect();
    if (window.ResizeObserver) {
        filmstripObserver = new ResizeObserver(update);
        filmstripObserver.observe(results);
    }
    $('#picker-search').ontoggle = update;
}
async function loadPicker(q = pickerQuery) {
    if (arguments.length)
        filmstripOffset = 0;
    pickerQuery = q;
    const e = epoch, req = ++pickerEpoch;
    const results = $('#picker-results');
    if (!results)
        return;
    results.onscroll = null;
    filmstripObserver?.disconnect();
    if (arguments.length) {
        $('#picker-search').open = true;
        results.scrollLeft = 0;
    }
    results.setAttribute('aria-busy','true');
    results.textContent = 'Searching schools…';
    $('#picker-result-count').textContent = 'Searching…';
    for (const button of document.querySelectorAll('[data-filmstrip-step]'))
        button.disabled = true;
    try {
        const [catalog, selected] = await Promise.all([api('schools?' + new URLSearchParams({ q, limit: '24', ...(realMode() ? {sort:'name'} : {}) })), Promise.all(chosen.map(id => api('schools/' + encodeURIComponent(id)).catch(() => null)))]);
        if (e !== epoch || req !== pickerEpoch || !$('#picker-results'))
            return;
        $('#picker-slots').innerHTML = Array.from({ length: 4 }, (_, i) => {
            const school = selected[i];
            return chosen[i] && !school ? `<div class="picker-slot filled">\
<b>School record could not load</b>\
<button class="secondary small" data-picker="${esc(chosen[i])}">Remove</button>\
</div>` : school ? `<div class="picker-slot filled">\
<b>${displayEsc(school.name)}</b>\
<button class="secondary small" data-picker="${esc(school.id)}">Remove</button>\
</div>` : `<div class="picker-slot">\
<button type="button" class="slot-add" data-open-picker aria-label="Add school ${i + 1} (${i < 2 ? 'required' : 'optional'})">\
<span class="slot-add-copy">\
<span class="slot-plus">Add school</span> \
<small class="slot-requirement">${i < 2 ? 'Required' : 'Optional'}</small>\
</span>\
<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 4v12M4 10h12"/>\
</svg>\
</button>\
</div>`;
        }).join('');
        $('#picker-result-count').textContent = `${catalog.schools.length} shown${Number.isFinite(catalog.total) ? ' · ' + catalog.total.toLocaleString() + ' matching' : ''}`;
        results.innerHTML = catalog.schools.length ? catalog.schools.map(r => `<article class="picker-option">\
<div>\
<b>${displayEsc(r.name)}</b> \
<small>${label(r)}</small>\
</div>\
<button class="secondary small" data-picker="${esc(r.id)}" aria-pressed="${chosen.includes(r.id)}" ${chosen.length >= 4 && !chosen.includes(r.id) ? 'disabled' : ''}>${chosen.includes(r.id) ? 'Remove' : 'Add school'}</button>\
</article>`).join('') : '<p class="notice">No schools match this search. Try a shorter name, a school address or a ZIP code.</p><div class="recovery-actions"><button type="button" class="secondary" data-scroll="picker-form">Edit search</button><button type="button" class="secondary" data-clear-picker>Clear search</button></div>';
        $('#filmstrip-hint').textContent = catalog.total > catalog.schools.length ? 'First 24 matches. Narrow your search to find a specific school.' : catalog.schools.length ? 'Scroll sideways or use Previous and Next to browse schools.' : 'Try a different school name or ZIP.';
        results.setAttribute('aria-busy','false');
        bindFilmstrip(results);
        if (pickerFocus) {
            Array.from(results.querySelectorAll('[data-picker]')).find(b => b.dataset.picker === pickerFocus)?.focus({ preventScroll: true });
            pickerFocus = null;
        }
    }
    catch {
        if (e === epoch && req === pickerEpoch) {
            results.setAttribute('aria-busy','false');
            results.innerHTML = '<p role="alert">We couldn’t load the school list. Your search and selected schools have not changed.</p><button type="button" class="secondary" id="retry-picker">Try again</button>';
            $('#retry-picker').addEventListener('click',()=>loadPicker(pickerQuery),{once:true});
            $('#picker-result-count').textContent = 'School list unavailable';
        }
    }
}

// #endregion

// #region 11 · COMPARE SCHOOLS PAGE
// Main headline, comparison workspace, practical guidance, visit questions and comparison table.

// Export only displayed evidence; guard spreadsheet formula prefixes.
function csvField(value) {
    let text = String(value ?? '').replace(/\r?\n/g, ' ').trim();
    if (/^[=+@-]/.test(text) && !/^-?\d+(?:\.\d+)?$/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
}
function exportComparison() {
    const table = $('#comparison table');
    if (!table) return;
    const lines = [
        ['Scholytics comparison', mode === 'demo' ? 'FICTIONAL DEMONSTRATION DATA' : mode === 'research' ? 'LOCAL EXPLORATORY RESEARCH' : 'SOURCE-LINKED EVIDENCE'],
        ['Limitations', 'Public safety rankings are not approved. Missing evidence is not zero. Verify current admissions and programs with schools.'],
        ['Source', 'Scholytics bundled snapshot; reporting periods are listed in the comparison.']
    ];
    for (const row of table.rows) {
        lines.push(Array.from(row.cells, cell => {
            const copy = cell.cloneNode(true);
            copy.querySelectorAll('button,svg,.bar,[aria-hidden="true"]').forEach(node => node.remove());
            return displayText(copy.textContent).replace(/\s+/g, ' ').trim();
        }));
    }
    const blob = new Blob(['\ufeff' + lines.map(row => row.map(csvField).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url;
    link.download = 'scholytics-comparison.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Comparison downloaded.');
}
async function compareScreen() {
    let e = epoch;
    main.innerHTML = `<section class="wrap compare-page">\
<div class="compare-stage editorial-heading filmstrip-stage">\
<div class="landing-screen"><div class="filmstrip-banner landing-hero landing-compare" style="--landing-image:url('/assets/landing-compare.webp')">\
<div class="compare-hero-copy landing-copy">\
<div class="eyebrow">COMPARATIVE RESEARCH</div>\
<h1>Compare your school options</h1>\
<h2 class="landing-headline">Review records side by side.</h2>\
<p class="landing-lead"><strong>Choose two to four schools you want to learn more about.</strong> See their records together, find missing information and check what you still need to ask.</p>\
<div class="landing-highlights"><div><h3>2–4 schools</h3><p>Side-by-side review</p></div><div><h3>6 measures</h3><p>Evidence and gaps</p></div><div><h3>School visits</h3><p>Visit questions</p></div></div>\
<section class="landing-context"><h3>Check matching dates</h3><p>Review the same measures and reporting periods. Check what was counted and how many students or survey responses the numbers represent.</p></section><section class="landing-context"><h3>See what is missing</h3><p>Check which records are available for each school, including traffic, incidents, air quality and family surveys. Open individual records to see their sources and dates.</p></section><section class="landing-context"><h3>Decide what to check next</h3><p>Use your findings to ask about current admissions, transportation, learning programs and student support. </p></section><p class="landing-note">Missing records do not mean zero incidents. These are records, not school rankings.</p>\
<div class="action-row landing-actions"><button type="button" data-scroll="picker-form">Choose schools</button><a class="button secondary" href="#map">Explore maps</a></div>\
</div>\
</div>\
<section id="compare-picker" class="panel compare-picker landing-picker" aria-label="Choose schools">\
<div class="filmstrip-catalog-head">\
<h2>Find schools to compare</h2>\
<form id="picker-form">\
<label><span class="sr-only">School name, address or ZIP</span><input name="picker-q" value="${esc(pickerQuery)}" placeholder="Name, address or ZIP" maxlength="150">\
</label>\
<button>Search schools</button>\
</form>\
</div>\
<p class="section-purpose"><strong>Start with two schools.</strong> Search by name or ZIP code and add schools to your shortlist. You can compare up to four and change your choices at any time.</p>\
<div class="picker-slot-group">\
<div class="premiere-shortlist-title">\
<h3>Your shortlist</h3>\
<div class="shortlist-status" role="status">\
<span class="picker-count">${chosen.length} / 4 selected</span>\
<div class="shortlist-progress" aria-hidden="true">${Array.from({ length: 4 }, (_, i) => `<i class="${i < chosen.length ? 'selected' : ''}"></i>`).join('')}</div>\
</div>\
</div>\
<div class="picker-slots" id="picker-slots">${Array.from({ length: 4 }, (_, i) => `<div class="picker-slot">\
<button type="button" class="slot-add" data-open-picker aria-label="Add school ${i + 1} (${i < 2 ? 'required' : 'optional'})">\
<span class="slot-add-copy">\
<span class="slot-plus">Add school</span> \
<small class="slot-requirement">${i < 2 ? 'Required' : 'Optional'}</small>\
</span>\
<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 4v12M4 10h12"/>\
</svg>\
</button>\
</div>`).join('')}</div>\
<div class="compare-picker-footer">\
<p class="shortlist-help compare-next-help" role="status">${chosen.length < 2 ? `Add ${2 - chosen.length} more ${chosen.length === 1 ? 'school' : 'schools'} to compare.` : 'Your comparison is ready.'}</p>\
<button type="button" class="compare-review-button" data-scroll="comparison" ${chosen.length < 2 ? 'disabled' : ''}>Review comparison</button>\
</div>\
</div>\
</section>\
</div>\
<section class="panel compare-picker catalog-panel" aria-label="School catalog">\
<div class="filmstrip-catalog">\
<details id="picker-search" open>\
<summary>\
<span>Browse school catalog</span> \
<span id="picker-result-count" role="status">Loading…</span>\
<svg class="catalog-chevron" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/>\
</svg>\
</summary>\
<div class="filmstrip-controls">\
<span id="filmstrip-hint" class="filmstrip-caption">Browse schools or search by name.</span>\
<div class="filmstrip-arrows">\
<button type="button" class="secondary small" data-filmstrip-step="-1" aria-label="Previous school cards" disabled>Previous</button>\
<button type="button" class="secondary small" data-filmstrip-step="1" aria-label="Next school cards" disabled>Next</button>\
</div>\
</div>\
<div id="picker-results" aria-live="polite" tabindex="0" role="region" aria-label="School search results" aria-describedby="filmstrip-hint">Loading schools…</div>\
</details>\
</div>\
</section>\
</div>\
<div id="comparison" class="panel" ${chosen.length < 2 ? 'hidden' : ''}>Loading records for your selected schools…</div>\
</section>`;
    let target = $('#comparison');
    loadPicker();
    if (chosen.length < 2) {
        target.innerHTML = `<p>Select at least two schools to see records side by side.</p>`;
        return;
    }
    try {
        let { schools } = await api('compare?ids=' + encodeURIComponent(chosen.join(',')));
        if (e !== epoch)
            return;
        let row = (name, fn) => `<tr>\
<th scope="row">${esc(name)}</th>${schools.map(s => `<td>${fn(s)}</td>`).join('')}</tr>`;
        const reportedRow = (name, fn) => schools.some(s => present(fn(s))) ? row(name, s => countVal(fn(s))) : '';
        const measureRow = (name, fn) => row(name, s => countVal(fn(s)));
        const stemRows = programs.filter(p => schools.some(s => hasProgram(s, p)));
        target.innerHTML = `<div class="reading-intro"><h2>School comparison results</h2><p>Read across each row to compare the same measure. <strong>Not reported</strong> means unknown, not zero. On small screens, swipe the table to see more schools.</p></div><div class="tablewrap" tabindex="0" role="region" aria-label="School comparison table, scroll horizontally">\
<table><caption class="sr-only">Selected schools: reported measures and STEM directory mentions</caption>\
<thead>\
<tr>\
<th scope="col">What is reported</th>${schools.map(s => `<th scope="col">${displayEsc(s.name)} <div class="muted">${label(s)}</div>\
<button type="button" class="secondary small" data-detail="${esc(s.id)}">School record</button> <button class="secondary small" data-remove="${esc(s.id)}">Remove</button>\
</th>`).join('')}</tr>\
</thead>\
<tbody>${realMode() ? '' : row('Overall score', score)}${row('Measures reported (out of 6)', s => `${realMode() ? observedCount(s) : s.coverage}/6`)}${realMode() ? '' : row('Local rank', () => 'Depends on current map filters')}${row('Grade range', s => range(s))}${row('School type', s => esc(sectorName(s)))}${row('District', s => esc(s.district))}${row('Reporting period', s => displayEsc(s.period))}<tr class="section">\
<th colspan="${schools.length + 1}">${realMode() ? 'Six types of reported records' : 'Six weighted safety indicators'}</th>\
</tr>${realMode() ? [
            ['Child pedestrians injured / killed (200 m)', s => s.evidence?.traffic?.child_injured_or_killed_200m], ['Reported incident categories per 100 (2024-25)', s => s.evidence?.incidents?.annual?.find(r => r.year === '2024-2025')?.rate_per_100], ['Coded violations per latest permit visit', s => s.evidence?.cafeteria?.codes_per_latest_visit], ['Crashes (200 m, 2023-25)', s => s.evidence?.traffic?.crashes_200m], ['Community district PM2.5 (2024, µg/m³)', s => s.evidence?.air?.pm25_ug_m3?.toFixed(2)], ['Guardian agreement (2026, %)', s => s.evidence?.survey?.guardian_q27?.positive_pct]
        ].map(([n, fn]) => measureRow(n, fn)).join('') + (mode === 'research' ? reportedRow('Exploratory composite - not a safety score', s => s.research?.composite) : '') : metrics.map((m, i) => row(m + ' · ' + weights[i] + '%', s => `${val(s.metrics[i])}<div class="bar"><i style="width:${s.metrics[i] ?? 0}%"></i>\
</div>`)).join('')}${realMode() ? (stemRows.length ? `<tr class="section">\
<th colspan="${schools.length + 1}">STEM directory mentions · confirm with school</th>\
</tr>${stemRows.map(p => row(p, s => hasProgram(s, p) ? 'Directory mention' : 'Not reported')).join('')}` : '') + reportedRow('Admissions (verify current eligibility)', s => (s.admissions || []).map(a => a.method || a.program).filter(present).slice(0, 3).join('; ')) + row('Crashes within 100 m (2023-25)', s => countVal(s.evidence?.traffic?.crashes_100m)) + row('Crashes within 300 m (2023-25)', s => countVal(s.evidence?.traffic?.crashes_300m)) + reportedRow('Historical crashes', s => (s.evidence?.traffic?.annual || []).map(r => r.year + ': ' + r.crashes).join(' · ')) + reportedRow('Cafeteria inspection dates', s => s.evidence?.cafeteria?.latest_inspection_dates?.join(', ')) : `<tr class="section">\
<th colspan="${schools.length + 1}">STEM opportunities (not scored)</th>\
</tr>${programs.map(p => row(p, s => esc(programLabel(s.programs?.[p])))).join('')}${row('Admissions', () => 'Not verified')}${row('Historical crashes', () => 'Not validated')}${row('Cafeteria inspection dates', () => 'Not retrieved')}${row('Environmental observations', () => 'Not retrieved')}`}</tbody>\
</table>\
</div>\
<section class="comparison-insights" aria-labelledby="difference-title">\
<h2 id="difference-title">Understand the differences</h2>\
<p class="muted">${realMode() ? 'All six measures are shown, including missing observations. Mixed periods, shared sites and exposure differences limit comparison; this is not a validated safety ranking.' : 'Weighted contributions show arithmetic, not causes. No recommendation or safety guarantee is implied.'}</p>${realMode() ? '' : schools.flatMap((a, i) => schools.slice(i + 1).map(b => {
            if (a.score == null || b.score == null)
                return `<article class="notice">\
<b>${displayEsc(a.name)} and ${displayEsc(b.name)}</b>\
<p>Insufficient evidence to compare overall scores.</p>\
</article>`;
            const diff = a.score - b.score, contrib = metrics.map((m, k) => ({ name: m, points: (a.metrics[k] - b.metrics[k]) * weights[k] / 100 })).sort((x, y) => Math.abs(y.points) - Math.abs(x.points));
            return `<article class="notice">\
<b>${displayEsc(a.name)} and ${displayEsc(b.name)}</b>\
<p>${diff === 0 ? 'Equal displayed scores.' : `${displayEsc(diff > 0 ? a.name : b.name)} has a ${Math.abs(diff).toFixed(1)} point higher illustrative score.`}</p>\
<details open>\
<summary>View weighted indicator differences</summary>${contrib.map(c => `<div class="difference-row">\
<span>${displayEsc(c.name)}</span> \
<strong>${c.points > 0 ? '+' : ''}${c.points.toFixed(2)} pts</strong>\
</div>`).join('')}<small>Positive values favor the first school; negative values favor the second. Rounding can affect the total.</small>\
</details>\
</article>`;
        })).join('')}</section>`;
        if (realMode()) target.insertAdjacentHTML("beforeend", historicalEvidence(schools,false));
    }
    catch {
        if (e === epoch) {
            target.innerHTML = '<p role="alert">We couldn’t load the comparison. Your selected schools have not changed. Try again or remove a school and choose another.</p><button type="button" class="secondary" id="retry-comparison">Try comparison again</button>';
            $('#retry-comparison').addEventListener('click',()=>render({ preserveScroll: true }),{once:true});
        }
    }
}

// #endregion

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

// Family decision tools. Share only public identifiers, and only on explicit request.
// No family profile, search terms, address, dates or research composite are included.
function comparisonShareTools() {
    return `<button type="button" class="secondary small" id="share-evidence-comparison">Share comparison</button><button type="button" class="secondary small" id="print-evidence-comparison">Print report</button>`;
}
function comparisonSharePanel() {
    return `<p class="decision-caption">Share school selections, not a rating. Reports include the snapshot's reporting periods.</p><div id="comparison-share-panel" hidden><label>Comparison link<input id="comparison-share-url" type="url" readonly></label><button type="button" class="secondary small" id="copy-evidence-link">Copy link</button><p class="decision-caption">Anyone with this link can see the selected schools. It works on this site's evidence-mode deployment, not across unrelated local servers.</p><p id="comparison-share-status" role="status"></p></div>`;
}
function sharedComparisonIds(hash) {
    if (!hash.startsWith('#compare/shared/evidence/')) return null;
    const text = hash.slice('#compare/shared/evidence/'.length);
    if (text.length > 256) return null;
    const ids = text.split(',');
    return ids.length >= 2 && ids.length <= 4 && new Set(ids).size === ids.length && ids.every(id => /^[A-Za-z0-9_-]{1,64}$/.test(id)) ? ids : null;
}
function comparisonLink(base,ids){
    if(!/^https?:$/.test(base.protocol))return null;
    const hash='#compare/shared/evidence/'+ids.join(',');
    return sharedComparisonIds(hash)?base.origin+base.pathname+hash:null;
}
async function showSharedComparison(hash) {
    const routeEpoch = epoch, ids = sharedComparisonIds(hash);
    const panel = document.createElement('section');
    panel.className = 'shared-comparison-notice'; panel.setAttribute('aria-labelledby','shared-comparison-title');
    panel.innerHTML = '<h2 id="shared-comparison-title">Shared school selection</h2><p role="status">Checking the link against this catalog…</p>';
    $('.compare-page').prepend(panel);
    if (mode !== 'evidence' || !ids) {
        panel.querySelector('p').textContent = 'This link is invalid or requires evidence mode. Your current selection has not changed.'; return;
    }
    try {
        const response = await api('compare?ids=' + encodeURIComponent(ids.join(',')));
        if (epoch !== routeEpoch || location.hash !== hash) return;
        if (response.mode !== 'evidence' || response.schools?.length !== ids.length || response.schools.some((s,i)=>s.id!==ids[i] || typeof s.name!=='string')) throw Error('Invalid records');
        panel.innerHTML = `<h2 id="shared-comparison-title">Open a shared comparison</h2><p>These schools were selected by the sender, not recommended by Scholytics. Loading them replaces your current comparison selection.</p><ul>${response.schools.map(s=>`<li>${displayEsc(s.name)}</li>`).join('')}</ul><div class="decision-actions"><button type="button" id="load-shared-selection">Load these schools</button><a class="button secondary" href="#compare">Keep my selection</a></div>`;
        panel.querySelector('#load-shared-selection').addEventListener('click',()=>{
            if(epoch!==routeEpoch || location.hash!==hash)return;
            chosen = [...ids]; persistShortlist();
            updateCount();go('compare');
        });
    } catch {
        if(epoch===routeEpoch && panel.isConnected)panel.querySelector('p').textContent='Some schools are unavailable in this snapshot, or the catalog could not be reached. Your selection has not changed.';
    }
}
function sourcePeriodNote(id){
    // Periods represented by the frozen analysis, not publication/retrieval timestamps.
    const periods={collisions:'2023-2025 collision cohort',persons:'2023-2025 pedestrian cohort',ssec:'2024-25 incident rate used in comparison',air:'2024 community district PM2.5',survey:'2026 guardian survey',directory:'Fall 2026 directory mentions',elementary_zones:'2024-25 zone boundaries',middle_zones:'2024-25 zone boundaries'};
    return periods[id]?`<small class="source-period-note">Evidence period: ${esc(periods[id])} · historical snapshot, not live status.</small>`:'';
}
document.addEventListener('click',async e=>{
    const b=e.target.closest('#share-evidence-comparison,#copy-evidence-link,#print-evidence-comparison');if(!b||mode!=='evidence')return;
    if(b.id==='print-evidence-comparison'){if($('#comparison table'))window.print();return;}
    const panel=$('#comparison-share-panel'), field=$('#comparison-share-url'), status=$('#comparison-share-status');if(!panel||!field)return;
    if(b.id==='share-evidence-comparison'){
        const url=comparisonLink(location,chosen);if(!url||!$('#comparison table'))return;
        field.value=url;panel.hidden=false;field.focus();field.select();return;
    }
    try {if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(field.value);if(status.isConnected)status.textContent='Link copied.';}
    catch {if(field.isConnected){field.focus();field.select();status.textContent='We couldn’t copy automatically. Copy the selected link yourself.';}}
});

// Public school profiles use only a catalog identifier; no search or family state.
function publicProfileId(hash) {
    const match = /^#map\/school\/([A-Za-z0-9_-]{1,64})$/.exec(hash);
    return match ? match[1] : null;
}
function publicProfileLink(base, id) {
    const hash = '#map/school/' + id;
    return /^https?:$/.test(base.protocol) && publicProfileId(hash) ? base.origin + base.pathname + hash : null;
}
function schoolProfileActions(s) {
    if (mode !== 'evidence') return '';
    return `<div class="profile-actions"><button type="button" class="secondary" id="download-school-evidence">Download evidence summary</button>${publicProfileLink(location,s.id) ? '<button type="button" class="secondary" id="share-school-profile">Share school profile</button>' : ''}<div id="school-profile-share" hidden><label>School profile link<input id="school-profile-url" type="url" readonly></label><button type="button" class="secondary" id="copy-school-profile">Copy link</button><p class="decision-caption">Includes only the public school identifier. The recipient needs access to this site's evidence-mode deployment.</p></div><p id="school-profile-status" role="status"></p></div>`;
}
function schoolEvidenceSummary(s) {
    const clean = value => String(value ?? 'Not reported').replace(/[\r\n]+/g, ' ');
    const lines = ['SCHOLYTICS | School evidence summary',clean(s.name),'School identifier: '+clean(s.id),'Borough: '+clean(s.borough),'Address: '+clean(s.address),'Snapshot: '+clean(s.period),'','Independent academic research. Historical observations are not a safety rating, prediction or admissions recommendation. Missing means unknown, not zero. Confirm current information with the school.',''];
    const measures = evidenceMeasures(s);
    lines.push(`${observedCount(s)} of ${measures.length} evidence measures reported. Coverage is not a measure of school quality.`,'');
    for (const m of measures) lines.push(m.name+': '+(present(m.value)?clean(m.value):'Not reported'),m.scope,'Ask: '+m.question,'');
    lines.push('Official sources:','NYC Public Schools: https://www.schools.nyc.gov/','NYC Open Data: https://opendata.cityofnewyork.us/','New York State Education Department: https://www.nysed.gov/','See Scholytics Research & Methodology for full source records and limitations.','');
    return displayText(lines.join('\n'));
}
document.addEventListener('click', async e => {
    const button=e.target.closest('#download-school-evidence,#share-school-profile,#copy-school-profile');
    if (!button || mode !== 'evidence' || !dialog.open || !currentDetailSchool) return;
    const school=currentDetailSchool, status=$('#school-profile-status');
    if (button.id==='download-school-evidence') {
        const url=URL.createObjectURL(new Blob([schoolEvidenceSummary(school)],{type:'text/plain;charset=utf-8'}));
        const a=document.createElement('a');a.href=url;a.download='scholytics-school-evidence.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
        status.textContent='Evidence summary download started.';return;
    }
    const field=$('#school-profile-url'),panel=$('#school-profile-share');
    const link=publicProfileLink(location,school.id);if(!link||!field||!panel)return;
    if (button.id==='share-school-profile') {field.value=link;panel.hidden=false;field.focus();field.select();return;}
    try {if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(link);if(status.isConnected)status.textContent='Link copied.';}
    catch {if(field.isConnected){field.focus();field.select();status.textContent='We couldn’t copy automatically. Copy the selected link yourself.';}}
});
// Public release enhancements. All calculations use the existing frozen evidence.
const releaseLabels={child:'Child pedestrian',incidents:'Reported school incidents',cafeteria:'Cafeteria inspections',traffic:'Traffic collisions',air:'Area air quality',survey:'Guardian survey'};
function historicalEvidence(schools,includeRadius=true){
 const years=[2023,2024,2025];const value=(s,y)=>s.evidence?.traffic?.annual?.find(a=>a.year===y)?.crashes;
 const max=Math.max(1,...schools.flatMap(s=>years.map(y=>value(s,y)??0)));
 const cells=schools.map(s=>`<article><h4>${displayEsc(s.name)}</h4>${years.map(y=>{const v=value(s,y);return `<div class="historical-row"><span>${y}</span><span class="history-track" aria-hidden="true"><i style="width:${v==null?0:100*v/max}%"></i></span><b>${v==null?'Not reported':esc(v)}</b></div>`;}).join('')}</article>`).join('');
 const radius=schools.map(s=>{const t=s.evidence?.traffic||{};return `<tr><th scope="row">${displayEsc(s.name)}</th>${[100,200,300].map(r=>`<td>${esc(t['crashes_'+r+'m']??'Not reported')}</td>`).join('')}</tr>`;}).join('');
 return `<section class="panel release-panel"><h3>Historical traffic evidence</h3><p>Reported nearby collisions within 200 m, by calendar year. All bars share the same count scale. These counts do not account for how many people walk or drive nearby. A change in count does not prove a change in school safety.</p><div class="history-grid">${cells}</div>${includeRadius?`<h3>How distance changes the traffic counts</h3><p>Reported crashes, 2023-2025, within alternative straight-line radii. Larger radii include more area; they are not comparable risk scores.</p><div class="tablewrap" tabindex="0" role="region" aria-label="Radius sensitivity table"><table><thead><tr><th scope="col">School</th><th scope="col">100 m</th><th scope="col">200 m</th><th scope="col">300 m</th></tr></thead><tbody>${radius}</tbody></table></div>`:''}<p class="muted">Source: <a href="https://data.cityofnewyork.us/Public-Safety/Motor-Vehicle-Collisions-Crashes/h9gi-nx95/" target="_blank" rel="noopener noreferrer">NYPD collision records</a>. See <a href="#method">Research &amp; Methodology</a> for limitations.</p></section>`;
}
function enhanceReleasePage(p){
 const pageEpoch=epoch;
 if(p==='home'||p==='method'){
  const panel=document.createElement('section');panel.className='wrap release-panel';panel.id='release-quality';panel.innerHTML=`<div class="eyebrow">Release transparency</div><h2>What records are available?</h2><p><strong>Check how much information is available.</strong> These totals show how many schools have records for each measure, not how safe the schools are. This is independent academic research, not a ranking or admissions decision.</p><div class="quality-live" role="status">${mode==='evidence'?'Checking the historical dataset…':'Quality statistics are available in the real evidence mode.'}</div><p>Independent scientific review, accessibility evaluation, production security review and redistribution approval remain pending. <a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener noreferrer">Accessibility target: WCAG 2.2 AA</a>.</p>${p==='method'?'<div class="release-governance"><article><h3>Privacy and governance</h3><p>Shortlists stay in this browser. An explicitly consented address lookup sends the entered address to NYC Planning GeoSearch. Online street tiles are requested from OpenStreetMap. No public composite or individual pedestrian records are served by the API. Contact the project maintainers through your existing project channel for corrections; a public contact address has not been verified.</p></article><article><h3>Release history</h3><p>Version 14: clearer family guidance and consistent layouts. The historical observations are unchanged. Public indexing is disabled pending team approval.</p></article></div>':''}`;
  if(p==='home')main.querySelector('.home-screen').append(panel);else { panel.className='panel release-panel method-release-panel'; main.querySelector('.method-page').append(panel); }
  if(p==='method')panel.insertAdjacentHTML('beforeend',`<div class="release-language"><h3>Family language notes</h3><p>Brief translated guidance; this is not a fully translated interface. Translations require human review before public release.</p><div class="language-notes"><article lang="zh-Hans"><h4>简体中文</h4><p>按学校名称、地址或邮政编码搜索学校。历史记录不代表当前安全状况。缺失数据不等于零。请向学校确认最新的入学信息。</p></article><article lang="bn"><h4>বাংলা</h4><p>স্কুলের নাম, ঠিকানা বা জিপ কোড দিয়ে খুঁজুন। ঐতিহাসিক তথ্য বর্তমান নিরাপত্তার নিশ্চয়তা নয়। অনুপস্থিত তথ্যকে শূন্য ধরে নেবেন না। ভর্তির বর্তমান তথ্য স্কুল থেকে যাচাই করুন।</p></article></div></div>`);
  if(mode==='evidence') {
   const live=panel.querySelector('.quality-live');
   const valid=q=>q && Number.isSafeInteger(q.mapped) && q.mapped>0 && [q.unmapped,q.complete,q.source_families].every(v=>Number.isSafeInteger(v)&&v>=0) && q.complete<=q.mapped && typeof q.traffic_period==='string' && Object.keys(releaseLabels).every(k=>Number.isSafeInteger(q.coverage?.[k])&&q.coverage[k]>=0&&q.coverage[k]<=q.mapped);
   const draw=(q,bundled=false)=>{if(epoch!==pageEpoch||!panel.isConnected)return;live.innerHTML=`<div class="quality-stats">${[['Mapped schools',q.mapped],['School records without a map point',q.unmapped],['All six measures reported',q.complete],['Groups of public sources',q.source_families]].map(([k,v])=>`<div><strong>${v.toLocaleString()}</strong><span>${k}</span></div>`).join('')}</div><div class="quality-coverage">${Object.entries(releaseLabels).map(([k,label])=>`<div><span>${label}</span><progress max="${q.mapped}" value="${q.coverage[k]}" aria-label="${label} reporting coverage"></progress><b>${q.coverage[k].toLocaleString()} / ${q.mapped.toLocaleString()}</b></div>`).join('')}</div><p>Traffic evidence: ${displayEsc(q.traffic_period)}. Having more records does not mean a school is better or safer. Private school coverage is incomplete.${bundled?' We’re showing figures from the included historical dataset because the statistics service could not load.':''}</p>`;};
   // Render the released aggregate immediately, then prefer a valid server response.
   draw(frozenAggregates.quality);
   api('evidence-quality').then(q=>{if(!valid(q))throw Error('Invalid aggregate response');draw(q);}).catch(()=>draw(frozenAggregates.quality,true));
  }
 }
}
/* Explicit research reading routes. Every original panel stays in the full document,
   and every subsection is a direct link, rather than a collapsed disclosure. */
function organizeResearchReading(section) {
    const page = main.querySelector('.method-page');
    if (!page) return;
    const chapters = [
        ['framework','Research framework','Learn how the proposed model works'],
        ['measures','Measures & family guidance','Learn what each type of record can tell you'],
        ['audit','Coverage & governance','Check which records are missing and why'],
        ['publishers','Publisher directory','Find original records and dates'],
        ['release','Release transparency','See what we checked and what still needs review']
    ];
    const groups = {
        framework: ['.research-weights','.research-board','[aria-labelledby="research-questions"]','.method-explain'],
        measures: ['[aria-labelledby="data-use-title"]','.family-language-guide','.indicator-section','.research-practice'],
        audit: ['#research-summary','[aria-labelledby="evidence-coverage-title"]','.method-governance'],
        publishers: ['.method-sources'],
        release: ['#release-quality']
    };
    const panels = Object.entries(groups).flatMap(([key, selectors]) => selectors.map(s=>[key, main.querySelector(s)]).filter(([,el])=>el));
    const anchor = section && document.getElementById(section);
    const view = section === 'full-document' ? section : chapters.some(c=>c[0]===section) ? section : panels.find(([,el])=>anchor && el.contains(anchor))?.[0] || 'framework';
    main.dataset.methodView = view;
    const chapterPage = Boolean(section);
    main.toggleAttribute('data-chapter-page', chapterPage);
    const opening = page.querySelector('.method-stage > .landing-screen');
    opening.hidden = chapterPage;
    for (const [key,el] of panels) {
        el.dataset.readingChapter = key;
        el.hidden = view !== 'full-document' && view !== key;
    }
    // Present the indicator definitions before the practical family guidance.
    const body = page.querySelector('.method-body');
    if (body) body.prepend(body.querySelector('.indicator-section'));
    const nav = document.createElement('nav');
    nav.className = 'editorial-reading-nav'; nav.setAttribute('aria-label','Research reading chapters');
    const active = chapters.find(c=>c[0]===view);
    nav.innerHTML = `${chapterPage ? '<a class="research-back" href="#method">Research &amp; Methodology</a><h1 id="chapter-title" tabindex="-1">'+(active ? active[1] : 'Complete research document')+'</h1>' : '<h2>Explore the research</h2>'}<p>${chapterPage ? (active ? active[2] : 'All research methods, measures, sources and limitations in one document.') : 'Choose a topic to read it on its own, or open the complete document.'}</p><div class="editorial-reading-links">${chapters.map(([key,title,desc])=>`<a href="#method/${key}" ${view===key?'aria-current="page"':''}><strong>${title}</strong><small>${desc}</small></a>`).join('')}</div><div class="editorial-reading-bottom"><a href="#method/full-document" ${view==='full-document'?'aria-current="page"':''}>Read the complete methodology</a></div>`;
    opening.after(nav);
}
let lastRenderedProfileHash = null;
function render({ preserveScroll = false } = {}) {
    const savedScroll = window.scrollY;
    const oldFocus = document.activeElement;
    const oldField = preserveScroll && main.contains(oldFocus) && oldFocus.matches("input[name],select[name],button[id]") ? {name:oldFocus.getAttribute("name"),id:oldFocus.id} : null;
    closeExpandedWorkspace();
    homeMapObserver?.disconnect();
    mapListRequest?.abort();
    layerRequest?.abort();
    suggestionRequest?.abort();
    clearTimeout(suggestionTimer);
    main.getAnimations().forEach(a => a.cancel());
    epoch++;
    detailEpoch++;
    if (dialog.open) {
        dialog.close();
    }
    let [p, section] = (location.hash.slice(1) || ({'/explore':'map','/compare':'compare','/methodology':'method'}[location.pathname] || 'home')).split('/');
    if (!routes.includes(p))
        p = 'home';
    if (p === 'map' && section === 'view' && mode === 'evidence') {
        const params=new URLSearchParams(location.hash.split('/').slice(2).join('/'));filters={};activeOrigin=null;pageOffset=0;
        if(['Bronx','Brooklyn','Manhattan','Queens','Staten Island'].includes(params.get('borough')))filters.borough=params.get('borough');
        if(['public','charter','private'].includes(params.get('sector')))filters.sector=params.get('sector');
        if(/^[0-8]$/.test(params.get('grade')||''))filters.grade=params.get('grade');
        mapMeasure=measureOptions().some(([v])=>v===params.get('measure'))?params.get('measure'):'';filters.sort=mapMeasure||'name';
        mapLayer=Object.hasOwn(layerChoices,params.get('layer'))?params.get('layer'):'';layerGeometry=null;mapWorkspaceView='both';
    }
    if (p === 'map' && section === 'measure' && !preserveScroll) { const key = location.hash.split('/')[2]; if (measureOptions().some(([v]) => v === key)) { if(previousPage==='home'){filters={};activeOrigin=null;pageOffset=0;} mapWorkspaceView='both'; mapMeasure = key; filters = {...filters, sort:key}; } }
    if (previousPage === 'compare')
        filmstripObserver?.disconnect();
    if (p === 'compare' && previousPage !== p)
        filmstripOffset = 0;
    document.querySelectorAll('header nav a,.mobile-dock a,footer nav a').forEach(a => a.getAttribute('href') === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    ({ home, map: mapScreen, compare: compareScreen, method: methodology }[p])();
    // Keep the next action in the actual reading and keyboard order, before supporting detail.
    const lead = main.querySelector(".landing-copy > .landing-lead");
    const actions = main.querySelector(".landing-copy > :is(.action-row,.map-landing-actions,.research-banner-actions)");
    if (lead && actions) lead.after(actions);
    enhanceReleasePage(p);
    if (p === 'method') organizeResearchReading(section);
    else { delete main.dataset.methodView; main.removeAttribute('data-chapter-page'); }
    // One reading pattern for the content below all four approved openings.
    const readingSections = {
        home: '.themes,.home-capabilities,.process,#release-quality',
        map: '.map-filter-panel,#map-workspace-shell,.map-guide,.map-notes',
        compare: '#compare-picker,.catalog-panel,#comparison',
        method: '.editorial-reading-nav,.research-weights,.research-principles,#research-summary,.method-body > .panel,#release-quality'
    };
    main.querySelectorAll(readingSections[p]).forEach(el=>el.classList.add('reading-section'));
    // Put practical guidance before the detailed technical map notes.
    if(p==='map'){const notes=main.querySelector('.map-notes');if(notes)main.querySelector('.map-page').append(notes);}
    const changed = p !== previousPage;
    previousPage = p;
    main.dataset.page = p;
    if (pageScenes[p]) main.style.setProperty('--page-photo', `url('${pageScenes[p]}')`);
    else main.style.removeProperty('--page-photo');
    const description = {home:'Explore NYC school records and prepare informed questions.',map:'Find schools by location, grade and available evidence.',compare:'Compare two to four schools without unsupported rankings.',method:'Read research methods, original sources, reporting dates and limitations.'}[p];
    if (description) document.querySelector('meta[name=description]')?.setAttribute('content', description);
    document.title = ({ home: 'Overview', map: 'School Explorer', compare: 'School Comparison', method: 'Research & Methodology' }[p]) + ' | Scholytics';
    if(p==='method' && section) document.title = (document.getElementById('chapter-title')?.textContent || 'Research & Methodology') + ' | Scholytics';
    window.scrollTo({ top: preserveScroll && !changed ? savedScroll : 0, behavior: 'instant' });
    if (changed)
        motion(main, [{ opacity: .82, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' });
    // No delayed text reveal; immediate readable interaction.
    if (p === 'compare' && section === 'shared') showSharedComparison(location.hash);
    const profileHash = p === 'map' && section === 'school' ? location.hash : null;
    if (profileHash && profileHash !== lastRenderedProfileHash) {
        const id = publicProfileId(profileHash);
        if (mode === 'evidence' && id) detail(id);
        else toast('We couldn’t open this school link. Search by school name to find its record.');
    }
    lastRenderedProfileHash = profileHash;
    if (section && p === 'method') {
        const destination = document.getElementById(section) || document.getElementById('chapter-title');
        if (destination && main.contains(destination)) {
            if (destination.tagName === 'DETAILS') destination.open = true;
            destination.tabIndex = -1;
            destination.focus({ preventScroll: true });
            // About subsections are complete pages, not in-page anchors.
            if (destination.id !== 'chapter-title') destination.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
    }
    if (p==='map' && section==='measure' && changed) { const target=$('#map-workspace-shell'); if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});} }
    if (oldField && !changed) {
        const target = oldField.id ? document.getElementById(oldField.id) : [...main.querySelectorAll("[name]")].find(el => el.getAttribute("name") === oldField.name);
        if(target && !target.disabled && target.getClientRects().length) target.focus({preventScroll:true});
    }
    if (homeStemFocus) {
        homeStemFocus = false;
        if (p === 'map')
            $('#filters [name=stem]')?.focus();
    }
}
document.addEventListener('submit', e => {
    if (e.target.id === 'picker-form') {
        e.preventDefault();
        loadPicker(new FormData(e.target).get('picker-q') || '');
        const results = $('#picker-results');
        results?.focus({preventScroll:true});
        $('#picker-search')?.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
        return;
    }
    if (!['search', 'filters'].includes(e.target.id))
        return;
    e.preventDefault();
    const next = Object.fromEntries(new FormData(e.target));
    if (e.target.id === 'filters' && activeOrigin && filters.lat && !next.q) {
        Object.assign(next, { lat: filters.lat, lon: filters.lon, radius: filters.radius });
    }
    else
        activeOrigin = null;
    const proximity = [next.lat, next.lon, next.radius].filter(v => v !== undefined && v !== '');
    if (proximity.length !== 0 && proximity.length !== 3) {
        toast('Enter latitude, longitude and radius together.');
        return;
    }
    if(e.target.id==='filters'&&filters.bbox)next.bbox=filters.bbox;
    filters = next;
    pageOffset = 0;
    if (e.target.id === 'search')
        go('map');
    else
        render({ preserveScroll: true });
});
document.addEventListener('click', e => {
    if (e.target.closest('.skip')) {
        e.preventDefault();
        main.focus();
        main.scrollIntoView();
        return;
    }
    let b = e.target.closest('button,[data-detail],[data-featured],[data-scroll],[data-cluster],#compare-link,[data-home-stem]');
    if (!b)
        return;
    if (b.hasAttribute('data-reset-map') && main.dataset.page==='map') {
        activeOrigin=null;filters={};pageOffset=0;mapMeasure='';render({preserveScroll:true});
        const field=$('#filters input');field?.focus({preventScroll:true});$('#filters')?.scrollIntoView({block:'start',behavior:'instant'});return;
    }
    if (b.hasAttribute('data-clear-picker') && main.dataset.page==='compare') {
        const field=$('#picker-form input');if(field){field.value='';loadPicker('');field.focus({preventScroll:true});}return;
    }
    if (b.hasAttribute('data-retry-research') && main.dataset.page==='method') {
        render({preserveScroll:true});return;
    }
    if (b.hasAttribute('data-clear-sources') && main.dataset.page==='method') {
        const field=$('#source-query');if(field){field.value='';updateSourceFilter();field.focus({preventScroll:true});}return;
    }
    if (b.dataset.clearFilter && main.dataset.page === 'map') {
        const key = b.dataset.clearFilter;
        if (key === 'proximity') {
            for (const part of ['lat', 'lon', 'radius']) delete filters[part];
            activeOrigin = null;
        } else if (['q','grade','borough','district','minimum','stem','sector','grade_range'].includes(key)) {
            delete filters[key];
        }
        pageOffset = 0;
        render({ preserveScroll: true });
        $('#filters input')?.focus({preventScroll:true});
        return;
    }
    if (b.hasAttribute('data-export-compass')) {
        if (realMode() && currentDetailSchool && $('#compass-feedback')) exportCompass(currentDetailSchool);
        return;
    }
    if (b.id === 'highlight-differences') {
        const enabled = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(enabled));
        b.textContent = enabled ? 'Hide highlights' : 'Highlight differences';
        document.querySelectorAll('#comparison > .tablewrap tbody tr:not(.section)').forEach(row => {
            const cells = [...row.querySelectorAll('td')];
            const differs = cells.length > 1 && new Set(cells.map(cell => cell.textContent.replace(/\s+/g, ' ').trim())).size > 1;
            row.classList.toggle('studio-difference', enabled && differs);
        });
        toast(enabled ? 'Different displayed values highlighted, not a recommendation.' : 'Difference highlights cleared.');
        return;
    }
    if (b.id === 'clear-shortlist') {
        if (chosen.length && window.confirm('Clear all saved school selections on this browser?')) { chosen=[]; persistShortlist(); updateCount(); render({ preserveScroll: true }); }
        return;
    }
    if (b.id === 'export-comparison') {
        exportComparison();
        return;
    }
    if (b.dataset.parentStart && main.dataset.page === 'home') {
        const field = $(`#search [name="${b.dataset.parentStart}"]`);
        if (field) {
            field.focus({ preventScroll: true });
            $('#search').scrollIntoView({ block: 'center', behavior: reduced() ? 'instant' : 'smooth' });
        }
        return;
    }
    if (b.dataset.homeSector && main.dataset.page === 'home' && realMode()) {
        activeOrigin = null;
        pageOffset = 0;
        filters = { sector: b.dataset.homeSector };
        go('map');
        return;
    }
    if (b.hasAttribute('data-home-stem') && main.dataset.page === 'home') {
        e.preventDefault();
        activeOrigin = null;
        pageOffset = 0;
        filters = {};
        homeStemFocus = true;
        go('map');
        return;
    }
    if (b.hasAttribute('data-open-picker')) {
        const catalog = $('#picker-search'), input = $('#picker-form input');
        if (catalog && input) {
            catalog.open = true;
            input.focus();
            input.select();
        }
        return;
    }
    if (b.dataset.nearAddress) {
        e.preventDefault();
        nearAddress(b.dataset.nearAddress);
        return;
    }
    if (b.dataset.addressChoice !== undefined) {
        chooseAddress(Number(b.dataset.addressChoice));
        return;
    }
    if (b.dataset.cluster) {
        zoomCluster(b);
        return;
    }
    if (b.dataset.picker) {
        const before = chosen.join(',');
        add(b.dataset.picker);
        if (before !== chosen.join(',')) {
            const y = window.scrollY;
            filmstripOffset = $('#picker-results')?.scrollLeft || 0;
            pickerFocus = b.dataset.picker;
            render();
            $('#picker-search').open = true;
            window.scrollTo({ top: y, behavior: 'instant' });
        }
        return;
    }
    if (b.dataset.scroll) {
        e.preventDefault();
        const target = document.getElementById(b.dataset.scroll);
        if (target) {
            if (target.tagName === 'DETAILS') target.open = true;
            const destination = target.matches('form') ? (target.querySelector('input:not([type=hidden]),select,button') || target) : target.tagName === 'DETAILS' ? (target.querySelector('summary') || target) : target;
            if (!destination.matches('input,select,button,a[href],summary,[tabindex]')) destination.tabIndex = -1;
            destination.focus({preventScroll:true});
            target.scrollIntoView({ behavior: reduced() ? 'instant' : 'smooth' });
        }
        return;
    }
    if (b.dataset.detail) {
        if (main.dataset.page === 'map') focusMapSchool(b.dataset.detail);
        detail(b.dataset.detail);
        return;
    }
    if (b.dataset.add) {
        add(b.dataset.add);
        return;
    }
    if (b.dataset.remove) {
        add(b.dataset.remove);
        render({ preserveScroll: true });
        return;
    }
    if (b.dataset.homeBorough) {
        homePreview(b.dataset.homeBorough);
        return;
    }
    if (b.dataset.featured) {
        activeOrigin = null;
        filters = { q: b.dataset.featured };
        pageOffset = 0;
        go('map');
        return;
    }
    if (b.dataset.quick) {
        activeOrigin = null;
        pageOffset = 0;
        filters = { q: b.dataset.quick };
        go('map');
        return;
    }
    if (b.dataset.district) {
        activeOrigin = null;
        pageOffset = 0;
        filters = { district: b.dataset.district };
        go('map');
        return;
    }
    if (b.dataset.stem) {
        activeOrigin = null;
        pageOffset = 0;
        filters = { stem: b.dataset.stem };
        go('map');
        return;
    }
    if (b.dataset.high) {
        pageOffset = 0;
        filters = { minimum: '85' };
        go('map');
        return;
    }
    switch (b.id) {
        case 'close':
            closeDrawer();
            break;
        case 'compare-link':
            dialog.close();
            break;
        case 'reset':
            activeOrigin = null;
            filters = {};
            pageOffset = 0;
            render({ preserveScroll: true });
            break;
        case 'prev-results':
            pageOffset = Math.max(0, pageOffset - pageSize);
            loadSchools();
            break;
        case 'next-results':
            pageOffset += pageSize;
            loadSchools();
            break;
        case 'retry':
            loadSchools();
            break;
        case 'zin':
            zoom = Math.min(zoom * 1.6, 64);
            drawMap();
            break;
        case 'zout':
            zoom = Math.max(zoom / 1.6, 1);
            drawMap();
            break;
        case 'fit':
            fitResults();
            break;
        case 'center':
            zoom = 1;
            pan = [0, 0];
            drawMap();
            break;
        case 'buffers':
            showBuffers = !showBuffers;
            b.setAttribute('aria-pressed', showBuffers);
            drawMap();
            break;
    }
});
document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-detail],g[data-featured],g[data-cluster]')) {
        e.preventDefault();
        if (e.target.dataset.cluster)
            zoomCluster(e.target);
        else if (e.target.dataset.featured)
            e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        else
            detail(e.target.dataset.detail);
    }
});
window.addEventListener('hashchange', () => {
    if (mode !== 'unknown' && location.hash !== '#main') {
        render();
        const anchored = location.hash.startsWith("#method/") && main.contains(document.activeElement);
        if (!anchored && !dialog.open && !homeStemFocus && !main.contains(document.activeElement)) main.focus({preventScroll:true});
    }
});
function closeDrawer() {
    if (!dialog.open)
        return;
    const token = ++detailEpoch;
    if (reduced() || !dialog.animate) {
        dialog.close();
        return;
    }
    const anim = dialog.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], { duration: 240, easing: 'cubic-bezier(.4,0,.8,.3)' });
    anim.finished.then(() => {
        if (token === detailEpoch && dialog.open)
            dialog.close();
    }).catch(() => { });
}
dialog.addEventListener('cancel', e => {
    e.preventDefault();
    closeDrawer();
});
dialog.addEventListener('close', () => detailEpoch++);
document.addEventListener('change', e => {
    if (e.target.id === 'differences-only') {
        const enabled=e.target.checked;
        document.querySelectorAll('#comparison > .tablewrap tbody tr:not(.section)').forEach(row=>{ const cells=[...row.querySelectorAll('td')]; row.hidden=enabled && new Set(cells.map(cell=>cell.textContent.replace(/\s+/g,' ').trim())).size<2; });
        return;
    }
    if (e.target.id === 'layer-select')
        setLayer(e.target.value);
    if (e.target.id === 'measure-select') {
        mapMeasure = e.target.value;
        if (mapMeasure) {
            filters.sort = mapMeasure;
            pageOffset = 0;
            const sort = $('#filters [name=sort]');
            if (sort)
                sort.value = mapMeasure;
            loadSchools();
        }
        else {
            filters.sort = 'name';
            pageOffset = 0;
            const sort = $('#filters [name=sort]');
            if (sort) sort.value = 'name';
            loadSchools();
        }
    }
});
function updateCalculator() {
    const inputs = [...document.querySelectorAll('#calculator [data-weight]')];
    if (!inputs.length) return;
    let total = 0;
    inputs.forEach((input, i) => {
        const value = Number(input.value), weight = Number(input.dataset.weight), points = value * weight / 100;
        input.nextElementSibling.value = input.value;
        input.style.setProperty('--range-fill', value + '%');
        const bar = $(`[data-contribution-bar="${i}"]`), label = $(`[data-contribution-value="${i}"]`);
        if (bar) bar.style.width = value + '%';
        if (label) label.textContent = points.toFixed(1) + ' / ' + weight;
        total += points;
    });
    $('#calc-score').textContent = total.toFixed(1) + ' / 100';
}
function updateSourceFilter() {
    const field = $('#source-query'), status = $('#source-match-count');
    if (!field || !status) return;
    const query = field.value.trim().toLocaleLowerCase();
    const records = [...document.querySelectorAll('#sources .source')];
    let shown = 0;
    for (const record of records) {
        record.hidden = !record.textContent.toLocaleLowerCase().includes(query);
        if (!record.hidden) shown++;
    }
    status.textContent = `${shown} of ${records.length} publisher records` + (shown ? '' : ' · No sources match. Try a different topic or publisher name.');
}
document.addEventListener('input', e => {
    if (e.target.matches('#calculator [data-weight]')) updateCalculator();
    if (e.target.id === 'source-query') updateSourceFilter();
});
document.addEventListener('click', e => {
    if (e.target.closest('#calculator-reset')) {
        document.querySelectorAll('#calculator [data-weight]').forEach(input => input.value = '80');
        updateCalculator();
    }
});
document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !dialog.open && !e.target.closest('input,textarea,select,[contenteditable],#map')) {
        const field = $('#search input') || $('#filters input') || $('#picker-form input');
        if (field) { e.preventDefault(); field.focus(); return; }
    }
    if (e.target.id !== 'map')
        return;
    const delta = 45 / zoom;
    const d = { ArrowLeft: [-delta, 0], ArrowRight: [delta, 0], ArrowUp: [0, -delta], ArrowDown: [0, delta] }[e.key];
    if (d) {
        e.preventDefault();
        pan = pan.map((v, i) => Math.max(-1000, Math.min(1000, v + d[i])));
        drawMap();
    }
    else if (['+', '=', '-'].includes(e.key)) {
        e.preventDefault();
        zoom = Math.max(1, Math.min(64, zoom * (e.key === '-' ? 1 / 1.4 : 1.4)));
        drawMap();
    }
});
let mapResize;
window.addEventListener('resize', () => {
    clearTimeout(mapResize);
    mapResize = setTimeout(() => {
        if ($('#map-svg'))
            drawMap();
        if ($('#home-map-preview') && previewState && $('#home-map-preview').querySelector('svg'))
            boroughMap(previewState.borough, previewState.schools, previewState.showStreets);
    }, 160);
}, { passive: true });

// #endregion

// #region 14 · APPLICATION STARTUP & SHARED FINISHING BEHAVIOR
// Load application mode and data, render the initial page, measure the header and animate controls.

async function startApplication(event) {
    main.innerHTML='<div class="wrap service-state"><p role="status">Loading school records…</p></div>';
    try {
        let h = await api('health');
        if (!['demo','live','research','evidence'].includes(h.mode) || !Number.isInteger(h.schools) || h.schools<0) throw Error('Invalid catalog response');
        mode = h.mode;
        catalogTotal = h.schools;
        if (realMode()) {
            pageSize = 60;
            mapMeasure = mode === 'research' ? 'research' : '';
        }
        document.body.dataset.mode = mode;
        $('#status').textContent = realMode() ? `${mode === 'research' ? 'Local research' : 'Evidence snapshot'} · ${h.schools.toLocaleString()} real school records · Exploratory evidence · Public safety rankings not approved` : mode === 'demo' ? 'DEMONSTRATION DATA · Fictional schools and scores · Not for admissions decisions' : `PUBLIC DATA MODE · ${h.schools} reviewed school ${h.schools === 1 ? 'identity' : 'identities'} · Safety scores not approved`;
        try {
            geo = mode === 'live' ? null : await requestJSON(realMode() ? '/assets/layers/borough_outlines.json' : '/assets/geometry.json');
            if (mode === 'demo' && !Array.isArray(geo?.boroughs))
                throw Error('Invalid map geometry');
        }
        catch {
            geo = null;
            toast('The map background could not load. You can still search for schools.');
        }
        ;
        chosen = chosen.filter(id => mode === 'demo' ? id.startsWith('DEMO-') : !id.startsWith('DEMO-'));
        updateCount();
        render();
        if(event) main.focus({preventScroll:true});
    }
    catch {
        $('#status').textContent = 'Data service unavailable';
        mode='unknown';
        main.innerHTML = '<section class="wrap service-state"><div class="eyebrow">Connection interrupted</div><h1>School records are unavailable</h1><p role="alert">We couldn’t load the school records. Check your connection and try again.</p><button id="retry-start" type="button">Try again</button></section>';
        $('#retry-start').addEventListener('click',startApplication,{once:true});
        if(event) $('#retry-start').focus();
    }
}
// Inter is optional; the system fallback remains usable immediately.
const typographySheet = document.querySelector('link[data-typography-provider]');
if (typographySheet) {
    const applyTypography = () => { typographySheet.media = 'all'; };
    typographySheet.addEventListener('load', applyTypography, {once:true});
    if (typographySheet.sheet) applyTypography();
}
startApplication();
function measureChrome() {
    const header = document.querySelector('header'), status = $('#status');
    const headerHeight = header.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--chrome-height', `${headerHeight + status.getBoundingClientRect().height}px`);
    document.documentElement.style.setProperty('--header-height', `${headerHeight}px`);
    document.documentElement.style.setProperty('--focus-clearance', `${headerHeight + 12}px`);
    document.documentElement.style.setProperty('--editorial-chrome', `${headerHeight + document.querySelector('footer').getBoundingClientRect().height + status.getBoundingClientRect().height}px`);
}
measureChrome();
if (window.ResizeObserver) {
    const ro = new ResizeObserver(measureChrome);
    ro.observe(document.querySelector('header'));
    ro.observe($('#status'));
    ro.observe(document.querySelector('footer'));
}
window.addEventListener('resize', measureChrome, { passive: true });
