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
