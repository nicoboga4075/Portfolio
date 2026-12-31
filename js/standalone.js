// standalone: false when injected into the blog page (js/app.js), whose own flow already refreshes the language switcher (saveHashToSession) right around this call.
function initArticle(standalone = true) {
    loadImages('.article-image', 'blog/pictures', 'png');
    loadImages('.icon.svg', 'icons', 'svg');
    initGlossaryFilters();
    if (standalone) {
        initTranslator();
    }
}

// The domain filters of the glossary of the "Du voc de dev" article (_includes/glossary-filters.html): one chip per badge of the accordion that follows, all off, sorted in the page language; several chips can be on at once, and a card stays shown when it carries any of the chosen domains, every card when none is chosen
function initGlossaryFilters() {
    const bar = document.querySelector('.glossary-filters');
    if (!bar) {
        return;
    }
    const cards = [...bar.nextElementSibling.querySelectorAll(':scope > .card')];
    const domainsOf = card => [...card.querySelectorAll('.badge-definition')].map(badge => badge.textContent.trim());
    const domains = [...new Set(cards.flatMap(domainsOf))].sort((a, b) => a.localeCompare(b, document.documentElement.lang));
    const group = bar.querySelector('.filter-group');
    // Built again after the blog search puts the article back (restoreArticleContent of js/modules/blog.js): the old chips, without their listeners, go first
    group.querySelectorAll('.filter-chip, .filter-reset').forEach(button => button.remove());
    const count = bar.querySelector('.glossary-count');
    const active = new Set();
    const reset = document.createElement('button');
    const apply = () => {
        let shown = 0;
        cards.forEach(card => {
            const visible = active.size === 0 || domainsOf(card).some(domain => active.has(domain));
            card.classList.toggle('filtered-out', !visible);
            if (visible) {
                shown++;
            }
        });
        count.textContent = bar.dataset.count.replace('{count}', shown).replace('{total}', cards.length);
        reset.hidden = active.size === 0;
    };
    const chips = domains.map(domain => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'filter-chip';
        chip.textContent = domain;
        chip.setAttribute('aria-pressed', 'false');
        chip.addEventListener('click', () => {
            const on = !active.has(domain);
            if (on) {
                active.add(domain);
            } else {
                active.delete(domain);
            }
            chip.classList.toggle('active', on);
            chip.setAttribute('aria-pressed', String(on));
            apply();
        });
        return chip;
    });
    reset.type = 'button';
    reset.className = 'filter-reset';
    reset.textContent = bar.dataset.reset;
    reset.addEventListener('click', () => {
        active.clear();
        chips.forEach(chip => {
            chip.classList.remove('active');
            chip.setAttribute('aria-pressed', 'false');
        });
        apply();
    });
    group.append(...chips, reset);
    apply();
}

// The offers of the coaching page (Leoply, the referral): each button, hidden until this script runs, shows the prices with its discount (the struck full price beside the reduced one, both written by the page, data-offer naming the offer) or the full prices again, one offer at a time, and brings the prices into view
function initCoachingOffer() {
    const buttons = [...document.querySelectorAll('.coaching-offer-toggle')];
    const prices = document.getElementById('coaching-prices');
    if (!buttons.length || !prices) {
        return;
    }
    const press = (button, pressed) => {
        button.setAttribute('aria-pressed', String(pressed));
        button.querySelector('.coaching-toggle-text').textContent = pressed ? button.dataset.labelRemove : button.dataset.labelApply;
    };
    buttons.forEach(button => {
        button.hidden = false;
        button.addEventListener('click', () => {
            const applied = button.getAttribute('aria-pressed') !== 'true';
            buttons.forEach(other => press(other, other === button && applied));
            prices.classList.toggle('coaching-offer-applied', applied);
            if (applied) {
                prices.dataset.offer = button.dataset.offer;
                prices.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
                delete prices.dataset.offer;
            }
        });
    });
}

// The booking buttons of the coaching page work as "Planifier un appel" of the home page: a link to the Calendly page, opened in a new tab without JS, and with it the Calendly popup over the page, once the third-party services are allowed in the consent banner
const CALENDLY_POPUP = 'https://assets.calendly.com/assets/external/widget';
let calendlyPopup = null;

function initCoachingBooking() {
    document.querySelectorAll('.coaching-cta').forEach(link => {
        link.addEventListener('click', event => {
            event.preventDefault();
            whenConsented('services', () => openBookingPopup(link.href));
        });
    });
}

// The Calendly popup, its stylesheet and script only fetched on the first booking; a failed load is forgotten so a later click can retry, and the booking page opens in a new tab meanwhile
function openBookingPopup(url) {
    if (!document.querySelector(`link[href="${CALENDLY_POPUP}.css"]`)) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = `${CALENDLY_POPUP}.css`;
        document.head.appendChild(css);
    }
    calendlyPopup ??= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${CALENDLY_POPUP}.js`;
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            reject(new Error(`Failed to load ${script.src}`));
        };
        document.head.appendChild(script);
    });
    calendlyPopup
        .then(() => Calendly.initPopupWidget({ url }))
        .catch(error => {
            calendlyPopup = null;
            console.error(error);
            window.open(url, '_blank', 'noopener');
        });
}

// Guarded: on the blog page, app.js's own (richer) initPage() already ran (data-init of <body>, runPageInit() of common.js) before standalone.js ever loads.
if (typeof initPage !== 'function') {
    window.initPage = function () {
        loadImages('.icon.svg', 'icons', 'svg');
        initTranslator();
        initCoachingOffer();
        initCoachingBooking();
        document.querySelectorAll('a[href="#"]').forEach(link => {
            link.addEventListener('click', function (event) {
                event.preventDefault();
            });
        });
    };
}
