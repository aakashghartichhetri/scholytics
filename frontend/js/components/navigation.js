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
