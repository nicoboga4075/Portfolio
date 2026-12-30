const appHomeSection = "home-section";
const appProjectSection = "projects-section";
const appBlogSection = "blog-section";
const appContactSection = "contact-section";

const appMainSections = [
    "about-section",
    "resume-section",
    "services-section",
    appProjectSection,
    appBlogSection,
    appContactSection
];

const appSubSections = new Set([
    "education",
    "experiences",
    "skills",
    "languages",
    "awards"
]);

const appSecondarySections = [
    "counter-section",
    "carousel-section"
];

const appAllSections = [
    appHomeSection,
    ...appMainSections,
    ...appSubSections,
    ...appSecondarySections
];

const appSkills = [
    "hard-skills",
    "soft-skills",
    "mad-skills"
];

// The cards per slide of each carousel by screen width (the carousels show from 576px): a soft skill card holds its experiences on its back, so it gets fewer cards per slide, each wider, than a hard or mad skill with its picture and name
const carouselItems = {
    default: { 0: { items: 2 }, 576: { items: 3 }, 992: { items: 4 }, 1200: { items: 5 } },
    '#soft-skills': { 0: { items: 1 }, 576: { items: 2 }, 992: { items: 3 }, 1200: { items: 4 } }
};

// The value of a JSON text the build writes (a meta, a data attribute), or the fallback when the text is missing or is not JSON
function appParseJson(text, fallback) {
    // No text, or an empty one
    if (!text) {
        return fallback;
    }
    try {
        return JSON.parse(text);
    } catch {
        // A text that is not JSON
        return fallback;
    }
}

// The JSON of a meta that base.njk writes, or the fallback when the page lacks the meta, its content, or valid JSON
function appMetaJson(name, fallback) {
    return appParseJson($(`meta[name="${name}"]`).attr('content'), fallback);
}

const appArticles = appMetaJson('articles', []);

const appKeywords = [
    // Frontend
    "HTML",
    "CSS",
    "JavaScript",
    "TypeScript",
    "Next.js",
    "Vue.js",
    "Nuxt.js",
    "React",
    "Angular",
    "Bootstrap",
    // Backend
    "C",
    "C#",
    "C++",
    ".NET",
    ".NET Core",
    ".NET Framework",
    "Node",
    "Express.js",
    "PHP",
    "Laravel",
    "Symfony",
    "Python",
    "Django",
    "FastAPI",
    "Flask",
    "Delphi",
    "Pascal",
    "Ruby",
    "Ruby on Rails",
    "Java",
    "Spring",
    "Spring Boot",
    "Hibernate",
    // Database
    "MySQL",
    "Entity Framework",
    "PostgreSQL",
    "MongoDB",
    "SQLite",
    "SQL",
    "NoSQL",
    "Oracle",
    "Cassandra",
    "Neo4j",
    "Firebase",
    "Elasticsearch",
    "Supabase",
    "SQL Server",
    // Tools & Deployment
    "Git",
    "GitHub",
    "GitLab",
    "Git Bash",
    "Bitbucket",
    "SVN",
    "Gitea",
    "Source Tree",
    "Kibana",
    "Fork",
    "CI/CD",
    "CI",
    "CD",
    "VM",
    "Artifactory",
    "JFrog",
    "Docker",
    "Vercel",
    "Netlify",
    "AWS",
    "Heroku",
    "DigitalOcean",
    "Cloudflare",
    "Google Analytics",
    // Big Data & Visualization
    "Spark",
    "Hadoop",
    "HDFS",
    "DataViz",
    "Cycle en V",
    "V Model",
    "CRM",
    "Warehouse",
    "Grafana",
    "Tensorflow",
    "Snowflake",
    "Power BI",
    // Mobile & API
    "React Native",
    "Xamarin",
    "Expo",
    "Android",
    "Samsung",
    "Play Store",
    "Apple Store",
    "Apple",
    "IOS",
    "Flutter",
    "REST",
    "API",
    "REST API",
    "API REST",
    "GraphQL",
    // UI/UX & Design
    "Figma",
    "Adobe",
    "Canva",
    "UI/UX",
    "UI",
    "UX",
    "Design",
    "Responsive Design",
    // Concepts & Good pratices
    "SEO",
    "Docstring",
    "Framework",
    "ORM",
    "MVC",
    "MTV",
    "Template",
    "Model",
    "View",
    "Controller",
    "Pattern",
    "Microservice",
    "Monolitique",
    "Monolithic",
    "Package",
    "Module",
    "Performance",
    "Clean Code",
    "Design Patterns",
    "Agile",
    "Scrum",
    "Singleton",
    "TDD",
    // Tests
    "Jest",
    "Pytest",
    "Unittest ",
    "Cypress",
    "Playwright",
    "Robot Framework",
    "Selenium",
    "Postman",
    "PowerShell",
    // OS
    "Windows",
    "Linux",
    "Unix",
    "Mac",
    "Debian",
    "Ubuntu",
    "Mac OS",
    "Kernel",
    // Cyber
    "OWASP",
    "JWT",
    "OAuth2",
    "HTTP",
    "HTTPS",
    "CSP",
    "VPN",
    "Fortinet",
    "Helmet.js",
    "CSRF",
    "XSS",
    "SQL Injection",
    "Injection SQL",
    "SQLi",
    "Nginx",
    "Apache",
    "Kerberos",
    "XAMPP",
    "SSL",
    "TLS",
    "SNMP",
    "SFTP",
    "Burp Suite",
    "Bash",
    "Kali",
    "CMD",
    "Avast",
    "Metasploit",
    "Nmap",
    "Wireshark",
    "HSM",
    "Snyk",
    // Social Media & Recruitment
    "Welcome to the Jungle",
    "Indeed",
    "LinkedIn",
    "YouTube",
    "Instagram",
    "Red Hat",
    "Facebook",
    "Whatsapp",
    "Messenger",
    "Twitter",
    "X",
    "Snapchat",
    "Tik Tok",
    "Le Wagon",
    "Medium",
    "Survey Magazine",
    "OpenClassrooms",
    // Main Cities, from config.authorCities of package.json (the author-cities meta of base.njk)
    ...appMetaJson('author-cities', []),
    // Editor Softwares
    "Ethnos",
    "Web Reports",
    "Net-Survey",
    "Mobi-Survey",
    "Teexma",
    // Browsers
    "Google Chrome",
    "Chrome",
    "Chromium",
    "Brave",
    "Opera",
    "Google",
    "Mozilla",
    "Firefox",
    "Mozilla Firefox",
    "Safari",
    "Ecosia",
    "Edge",
    "Microsoft",
    "Microsoft Edge",
    "Internet Explorer",
    "IE",
    "Internet"
];

// Visitor-facing strings needed at runtime (app.js only - standalone.js pages don't load i18next), authored once in _data/messages.json and embedded by base.njk into the <meta name="i18n-messages"> tag (same pattern as appArticles below). Page language is fixed server-side (separate _en/_fr builds), so init runs synchronously (initImmediate: false) and getMessage() can call t() right away without awaiting the init promise.
const appI18nMessages = appMetaJson('i18n-messages', {});
const appI18nResources = Object.keys(appI18nMessages).reduce((resources, key) => {
    Object.entries(appI18nMessages[key]).forEach(([lng, value]) => {
        resources[lng] ??= { translation: {} };
        resources[lng].translation[key] = value;
    });
    return resources;
}, {});

i18next.init({
    lng: getCurrentLanguage(),
    fallbackLng: false,
    initImmediate: false,
    resources: appI18nResources,
    // The variables of the messages are written {name}; their values stay as they are, since the messages go in the page as text, never as HTML
    interpolation: { prefix: '{', suffix: '}', escapeValue: false }
});
// {count, s} in a message: the s of the plural when the language asks for it at that count (from 2 in French, for all but 1 in English), so a message is written once for both forms
i18next.services.formatter.add('s', (count, language) => new Intl.PluralRules(language).select(count) === 'one' ? '' : 's');

// The message of a key in the language of the page, its {name} variables filled with the values given
function getMessage(key, values) {
    return i18next.t(key, values);
}

// The modes a link turns on with ?mode=<name>, each with the message of its banner in _data/messages.json; a ?mode without a name turns on the default one, first (a link shared to someone opening the site for the first time)
const appModes = { first: 'welcome-banner' };
const appDefaultMode = 'first';

// A visitor whose address holds ?mode=<name> gets that mode: remembered in localStorage (sessionStorage is cleared by the navigation links), a new link replacing the mode kept and bringing back a banner closed earlier; the marker taken out of the address, even for a name that is no mode; a <name>-mode class on the body and the banner of the mode until its close button is clicked; storage may be blocked (private mode), and the page then works without the mode
function initMode() {
    const url = new URL(window.location.href);
    const params = url.searchParams;
    let mode;
    let closed;
    try {
        if (params.has('mode')) {
            const asked = params.get('mode') || appDefaultMode;
            if (Object.hasOwn(appModes, asked)) {
                localStorage.setItem('mode', asked);
                localStorage.removeItem('modeBanner');
            }
            // url.search follows its params, and is empty, without a lone ?, once the mode was the only one
            params.delete('mode');
            history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
        }
        mode = localStorage.getItem('mode');
        // No mode, or one a later version of the site no longer has
        if (!Object.hasOwn(appModes, mode ?? '')) {
            return;
        }
        closed = localStorage.getItem('modeBanner') === 'closed';
    } catch {
        return;
    }
    document.body.classList.add(`${mode}-mode`);
    if (closed) {
        return;
    }
    const banner = document.createElement('div');
    banner.id = 'mode-banner';
    banner.dataset.mode = mode;
    banner.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = getMessage(appModes[mode]);
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', getMessage('mode-banner-close'));
    close.textContent = '×';
    close.addEventListener('click', () => {
        banner.remove();
        try {
            localStorage.setItem('modeBanner', 'closed');
        } catch {
            // Storage blocked: the banner comes back on the next page
        }
    });
    banner.append(text, close);
    document.body.prepend(banner);
}

let appGoogleToken;
// The Gmail token given on consent, kept in memory for the next messages sent from the page, never in a storage (CodeQL js/clear-text-storage-of-sensitive-data)
let appGmailToken = null;
const appScrollSections = [];
let appCheckpointSubSection;
let originalArticleContent = '';
let indexSearchOccurence = -1;
let chart;

function debounce(func, delay) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), delay);
    };
}

function removeTrailingEquals(string) {
    let end = string.length;
    while (end > 0 && string[end - 1] === '=') {
        end--;
    }
    return string.substring(0, end);
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

// Puts the injected article back as it was before any highlight; the chips of its glossary filters (initGlossaryFilters of js/standalone.js) come back without their listeners, so they are built again, every filter off: a search always runs on every definition
function restoreArticleContent() {
    $('.article-container').html(originalArticleContent);
    initGlossaryFilters();
}

function highlightKeywords(keywords) {
    if (!originalArticleContent) return;
    restoreArticleContent();
    $('.article-container').contents().each(function recurse() {
        if (this.nodeType === 3) {
            let text = this.nodeValue;
            keywords.forEach(keyword => {
                const regex = new RegExp(String.raw`(^|\s|[.,!?;:"'()\[\]{}<>])(${escapeRegExp(keyword)})(?=\s|[.,!?;:"'()\[\]{}<>]|$)`, 'gi');
                text = text.replace(regex, (match, p1, p2) => `${p1}<mark class="highlight">${p2}</mark>`);
            });
            if (text !== this.nodeValue) {
                const $frag = $('<span>').html(text);
                $(this).replaceWith($frag);
            }
        } else if (this.nodeType === 1) {
            $(this).contents().each(recurse);
        }
    });
}

// The FAQ accordion (css/standalone.css) hides a closed card's body with display: none, so a mark inside it has no box to scroll to: open its card first.
function scrollToHighlight($mark) {
    $mark.closest('.card').children('input[type="checkbox"]').prop('checked', true);
    $mark.addClass('current-match')[0].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
}

function scrollToNextHighlight() {
    const $marks = $('.article-container mark.highlight');
    if ($marks.length === 0) return;
    indexSearchOccurence++;
    if (indexSearchOccurence >= $marks.length) {
        indexSearchOccurence = 0;
    }
    $marks.removeClass('current-match');
    scrollToHighlight($marks.eq(indexSearchOccurence));
}

// initTranslator() only bakes the language-switcher hrefs once, at page load (see its own comment in common.js) - without re-running it here, the switcher keeps pointing at whatever section was current at load time, however far the visitor scrolls afterward. Skip when the hash didn't actually change so scrolling within the same section doesn't re-run it every tick.
function saveHashToSession(hash) {
    if (sessionStorage.getItem('currentHash') === hash) {
        return;
    }
    sessionStorage.setItem('currentHash', hash);
    initTranslator();
}

// Reveals the blocks the scroll reveal queued (.item-animate), one every 50 ms, with the effect of their data-animate-effect (fadeInUp by default)
function revealQueuedItems() {
    $('body .ftco-animate.item-animate').each((k, element) => {
        const el = $(element);
        setTimeout(() => {
            const effect = el.data('animate-effect') || 'fadeInUp';
            el.addClass(`${effect} ftco-animated`);
            el.removeClass('item-animate');
        }, k * 50);
    });
}

// The height of the fixed navbar, read at each scroll since it changes with the width of the screen (68px on most, 97px from 992px to 1199px where the full menu runs over two lines) and once the page is scrolled (.scrolled)
function navbarHeight() {
    return document.getElementById('ftco-navbar')?.offsetHeight ?? 0;
}

// Scrolls to a section, gap px under its top (a number, or a function such as navbarHeight read again at each step), then keeps it there while the pictures and blocks of the sections above load or grow (a first visit has nothing in its cache): landing short of it left the previous section under the navbar and the menu highlighting it
function scrollToSection(target, gap) {
    const top = () => target.offset().top - (typeof gap === 'function' ? gap() : gap);
    $('html, body').stop(true).animate({ scrollTop: top() }, 500).promise().then(() => keepSectionInPlace(top));
}

// Has Bootstrap's scrollspy measure the sections again, from a line kept below the navbar: data-offset clears the folded one, but the open menu of a phone (422px) is taller, so a section landing under it stayed below the line and the menu highlighted the one before. The offset is only read when the scrollspy starts, hence a new one when it changes
function measureSections() {
    $('[data-spy="scroll"]').each((index, element) => {
        const spy = $(element);
        const offset = Math.max(spy.data('offset'), navbarHeight() + 50);
        if (offset === (spy.data('spyOffset') ?? spy.data('offset'))) {
            spy.scrollspy('refresh');
            return;
        }
        spy.data('spyOffset', offset);
        spy.scrollspy('dispose').scrollspy({ target: spy.data('target'), offset });
    });
}

// For 3 seconds after the scroll, each time the page changes height the section is put back in place and Bootstrap's scrollspy measures the sections again, so the menu highlights the section the page is on; the visitor scrolling with the wheel, a finger or the keyboard ends it at once
function keepSectionInPlace(top) {
    const realign = () => {
        if (Math.abs($(window).scrollTop() - top()) > 2) {
            window.scrollTo(0, top());
        }
        measureSections();
        $(window).trigger('scroll');
    };
    const observer = new ResizeObserver(realign);
    const events = ['wheel', 'touchstart', 'keydown'];
    const stop = () => {
        observer.disconnect();
        events.forEach(name => window.removeEventListener(name, stop));
    };
    realign();
    observer.observe(document.body);
    events.forEach(name => window.addEventListener(name, stop, { passive: true }));
    setTimeout(stop, 3000);
}

function clearUrlPath() {
    history.replaceState(null, null, window.location.pathname);
}

function getSlugFromUrl() {
    return window.location.hash.substring(1);
}

// The articles of the last months months, the newest first as _data/articles.json lists them, or the newest article alone when none is that recent; the open one left out, so none at all when it is the only recent one
function getRecentArticles(months, today = new Date()) {
    const currentSlug = getSlugFromUrl() || getHashFromSession();
    const since = new Date(today);
    since.setMonth(since.getMonth() - months);
    const recent = appArticles.filter(article => new Date(article.date) >= since);
    return (recent.length ? recent : appArticles.slice(0, 1)).filter(article => article.slug !== currentSlug);
}

function getCurrentArticle() {
    const currentSlug = getSlugFromUrl() || getHashFromSession();
    return appArticles.find(article => article.slug === currentSlug);
}

function toggleVisibility(selector, visibleClass = 'd-flex') {
    const $element = $(selector);
    if ($element.is('[hidden]') || $element.hasClass('d-none')) {
        $element.prop('hidden', false).removeClass('d-none').addClass(visibleClass);
    } else {
        $element.prop('hidden', true).removeClass(visibleClass);
    }
}

// The date of the last change of the CV, as the daily check of the Netlify functions last saw it, in place of the one of the build; by the address of the CV, since a language without a CV opens the one of another
function updateCvDate(lang) {
    fetch('/.netlify/functions/cv')
        .then(response => response.json())
        .then(dates => {
            const updated = dates?.[$('#cv-download').attr('href')];
            // An answer without this CV, as the 429 of the rate limit: the date of the build stays
            if (typeof updated !== 'string') return;
            $('#last-update-date time').attr('datetime', updated).text(convertDate(updated, lang, { dateStyle: 'long', timeZone: 'UTC' }, false));
        })
        .catch(error => {
            console.warn('CV date not updated', error);
        });
}

function loadBingo() {
    let timer = null;
    let number = 0;
    const target = 2713;
    const labelBtn = $('#bingo-btn').text();

    // Running or not is told by the timer, not the count: a second press before the first tick of the counter stops the round instead of starting a second timer
    $('#bingo-btn').on('click', function () {
        if (timer === null) {
            $('#bingo-timer').removeClass('victory defeat');
            $('#bingo-btn').text($('#bingo-btn').data('stop'));
            timer = setInterval(() => {
                number++;
                $('#bingo-timer').text(number);
            }, 10);
        } else {
            // Win or lose, the round ends: stop counting and reset for a replay.
            clearInterval(timer);
            timer = null;
            $('#bingo-timer').addClass(number === target ? 'victory' : 'defeat');
            $('#bingo-btn').text(labelBtn);
            number = 0;
        }
    });
}

// Turns a card over when its toggle is clicked (Enter and Space click a button too), and back again: the soft skill cards (a padlock) and the certifications counter (a question mark, data-icons of the button naming its two icons); the hidden back is inert, so its links can't be tabbed to; while a card of a carousel is open the carousel stops sliding, so its back stays on screen
function initFlipCards() {
    $(document).on('click', '.soft-card-toggle', function () {
        const card = $(this).closest('.soft-card');
        const unlocked = !card.hasClass('is-unlocked');
        const [closedIcon, openIcon] = ($(this).data('icons') || 'icon-lock icon-unlock').split(' ');
        card.toggleClass('is-unlocked', unlocked);
        $(this).attr('aria-expanded', String(unlocked)).find('i').toggleClass(closedIcon, !unlocked).toggleClass(openIcon, unlocked);
        card.find('.soft-card-back').attr({ 'aria-hidden': String(!unlocked), inert: unlocked ? null : '' });
        // The lazy pictures of the back (logos, flags) never start while it is turned away: they load as it turns over
        if (unlocked) {
            card.find('.soft-card-back img[loading="lazy"]').attr('loading', 'eager');
        }
        const carousel = card.closest('.owl-carousel');
        carousel.trigger(carousel.find('.soft-card.is-unlocked').length ? 'stop.owl.autoplay' : 'play.owl.autoplay');
    });
}

// A filter button on the back of a counter (a subject of the certifications, a continent of the flags) keeps only the items of its group (data-filter of each item), the one without a group shows them all; the pressed button says so with aria-pressed
function initCounterFilters() {
    $(document).on('click', '.counter-filter button', event => {
        const button = event.currentTarget;
        const { filter } = button.dataset;
        $(button).attr('aria-pressed', 'true').siblings().attr('aria-pressed', 'false');
        // An item may belong to several groups (a job that was an internship then a permanent one), listed in its data-filter
        for (const item of $(button).closest('.soft-card-back').find('li[data-filter]')) {
            item.hidden = Boolean(filter) && !item.dataset.filter.split(' ').includes(filter);
        }
    });
}

// Hovered with a mouse, a counter of #counter-section leans towards the pointer as it moves (at most 8 degrees each way, through the --tilt-x and --tilt-y properties its CSS transform reads, one update per frame), and straightens when the pointer leaves; nothing on touch screens or for visitors who ask for less motion
function initCounterTilt() {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
        return;
    }
    let frame = 0;
    // event.currentTarget is the card the delegated handler matched
    $(document).on('mousemove', '#counter-section .stat-card', event => {
        const { currentTarget: card, clientX, clientY } = event;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            const box = card.getBoundingClientRect();
            const x = (clientX - box.left) / box.width - 0.5;
            const y = (clientY - box.top) / box.height - 0.5;
            card.style.setProperty('--tilt-x', `${(-y * 16).toFixed(1)}deg`);
            card.style.setProperty('--tilt-y', `${(x * 16).toFixed(1)}deg`);
        });
    });
    $(document).on('mouseleave', '#counter-section .stat-card', event => {
        cancelAnimationFrame(frame);
        event.currentTarget.style.removeProperty('--tilt-x');
        event.currentTarget.style.removeProperty('--tilt-y');
    });
}

// The section a menu link scrolls to: while its alt label shows, the section of that label (data-alt-target, the skills carousel for the Projects menu) if it is on screen at this size (the carousel is not on phones), its own href otherwise
function menuTarget(link) {
    const alt = $(link.dataset.altTarget || []);
    if ($('#ftco-nav').hasClass('show-alt') && alt.length && alt.css('display') !== 'none') {
        return alt;
    }
    return $($.attr(link, 'href'));
}

// A menu with an alt label (has-alt, the Projects menu also naming the Skills) turns over like a card every 3 seconds, the class show-alt of the menu bringing the alt face up; the swap waits while the pointer or the keyboard is on the menu, and never starts for visitors who ask for less motion
function initNavAlt() {
    const menu = $('#ftco-nav');
    // An alt label whose section is not on the page (the skills carousel in a mobile build) is dropped: the menu keeps its own label
    menu.find('.has-alt').filter((index, link) => link.dataset.altTarget && !$(link.dataset.altTarget).length).removeClass('has-alt').find('.nav-alt').remove();
    if (!menu.find('.has-alt').length || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        return;
    }
    let held = false;
    menu.on('mouseenter focusin', () => { held = true; }).on('mouseleave focusout', () => { held = false; });
    setInterval(() => {
        if (!held) {
            menu.toggleClass('show-alt');
        }
    }, 3000);
}

// A faint blue halo follows the mouse over the whole page (its place in --x and --y, read by its CSS transform) and the mouse drops a lightning spark every 50px it travels, kept calm for the eyes: small zigzags drawn on a canvas the size of the window, at the pixel ratio of the screen so they stay sharp, each drifting slowly off at its own angle (the golden angle from one to the next, no random numbers) and fading out within half a second, at most 8 at a time; the frames run only while a spark is alive, and everything fades out when the pointer leaves the window; nothing on touch screens, for visitors who ask for less motion or without a 2D canvas
function initCursorSparks() {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
        return;
    }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
        return;
    }
    const layer = document.createElement('div');
    layer.id = 'cursor-sparks';
    layer.setAttribute('aria-hidden', 'true');
    const halo = document.createElement('div');
    halo.className = 'cursor-halo';
    layer.append(halo, canvas);
    document.body.append(layer);
    const root = getComputedStyle(document.documentElement);
    const colours = ['--yellow', '--orange'].map(name => root.getPropertyValue(name).trim());
    const resize = () => {
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(window.innerWidth * ratio);
        canvas.height = Math.round(window.innerHeight * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    $(window).on('resize', resize);
    let sparks = [];
    let count = 0;
    let frame = 0;
    // Where the last spark was dropped, the first move dropping one
    let last = { x: -Infinity, y: -Infinity };
    const draw = () => {
        context.clearRect(0, 0, window.innerWidth, window.innerHeight);
        sparks = sparks.filter(spark => (spark.life -= 0.04) > 0);
        context.lineWidth = 1.5;
        for (const spark of sparks) {
            spark.x += spark.dx;
            spark.y += spark.dy;
            // A zigzag of two strokes along its way, bent to one side then the other
            context.globalAlpha = spark.life * 0.8;
            context.strokeStyle = spark.colour;
            context.beginPath();
            context.moveTo(spark.x, spark.y);
            context.lineTo(spark.x + spark.dx * 2 + spark.dy, spark.y + spark.dy * 2 - spark.dx);
            context.lineTo(spark.x + spark.dx * 3 - spark.dy, spark.y + spark.dy * 3 + spark.dx);
            context.stroke();
        }
        frame = sparks.length ? requestAnimationFrame(draw) : 0;
    };
    $(document).on('mousemove', event => {
        const { clientX, clientY } = event;
        layer.style.setProperty('--x', `${clientX}px`);
        layer.style.setProperty('--y', `${clientY}px`);
        layer.classList.add('is-visible');
        if (Math.hypot(clientX - last.x, clientY - last.y) < 50) {
            return;
        }
        last = { x: clientX, y: clientY };
        // One spark from the tip of the pointer, the oldest dropped past 8
        const angle = count * 2.4;
        const speed = 0.6 + (count % 3) * 0.3;
        sparks.push({ x: clientX, y: clientY, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, colour: colours[count % 2], life: 1 });
        count++;
        sparks = sparks.slice(-8);
        frame ||= requestAnimationFrame(draw);
    });
    // Leaving the window, the pointer goes out to no element
    $(document).on('mouseout', event => {
        if (!event.relatedTarget) {
            layer.classList.remove('is-visible');
        }
    });
}

// A link of the missions to a project card (#esh) scrolls to the card and opens it as on hover: the focus goes to its Explore button, so :focus-within shows its overlay and the keyboard lands on it too; a link to anything else keeps its default
function initProjectLinks() {
    // The pointer stays where the click was, now over another card: that card ignores it (projects-pinned) until the pointer really moves or the focus leaves, so only the linked card is open
    const unpin = () => document.body.classList.remove('projects-pinned');
    $(document).on('pointermove', event => {
        if (event.originalEvent?.movementX || event.originalEvent?.movementY) {
            unpin();
        }
    });
    $(document).on('click', '.resume-details a[href^="#"]', function (event) {
        const card = $($.attr(this, 'href')).filter('.project');
        if (!card.length) {
            return;
        }
        event.preventDefault();
        document.body.classList.add('projects-pinned');
        // A card not scrolled into view yet is still hidden (visibility: hidden of .ftco-animate), and a hidden button can't take the focus: reveal it first, as the scroll reveal would
        if (!card.hasClass('ftco-animated')) {
            card.addClass('fadeInUp ftco-animated');
        }
        card.one('focusout', unpin);
        $('html, body').animate({ scrollTop: card.offset().top - navbarHeight() }, 500, () => {
            card.find('.explore')[0]?.focus({ preventScroll: true });
        });
    });
}

// Opens the certificates of a hard skill in a popover from its PDF icon, since a tooltip can't hold links the pointer can reach: drawn in the body, where the carousel can't clip it, toggled by a click, closed by a click elsewhere or Escape (which gives the focus back to the icon); once open, the focus moves to its first link, so the keyboard reaches them too; the instance is kept as docsPopover, since an element's popover property is the HTML popover attribute
function initDocPopovers() {
    const buttons = $('.hard-skill-docs').each(function () {
        this.docsPopover = new bootstrap.Popover(this, { html: true, container: 'body', boundary: 'window', placement: 'top', trigger: 'manual', content: $(this).next('.hard-skill-docs-list').html() });
    });
    buttons.on('click', function () {
        this.docsPopover.toggle();
    });
    buttons.on('shown.bs.popover', function () {
        this.docsPopover.getTipElement().querySelector('a')?.focus();
    });
    $(document).on('click', event => {
        buttons.each(function () {
            if (!this.contains(event.target) && !$(event.target).closest('.popover').length) {
                this.docsPopover.hide();
            }
        });
    });
    $(document).on('keydown', event => {
        if (event.key !== 'Escape') return;
        buttons.each(function () {
            if (this.docsPopover.getTipElement().isConnected) {
                this.docsPopover.hide();
                this.focus();
            }
        });
    });
}

// Lights the stages of the delivery pipeline one after the other, a stage every 1.2s, back to the first after the last, only while the pipeline is on screen; not started when the visitor asked for reduced motion
function initPipelineLoop() {
    const pipeline = document.querySelector('.pipeline');
    // The webhook between the CI and CD boxes is a stage too: its heartbeat runs once the CI has passed
    const steps = pipeline ? [...pipeline.querySelectorAll('.pipeline-step, .pipeline-link')] : [];
    if (!steps.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }
    // A stage is one step, or all the branches out of the deploy, lit together
    const stages = [];
    for (const step of steps) {
        const branches = step.closest('.pipeline-branches');
        const last = stages.at(-1);
        if (branches && last?.branches === branches) {
            last.steps.push(step);
        } else {
            stages.push({ branches, steps: [step] });
        }
    }
    const light = (index, on) => stages[index].steps.forEach(step => step.classList.toggle('is-active', on));
    // One glowing stretch for the line, run from the lit stage to the next one, so the eye follows it without a break where the line of one step meets the next; the heartbeat and the fork have their own beat along their drawn paths
    const runner = document.createElement('span');
    runner.className = 'pipeline-runner';
    runner.setAttribute('aria-hidden', 'true');
    pipeline.after(runner);
    // A box from the frame of the runner
    const place = element => {
        const box = element.getBoundingClientRect();
        const frame = runner.parentElement.getBoundingClientRect();
        return { left: box.left - frame.left, right: box.right - frame.left, x: box.left + box.width / 2 - frame.left, y: box.top + box.height / 2 - frame.top };
    };
    // Where the route enters ('in') or leaves ('out') a stage: the centre of its circle, which hides the stretch; for the webhook the start or the end of its beat, and for the branches the trunk of their fork (47px before their first circle, 56px wide, both scaled down alike), where a beat of their own takes over: there the stretch stops, or starts, with its end on the point, half its width away, so it never runs over the drawn path; level with the line (y)
    const point = (index, side, y) => {
        const { branches, steps: [step] } = stages[index];
        const trace = step.querySelector('.pipeline-ecg-trace');
        const box = place(trace ?? step.querySelector('.pipeline-icon') ?? step);
        let { x } = box;
        const half = runner.offsetWidth / 2;
        if (branches) {
            x = box.left - 47 * (box.right - box.left) / 56 - half;
        } else if (trace) {
            x = side === 'out' ? box.right + half : box.left - half;
        }
        return { x, y: y ?? box.y };
    };
    const at = (x, y) => `translate(${x}px, ${y}px)`;
    // Runs the stretch from a stage to the next one in the time of a stage; none on the branches, whose fork has its own beat, nor after another last stage: the loop starts again from the first circle
    const run = index => {
        const { branches, steps: stageSteps } = stages[index];
        if (branches || index === stages.length - 1) {
            return;
        }
        const from = point(index, 'out');
        const to = point(index + 1, 'in', from.y);
        const start = at(from.x, from.y);
        const end = { transform: at(to.x, to.y), opacity: 1 };
        // Out of the webhook the stretch waits, unseen, for the beat to cross the trace in the first half of the stage, then takes over at its end
        const frames = stageSteps[0].querySelector('.pipeline-ecg-trace')
            ? [{ transform: start, opacity: 0 }, { transform: start, opacity: 0, offset: 0.5 }, { transform: start, opacity: 1, offset: 0.5 }, end]
            : [{ transform: start, opacity: 1 }, end];
        runner.animate?.(frames, { duration: 1200, easing: 'linear' });
    };
    let current = 0;
    let timer = null;
    light(current, true);
    new IntersectionObserver(([entry]) => {
        // Off screen: the loop stops where it is and goes on from there when the pipeline comes back
        if (!entry.isIntersecting) {
            clearInterval(timer);
            timer = null;
            return;
        }
        if (timer) {
            return;
        }
        run(current);
        timer = setInterval(() => {
            light(current, false);
            current = (current + 1) % stages.length;
            light(current, true);
            run(current);
        }, 1200);
    }).observe(pipeline);
}

// The Google scripts of the contact form, once it is on screen, only if the visitor allows the third-party services of the consent banner (js/consent.js): otherwise the notice of the form asks for them, and the next choice that allows them loads the scripts
function loadContactScripts() {
    if (loadContactScripts.loaded) {
        return;
    }
    const notice = document.getElementById('contact-consent');
    notice.hidden = hasConsent('services');
    if (!notice.hidden) {
        return;
    }
    loadContactScripts.loaded = true;
    const gapi = document.createElement('script');
    gapi.src = 'https://apis.google.com/js/api.js';
    gapi.crossOrigin = 'anonymous';
    gapi.onload = gapiLoaded;
    document.body.appendChild(gapi);

    const gsi = document.createElement('script');
    gsi.src = 'https://accounts.google.com/gsi/client';
    gsi.onload = gisLoaded;
    document.body.appendChild(gsi);

    const recaptcha = document.createElement('script');
    recaptcha.src = `https://www.google.com/recaptcha/api.js?hl=${getCurrentLanguage()}&onload=initCaptcha&render=explicit`;
    document.body.appendChild(recaptcha);
}

// Live SaaS embed tied to Calendly's booking backend, not vendored like the static libs.
const CALENDLY_WIDGET = 'https://assets.calendly.com/assets/external/widget';

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            reject(new Error(`Failed to load ${src}`));
        };
        document.head.appendChild(script);
    });
}

// The booking popup of Calendly, its widget only fetched on the first booking, not on every page load
function openCalendly(url) {
    const primaryColor = cssVarToHex('--primary');
    if (!document.querySelector(`link[href="${CALENDLY_WIDGET}.css"]`)) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = `${CALENDLY_WIDGET}.css`;
        document.head.appendChild(css);
    }
    loadScriptOnce(`${CALENDLY_WIDGET}.js`)
        .then(() => Calendly.initPopupWidget({ url, color: primaryColor }))
        .catch(error => {
            // Without the widget, the booking page itself still works.
            console.error(error);
            window.open(url, '_blank', 'noopener');
        });
}

const scriptPromises = new Map();
function loadScriptOnce(src) {
    if (!scriptPromises.has(src)) {
        scriptPromises.set(src, loadScript(src).catch(error => {
            // Don't cache a failed load (offline, dropped connection while
            // the machine slept): drop the memoised promise so a later
            // trigger can retry from scratch.
            scriptPromises.delete(src);
            throw error;
        }));
    }
    return scriptPromises.get(src);
}

function loadDoughnutLabelPlugin() {
    if (window.Chart.registry.plugins.get('doughnutLabel')) {
        return undefined;
    }
    return loadScriptOnce('js/chartjs-plugin-doughnutlabel.min.js');
}

// `type` decides whether the doughnutLabel plugin (only useful for
// doughnut/pie's cutout) is worth fetching alongside Chart.js core.
function loadChartJs(type = 'doughnut') {
    const corePromise = window.Chart ? Promise.resolve() : loadScriptOnce('js/chart.umd.min.js');
    if (type !== 'doughnut' && type !== 'pie') {
        return corePromise;
    }
    return corePromise.then(loadDoughnutLabelPlugin);
}

// doughnutlabel's auto-shrink is broken (reads the wrong innerRadius), so refit the text ourselves.
const CENTER_TEXT_BASE_FONT_SIZE = 16;
function fitCenterTextToHole(chartInstance) {
    const labelOption = chartInstance.options.plugins.doughnutLabel?.labels?.[0];
    const innerRadius = chartInstance.getDatasetMeta(0).controller?.innerRadius;
    if (!labelOption || !innerRadius) {
        return;
    }
    const ctx = chartInstance.ctx;
    ctx.font = `${labelOption.font.weight} ${CENTER_TEXT_BASE_FONT_SIZE}px ${labelOption.font.family}`;
    const textWidth = ctx.measureText(labelOption.text).width;
    const textHeight = CENTER_TEXT_BASE_FONT_SIZE * 1.2;
    const diagonal = Math.hypot(textWidth, textHeight);
    const scale = Math.min(1, (2 * innerRadius) / diagonal);
    labelOption.font.size = Math.max(8, Math.floor(CENTER_TEXT_BASE_FONT_SIZE * scale));
}

function createCircularChart({
    canvasId,
    type = 'doughnut',
    data,
    backgroundColor,
    labels,
    title,
    subtitle,
    centerText,
    cutout = '50%'
}) {
    const canvas = $(`#${canvasId}`)[0];
    const existingChart = Chart.getChart(canvas);
    if (existingChart) {
        return existingChart;
    }
    const context = canvas.getContext('2d');
    const total = data.reduce((a, b) => a + b, 0);
    // doughnutLabel needs a cutout hole to draw into - only doughnut/pie have one.
    const supportsCenterText = centerText && (type === 'doughnut' || type === 'pie');
    // The site font (--font-family in common.css), so the chart follows it.
    const fontFamily = getComputedStyle(document.documentElement).getPropertyValue('--font-family').trim();

    chart = new Chart(context, {
        type,
        // Runs before the global doughnutLabel plugin's own beforeDraw, so it reads the corrected size the same frame.
        plugins: supportsCenterText ? [{
            id: 'centerTextFit',
            beforeDraw: (chartInstance) => fitCenterTextToHole(chartInstance)
        }] : [],
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor,
                borderWidth: 0,
            }]
        },
        options: {
            plugins: {
                tooltip: {
                    enabled: false
                },
                ...(supportsCenterText && {
                    doughnutLabel: {
                        labels: [{
                            text: centerText,
                            font: { family: fontFamily, size: 16, weight: 'bold' },
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-color').trim()
                        }]
                    }
                }),
                title: {
                    display: true,
                    text: title,
                    color: getComputedStyle(document.documentElement).getPropertyValue('--text-color').trim(),
                    font: {
                        family: fontFamily,
                        size: 18,
                        weight: 'bold'
                    },
                    padding: {
                        top: 10,
                        bottom: 20
                    }
                },
                subtitle: {
                    display: true,
                    text: subtitle,
                    color: `#${cssVarToHex('--secondary')}`,
                    font: {
                        family: fontFamily,
                        size: 14,
                        weight: 'normal'
                    },
                    padding: {
                        bottom: 15
                    }
                },
                legend: {
                    position: 'bottom',
                    align: 'center',
                    labels: {
                        font: {
                            family: fontFamily,
                            size: 13,
                            weight: '400'
                        },
                        boxWidth: 14,
                        boxHeight: 14,
                        padding: 14,
                        usePointStyle: false,
                        generateLabels(legendChart) {
                            const chartData = legendChart.data;
                            return chartData.labels.map((label, i) => {
                                const value = chartData.datasets[0].data[i];
                                const percentage = ((value / total) * 100).toFixed(0);
                                return {
                                    text: `${label} (${percentage}%)`,
                                    fillStyle: chartData.datasets[0].backgroundColor[i],
                                    // 0, not omitted: Chart.js would default to a 1px #666 stroke.
                                    lineWidth: 0,
                                    fontColor: getComputedStyle(document.documentElement).getPropertyValue('--text-color').trim()
                                };
                            });
                        }
                    }
                }
            },
            cutout,
            responsive: true,
            animation: {
                animateRotate: true,
                duration: 2000,
                easing: 'easeInOutCubic'
            }
        }
    });

    if (supportsCenterText) {
        fitCenterTextToHole(chart);
    }

    return chart;
}

(function ($) {
    "use strict";

    // The hero is at least as tall as the window, and grows past it when its text needs more (a phone held sideways, a small phone), rather than spilling over the About section
    const fullHeight = function () {
        $('.js-fullheight').css('min-height', $(window).height());
        $(window).on('resize', function () {
            $('.js-fullheight').css('min-height', $(window).height());
        });
    };
    fullHeight();

    const burgerMenu = function () {
        $('body').on('click', '.navbar-toggler', function (event) {
            event.preventDefault();
            if ($('#ftco-nav').is(':visible')) {
                $(this).removeClass('active');
            } else {
                $(this).addClass('active');
            }
        });
    };
    burgerMenu();
    // The open menu makes the navbar taller, the folded one gives the height back
    $('#ftco-nav').on('shown.bs.collapse hidden.bs.collapse', measureSections);

    const onePageClick = function () {
        $(document).on('click', '#ftco-nav a[href^="#"]', function (event) {
            event.preventDefault();
            // The navbar is on every page but its section targets are not, so
            // bail when the href points to an id absent from the current page.
            const target = menuTarget(this);
            if (!target.length) {
                return;
            }
            scrollToSection(target, navbarHeight);
        });
    };
    onePageClick();

    // The contact buttons of the hero and of hire me link to /<lang>#contact-section: the browser's own jump puts the section under the fixed navbar and stays where it landed while the pictures and blocks above still grow, so a link to a section of this page scrolls as the menu does, under the navbar and kept in place
    $(document).on('click', 'a[href*="#"]:not([href^="#"])', function (event) {
        const target = $(document.getElementById(this.hash.substring(1)));
        if (this.pathname !== window.location.pathname || !target.closest('#ftco-main').length) {
            return;
        }
        event.preventDefault();
        scrollToSection(target, navbarHeight);
    });

    // The hard skills carousel starts once its section comes near the screen: Owl Carousel measures every card as it starts, a long task at load for a section far down the page, and hidden on phones (d-none below 576px), where it then never starts
    const carousel = function () {
        const first = `#${appSkills[0]}`;
        const section = document.getElementById('carousel-section');
        // The blog and a mobile build have no carousel, and don't load Owl Carousel
        if (!section) {
            return;
        }
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) {
                return;
            }
            observer.disconnect();
            // A carousel the visitor already started from its menu stays the one shown
            if ($('.owl-carousel.owl-loaded').length === 0) {
                initCarousel(first);
            }
        }, { rootMargin: '400px 0px' });
        observer.observe(section);
    };
    carousel();

    $(window).on('scroll', function () {
        const scrollTop = $(this).scrollTop(),
            navbar = $('#ftco-navbar'),
            wasAwake = navbar.hasClass('awake');
        // Fixed, opaque navbar past 150px
        navbar.toggleClass('scrolled', scrollTop >= 150);
        // Brand switches from light to theme color past 350px
        navbar.toggleClass('awake', scrollTop >= 350);
        // Smooths the awake -> scrolled transition only when scrolling back
        // up out of the awake zone (not when first scrolling down into it)
        navbar.toggleClass('sleep', scrollTop >= 150 && scrollTop < 350 && wasAwake);
    });

    const counter = function () {
        const numbers = document.querySelectorAll('.number');
        if (!numbers.length) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // Made when the first number comes into view: building an Intl.NumberFormat loads the number data of the language, a cost at load for a section far down the page
        let formatter = null;
        const animate = function (el) {
            formatter ??= new Intl.NumberFormat(getCurrentLanguage());
            const target = Number(el.dataset.number) || 0;
            if (reduce) {
                el.textContent = formatter.format(target);
                return;
            }
            const duration = 2000;
            const start = performance.now();
            const step = function (now) {
                const progress = Math.min(Math.max((now - start) / duration, 0), 1);
                const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
                el.textContent = formatter.format(Math.round(target * eased));
                if (progress < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        };
        // rootMargin trims 5% off the viewport bottom so the count starts as the
        // element reaches 95% of the viewport height, as the scroll reveal below does.
        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    animate(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -5% 0px' });
        numbers.forEach(function (el) {
            observer.observe(el);
        });
    };
    counter();

    const contentWayPoint = function () {
        // A block is revealed once its top reaches 95% of the window height (rootMargin trims 5% off the bottom, as the offset: '95%' of the Waypoints plugin it replaces), read by the browser off the main thread instead of measuring every block at load and on each scroll
        const blocks = document.querySelectorAll('.ftco-animate');
        // A page without animated blocks needs no observer
        if (blocks.length === 0) {
            return;
        }
        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    observer.unobserve(entry.target);
                    if (!entry.target.classList.contains('ftco-animated')) {
                        entry.target.classList.add('item-animate');
                        setTimeout(revealQueuedItems, 100);
                    }
                }
            });
        }, { rootMargin: '0px 0px -5% 0px' });
        blocks.forEach(function (el) {
            observer.observe(el);
        });
    };
    contentWayPoint();

    // The scroll-down arrow's own href (#projects-section) is its target; preventDefault keeps the animated scroll and leaves the URL hash alone.
    $('.mouse-icon').on('click', function (event) {
        event.preventDefault();
        const target = $(this.hash);
        if (!target.length) {
            return;
        }
        scrollToSection(target, 0);
    });

    const TxtRotate = function (el, toRotate, period) {
        this.toRotate = toRotate;
        this.el = el;
        this.loopNum = 0;
        this.period = Number.parseInt(period, 10) || 2000;
        this.txt = '';
        this.tick();
        this.isDeleting = false;
    };
    TxtRotate.prototype.tick = function () {
        const i = this.loopNum % this.toRotate.length;
        const fullTxt = this.toRotate[i];

        this.txt = this.isDeleting ? fullTxt.substring(0, this.txt.length - 1) : fullTxt.substring(0, this.txt.length + 1);
        this.el.html('<span class="wrap"></span>');
        this.el.find('.wrap').text(this.txt);

        let delta = 300 - Math.random() * 100;

        if (this.isDeleting) {
            delta /= 2;
        }

        if (!this.isDeleting && this.txt === fullTxt) {
            delta = this.period;
            this.isDeleting = true;
        } else if (this.isDeleting && this.txt === '') {
            this.isDeleting = false;
            this.loopNum++;
            delta = 500;
        }

        setTimeout(() => {
            this.tick();
        }, delta);
    };
    $('.txt-rotate').each(function () {
        const toRotate = appParseJson($(this).attr('data-rotate'), null);
        const period = $(this).attr('data-period');
        // No data-rotate, or one that is not JSON: the text stays as written
        if (toRotate) {
            this.txtRotate = new TxtRotate($(this), toRotate, period);
        }
    });

    // Each Bootstrap tooltip is made the first time its control is pointed at or focused, not the 50 of the home page at load (a long task on a phone); the event that made it reached the control before the listeners of the tooltip, so it is sent again to them, and the tooltip opens as if it had always been there
    const tooltipTriggers = ['mouseenter', 'focusin'];
    $('[data-bs-toggle="tooltip"]').each((index, control) => {
        const create = event => {
            tooltipTriggers.forEach(type => control.removeEventListener(type, create));
            control.tooltip = new bootstrap.Tooltip(control);
            $(control).trigger(event.type);
        };
        tooltipTriggers.forEach(type => control.addEventListener(type, create));
        // A mouse click focuses the control, and Bootstrap's focus trigger then kept the tooltip open until a click elsewhere: drop that focus so it closes with the pointer; a keyboard press (detail 0) keeps it
        control.addEventListener('click', event => {
            if (event.detail > 0) {
                control.blur();
            }
        });
    });

})(jQuery);

function labelCarouselControls(target) {
    // Owl Carousel marks these role="presentation" by default, which conflicts
    // with the aria-label they need since they're real, focusable controls.
    $(target).find('.owl-prev').removeAttr('role').attr('aria-label', getMessage('carousel-prev'));
    $(target).find('.owl-next').removeAttr('role').attr('aria-label', getMessage('carousel-next'));
    $(target).find('.owl-dot').each(function (index) {
        $(this).attr('aria-label', `${getMessage('carousel-dot')} ${index + 1}`);
    });
}

// The black band shows a spinner instead of empty cards: is-loading on the carousel while the pictures of the cards it shows are still on their way (lazy, they only start once the carousel is shown, or once autoplay slides to them), and for at least minimum ms when given (a tab the visitor clicks shows it even with every picture in the cache); checked again at each picture that loads or fails (a failed picture counts as complete) and once the minimum is over, against the latest end any call set (data loading-until), so two calls at once never end it early
function showCarouselLoading(target, minimum = 0) {
    const missing = () => [...$(target).find('.owl-item.active img')].filter(img => !img.complete);
    const pending = missing();
    if (!pending.length && !minimum) {
        return;
    }
    const until = Math.max(Date.now() + minimum, $(target).data('loading-until') || 0);
    $(target).addClass('is-loading').data('loading-until', until);
    const done = () => {
        if (Date.now() >= $(target).data('loading-until') && !missing().length) {
            $(target).removeClass('is-loading');
        }
    };
    if (minimum) {
        setTimeout(done, minimum);
    }
    for (const img of pending) {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
    }
}

// The number of cards per slide stays the same whatever the number of cards: a filter keeping two hard skills shows them at the size of the others, centred (css/app.css), not stretched over the slide
function initCarousel(target) {
    $(target).owlCarousel({
        // rewind instead of loop: loop clones items at both ends (+100 extra DOM nodes for hard skills alone)
        loop: false,
        rewind: true,
        lazyLoad: true,
        autoplay: true,
        margin: 10,
        animateOut: 'fadeOut',
        animateIn: 'fadeIn',
        nav: true,
        autoplayHoverPause: false,
        items: 4,
        navText: ['<span class="icon-chevron-circle-left"></span>', '<span class="icon-chevron-circle-right"></span>'],
        responsive: carouselItems[target] ?? carouselItems.default
    });
    labelCarouselControls(target);
    $(`.owl-menu[data-target="${target}"]`).addClass("active").siblings('.owl-menu').removeClass('active');
    $(target).addClass('active');
    showCarouselLoading(target);
    // Autoplay or the arrows bring new cards in: the spinner again while their pictures are missing; bound once, a carousel started again (initSkillFilter) keeps one handler
    $(target).off('translated.owl.carousel').on('translated.owl.carousel', () => showCarouselLoading(target));
}

// A filter button above a skills carousel (data-target of its filter: the hard skills, the soft skills) keeps only the cards of its category (data-filter of each card, several categories apart with spaces), the one without a category shows them all: the carousel is taken apart, given the matching cards of the full list (kept in data all-items, the same elements, so their tooltips, popovers and padlocks stay) and started again
function initSkillFilter() {
    $(document).on('click', '.skill-filter button', event => {
        const button = event.currentTarget;
        const { filter } = button.dataset;
        const { target } = $(button).closest('.skill-filter')[0].dataset;
        $(button).attr('aria-pressed', 'true').siblings().attr('aria-pressed', 'false');
        $(target).trigger('destroy.owl.carousel').removeClass('owl-loaded');
        const all = $(target).data('all-items') || $(target).children().toArray();
        $(target).data('all-items', all).children().detach();
        $(target).append(all.filter(item => !filter || item.dataset.filter.split(' ').includes(filter)));
        // Asked for by the visitor, as a tab: the pictures of the kept cards load now, so the next slides are ready
        $(target).find('img').attr('loading', 'eager');
        initCarousel(target);
    });
}

// Badge/tag text is already localized server-side (separate _en/_fr builds),
// so filters are built straight from the rendered DOM instead of duplicating
// the experience data in JS.
// The number of an ISO standard (ISO 27001 gives 27001), Infinity for any other
const isoNumber = name => Number(/^ISO (\d+)/.exec(name)?.[1] ?? Infinity);

// The ISO standards first, by number, then the others in the order they came (a stable sort keeps two non-ISO ones as they were)
const sortStandards = values => [...values].sort((a, b) => {
    const [x, y] = [isoNumber(a), isoNumber(b)];
    return x === y ? 0 : x - y;
});

function initExperienceFilters() {
    const container = document.getElementById('experiences');
    const wraps = container ? [...container.querySelectorAll('.resume-wrap')] : [];
    if (!wraps.length) {
        return;
    }

    const groups = [
        { key: 'type', selector: '.badge', label: getMessage('filter-contract') },
        { key: 'companyType', selector: '.company-type-badge', label: getMessage('filter-company-type') },
        { key: 'companySize', selector: '.company-size-badge', label: getMessage('filter-company-size') },
        { key: 'sector', selector: '.sector-tag', label: getMessage('filter-sector') },
        { key: 'standard', selector: '.standard-tag', label: getMessage('filter-standard'), order: sortStandards }
    ];
    groups.forEach(g => { g.values = new Set(); });
    // Every contract of the site is a chip, in the order of resume.json, even one no experience has yet (data-contracts of #experiences)
    appParseJson(container.dataset.contracts, []).forEach(contract => groups[0].values.add(contract));

    wraps.forEach(wrap => {
        groups.forEach(g => {
            wrap.querySelectorAll(g.selector).forEach(el => g.values.add(el.textContent.trim()));
        });
    });

    const active = new Set();
    const toolbar = document.createElement('div');
    toolbar.id = 'experience-filters';
    // Collapsed by default so the experiences, not ~25 chips, come first.
    toolbar.hidden = true;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'experience-filters-toggle';
    toggleBtn.setAttribute('aria-controls', toolbar.id);
    toggleBtn.setAttribute('aria-expanded', 'false');
    const toggleLabel = document.createElement('span');
    const toggleCaret = document.createElement('span');
    toggleCaret.className = 'filter-toggle-caret';
    toggleCaret.setAttribute('aria-hidden', 'true');
    toggleBtn.append(toggleLabel, toggleCaret);
    toggleBtn.addEventListener('click', () => {
        toolbar.hidden = !toolbar.hidden;
        toggleBtn.setAttribute('aria-expanded', String(!toolbar.hidden));
    });

    // The count keeps an active filter visible once the panel is closed again.
    function updateToggleLabel() {
        const label = getMessage('filter-toggle');
        toggleLabel.textContent = active.size ? `${label} (${active.size})` : label;
        toggleBtn.classList.toggle('active', active.size > 0);
    }
    updateToggleLabel();

    function applyFilters() {
        updateToggleLabel();
        let visibleCount = 0;
        wraps.forEach(wrap => {
            const texts = new Set([...wrap.querySelectorAll(groups.map(g => g.selector).join(', '))]
                .map(el => el.textContent.trim()));
            const visible = active.size === 0 || [...active].every(f => texts.has(f));
            wrap.classList.toggle('filtered-out', !visible);
            if (visible) {
                visibleCount++;
                // Filtering can bring a card into view below the fold without
                // ever crossing the scroll reveal that normally
                // reveals it, leaving it stuck at opacity: 0.
                if (!wrap.classList.contains('ftco-animated')) {
                    wrap.classList.add('fadeInUp', 'ftco-animated');
                }
            }
        });
        $('#experiences-empty').toggleClass('d-none', visibleCount !== 0);
    }

    groups.forEach(g => {
        if (!g.values.size) {
            return;
        }
        const group = document.createElement('div');
        group.className = 'filter-group';
        const label = document.createElement('span');
        label.className = 'filter-group-label';
        label.textContent = g.label;
        group.appendChild(label);
        (g.order ? g.order(g.values) : g.values).forEach(value => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'filter-chip';
            chip.textContent = value;
            chip.setAttribute('aria-pressed', 'false');
            chip.addEventListener('click', () => {
                const isActive = active.has(value);
                isActive ? active.delete(value) : active.add(value);
                chip.classList.toggle('active', !isActive);
                chip.setAttribute('aria-pressed', String(!isActive));
                applyFilters();
            });
            group.appendChild(chip);
        });
        toolbar.appendChild(group);
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.id = 'experience-filters-reset';
    resetBtn.className = 'filter-reset';
    resetBtn.textContent = getMessage('filter-reset');
    resetBtn.addEventListener('click', () => {
        active.clear();
        toolbar.querySelectorAll('.filter-chip.active').forEach(chip => {
            chip.classList.remove('active');
            chip.setAttribute('aria-pressed', 'false');
        });
        applyFilters();
    });
    toolbar.appendChild(resetBtn);

    const empty = document.createElement('p');
    empty.id = 'experiences-empty';
    empty.className = 'd-none';
    empty.textContent = getMessage('filter-no-results');

    container.querySelector('h2.heading').after(toggleBtn, toolbar, empty);
}

// Calendly and Chart.js need a hex, but --primary / --secondary can be oklch() expressions (dark mode): an element resolves them, a 1px canvas turns them into sRGB bytes.
// The error of a field of the contact form, '' when it is valid: required, then at least its minlength and at most its maxlength characters once trimmed, so a value of spaces only counts as empty (minLength and maxLength are -1 without the attribute)
function contactFieldError(field) {
    const length = field.value.trim().length;
    if (length === 0) {
        return getMessage('form-required');
    }
    if (length < field.minLength) {
        return getMessage('form-too-short', { min: field.minLength });
    }
    if (field.maxLength > 0 && length > field.maxLength) {
        return getMessage('form-too-long', { max: field.maxLength });
    }
    return '';
}

// Shows the error of a field under it (its aria-describedby) and marks it aria-invalid, or clears both; true when the field is valid
function checkContactField(field) {
    const error = contactFieldError(field);
    const message = document.getElementById(`${field.id}-error`);
    message.textContent = error;
    message.hidden = !error;
    field.setAttribute('aria-invalid', String(Boolean(error)));
    return !error;
}

// Checks every field of the contact form and moves the focus to the first refused one; true when they are all valid
function validateContactForm(form) {
    const invalid = Array.from(form.querySelectorAll('[data-validate]')).filter(field => !checkContactField(field));
    invalid[0]?.focus();
    return invalid.length === 0;
}

// The files of the contact form kept in the basket, sent with the message: the input only picks them, so a pick adds to the basket and each file can be taken out on its own
let contactAttachments = [];

// The error of one file of the contact form, '' when it is one of the extensions of the accept attribute of its input
function attachmentTypeError(file, input) {
    const extensions = input.accept.split(',');
    const dot = file.name.lastIndexOf('.');
    if (dot < 0 || !extensions.includes(file.name.slice(dot).toLowerCase())) {
        return getMessage('form-file-type', { name: file.name, types: extensions.join(', ') });
    }
    return '';
}

// The first bytes of each accepted format, in hex: a file of that extension must start with one of them, so a program renamed photo.jpg is refused; docx is a zip archive
const FILE_SIGNATURES = { '.pdf': ['25504446'], '.docx': ['504b0304'], '.png': ['89504e470d0a1a0a'], '.jpg': ['ffd8ff'], '.jpeg': ['ffd8ff'] };
// Plain text has no signature: its first bytes must hold no NUL byte, which every program has near its start
const TEXT_EXTENSIONS = new Set(['.txt']);
const SIGNATURE_BYTES = 512;

// Whether the content of a file of an accepted extension matches it, read from its first bytes; an extension with no signature above is taken on its name, and a file that cannot be read is refused
async function contentMatchesExtension(file) {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    try {
        const head = new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer());
        if (TEXT_EXTENSIONS.has(extension)) {
            return !head.includes(0);
        }
        const hex = Array.from(head, byte => byte.toString(16).padStart(2, '0')).join('');
        return FILE_SIGNATURES[extension]?.some(signature => hex.startsWith(signature)) ?? true;
    } catch (error) {
        console.warn(`Attachment ${file.name} not read`, error);
        return false;
    }
}

// Puts the files of a pick or a drop into the basket, in order, while they fit: an accepted extension, a content that matches it (the files of disguised do not), a file not already in it, at most data-max-files files and data-max-mb megabytes in all; returns the errors of the refused ones, one per reason
function addAttachments(files, input, disguised) {
    const { maxFiles, maxMb } = input.closest('.tennis-upload').dataset;
    const errors = new Set();
    const added = [];
    for (const file of files) {
        const typeError = attachmentTypeError(file, input);
        const total = contactAttachments.reduce((sum, kept) => sum + kept.size, 0) + file.size;
        // Not an accepted format
        if (typeError) {
            errors.add(typeError);
        // The right extension on another content
        } else if (disguised.has(file)) {
            errors.add(getMessage('form-file-content', { name: file.name, type: file.name.slice(file.name.lastIndexOf('.')).toLowerCase() }));
        // The same file picked again: kept once, with no error
        } else if (contactAttachments.some(kept => kept.name === file.name && kept.size === file.size && kept.lastModified === file.lastModified)) {
            continue;
        // The basket is full
        } else if (contactAttachments.length >= Number(maxFiles)) {
            errors.add(getMessage('form-file-too-many', { max: Number(maxFiles) }));
        // Over the size of all the files together
        } else if (total > Number(maxMb) * 1024 * 1024) {
            errors.add(getMessage('form-file-too-big', { max: maxMb }));
        } else {
            contactAttachments.push(file);
            added.push(file);
        }
    }
    return { added, errors: [...errors] };
}

// The size of a file in the language of the page: kB under a megabyte, MB above (ko and Mo in French)
function fileSize(bytes) {
    const megabytes = bytes >= 1024 * 1024;
    return new Intl.NumberFormat(document.documentElement.lang, { style: 'unit', unit: megabytes ? 'megabyte' : 'kilobyte', unitDisplay: 'short', maximumFractionDigits: 1 }).format(bytes / (megabytes ? 1024 * 1024 : 1024));
}

// The attachments of the contact form, served like tennis balls: picked or dropped on the court, the valid files fly into the basket (is-in), which then holds one ball per file, a refused one hits the rim and bounces out (is-out) with its error, and the cross of each file takes it back out
function initTennisUpload() {
    const zone = document.querySelector('.tennis-upload');
    if (!zone) {
        return;
    }
    contactAttachments = [];
    const input = zone.querySelector('.tennis-upload-input');
    const court = zone.querySelector('.tennis-upload-zone');
    const list = zone.querySelector('.tennis-upload-files');
    const balls = zone.querySelector('.tennis-basket-balls');
    const status = zone.querySelector('.tennis-upload-status');
    const error = document.getElementById(`${input.id}-error`);

    // Plays the shot again from the start: the class goes, a layout read restarts the animation, the class comes back
    function serve(shot) {
        zone.classList.remove('is-in', 'is-out');
        zone.getBoundingClientRect();
        if (shot) {
            zone.classList.add(shot);
        }
    }

    // The list of the files in the basket, each with its cross, and one ball per file in the basket, the last one dropping in
    function render() {
        list.replaceChildren(...contactAttachments.map(file => {
            const item = document.createElement('li');
            const name = document.createElement('span');
            name.textContent = `${file.name} (${fileSize(file.size)})`;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'tennis-upload-remove';
            remove.setAttribute('aria-label', getMessage('contact-file-remove', { name: file.name }));
            remove.title = remove.getAttribute('aria-label');
            const icon = document.createElement('span');
            icon.className = 'icon-close';
            icon.setAttribute('aria-hidden', 'true');
            remove.append(icon);
            remove.addEventListener('click', () => {
                contactAttachments = contactAttachments.filter(kept => kept !== file);
                render();
                status.textContent = '';
                serve(null);
                input.focus();
            });
            item.append(name, remove);
            return item;
        }));
        list.hidden = contactAttachments.length === 0;
        balls.replaceChildren(...contactAttachments.map(() => Object.assign(document.createElement('span'), { className: 'tennis-basket-ball' })));
    }

    // Reads the first bytes of the files of an accepted extension before the basket takes them, the zone busy meanwhile
    async function take(files) {
        zone.setAttribute('aria-busy', 'true');
        const matches = await Promise.all(files.map(file => attachmentTypeError(file, input) || contentMatchesExtension(file)));
        const disguised = new Set(files.filter((file, index) => matches[index] === false));
        zone.removeAttribute('aria-busy');
        const { added, errors } = addAttachments(files, input, disguised);
        error.textContent = errors.join(' ');
        error.hidden = errors.length === 0;
        input.setAttribute('aria-invalid', String(errors.length > 0));
        // The input only picks: emptied, so the same file can be picked again after being taken out
        input.value = '';
        render();
        status.textContent = added.map(file => getMessage('contact-file-in', { name: file.name })).join(' ');
        // Something new in the basket: the shot goes in, even if another file of the pick was refused
        if (added.length > 0) {
            serve('is-in');
        // Only refused files: out on the rim
        } else if (errors.length > 0) {
            serve('is-out');
        }
    }

    // Serves a pick or a drop: an unexpected error frees the zone and is logged, the basket staying as it was
    function takeFiles(files) {
        take(files).catch(error_ => {
            zone.removeAttribute('aria-busy');
            console.error(error_);
        });
    }

    input.addEventListener('change', () => takeFiles([...input.files]));
    court.addEventListener('dragover', event => {
        event.preventDefault();
        zone.classList.add('is-dragover');
    });
    court.addEventListener('dragleave', () => zone.classList.remove('is-dragover'));
    court.addEventListener('drop', event => {
        event.preventDefault();
        zone.classList.remove('is-dragover');
        // A drop of something that is not a file (a text, a link) leaves the basket as it was
        if (event.dataTransfer.files.length > 0) {
            takeFiles([...event.dataTransfer.files]);
        }
    });
}

function cssVarToHex(name) {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.canvas.width = ctx.canvas.height = 1;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function initIndexPage(langPage) {
        if (window.location.protocol === 'https:') {
            updateCvDate(langPage);
            fetch('/.netlify/functions/visit')
                .then(response => response.json())
                .then(data => {
                    // An answer without the count, as the 429 of the rate limit: 0 rather than an empty counter
                    if (typeof data?.visits !== 'number') {
                        $('#ftco-visitor').text(0);
                        return;
                    }
                    $('#ftco-visitor').text(data.visits);
                })
                .catch(error => {
                    $('#ftco-visitor').text(error);
                });
        }

        // :not(.mouse-icon) excludes the hero's scroll-down arrow, which also
        // carries .nav-link for its Bootstrap base styling but isn't part of
        // the appAllSections sequence (it has its own click handler).
        // Nor is #word-of-day-link, the menu js/word-of-day.js adds in the Android app with its own address.
        $('.nav-link:not(.mouse-icon, #word-of-day-link)').each(function (index, navLink) {
            navLink.href = `#${appAllSections[index]}`;
            const scrollTarget = $($(navLink).attr('href'));
            if (scrollTarget.length) {
                appScrollSections.push(scrollTarget);
            } else {
                // A menu whose section is not on the page (Contact in a mobile build, which leaves the contact section out) is hidden, keeping its place in the sequence of the other links
                $(navLink).closest('.nav-item').prop('hidden', true);
            }
            navLink.addEventListener('click', function (event) {
                event.preventDefault();
                if (appAllSections[index] === appHomeSection) {
                    $('html, body').animate({ scrollTop: 0 }, 500);
                }
                // Check if the link is in subsections
                const subSectionTarget = $($(this).attr('href'));
                if ($(this).closest('#navi').length && subSectionTarget.length) {
                    scrollToSection(subSectionTarget, 180);
                }
                saveHashToSession(appAllSections[index]);
            });
        });

        if (window.location.hash) {
            saveHashToSession(getSlugFromUrl());
            clearUrlPath();
        }

        $('#calendly-cta').on('click', function (event) {
            // The link opens the Calendly page in a new tab without JS; with it, the popup opens over the page instead
            event.preventDefault();
            const url = this.href;
            // Calendly is a third-party service of the consent banner: without it allowed, the banner asks first and the popup opens once it is
            whenConsented('services', () => openCalendly(url));
        });

        $(window).on('scroll', function () {
            // Retains the value of the scroll top with the reference at the middle of the page
            const scrollMiddle = $(this).scrollTop() + ($(window).height() / 2);
            if ($(this).scrollTop() < 150) {
                $(`.nav-link[href*="${appHomeSection}"]`).addClass('active');
                saveHashToSession(appHomeSection);
            }
            let scrolled_id;
            for (const appScrollSection of appScrollSections) {
                const scrollStartZone = appScrollSection.offset().top;
                const scrollEndZone = scrollStartZone + appScrollSection.outerHeight();
                if (scrollMiddle >= scrollStartZone && scrollMiddle <= scrollEndZone) {
                    scrolled_id = appScrollSection.attr('id') ?? appHomeSection;
                    saveHashToSession(scrolled_id);
                    clearUrlPath();
                }
            }
            if (scrolled_id !== appCheckpointSubSection && appSubSections.has(scrolled_id)) {
                appCheckpointSubSection = scrolled_id;
                $('#navi a').removeClass('current').filter(`a[href="#${appCheckpointSubSection}"]`).addClass('current');
                saveHashToSession(appCheckpointSubSection);
            }
        });

        loadImages('.logo-school', 'schools', 'avif');
        loadImages('.blog-img:not(.main-language)', 'skills/thumbnails', 'avif');
        loadImages('.main-language', 'skills/pictures', 'avif');
        loadImages('.project.img', 'projects/thumbnails', 'avif');
        loadImages('.article-image', 'blog/thumbnails', 'avif');

        initExperienceFilters();

        initPipelineLoop();

        initFlipCards();
        initCounterFilters();
        initSkillFilter();

        initCounterTilt();

        initBook();
        initGlobe();

        initNavAlt();

        initCursorSparks();

        initDocPopovers();

        initProjectLinks();

        const skillsChartCanvas = document.getElementById('skills-chart');
        if (skillsChartCanvas) {
            let skillsChartRendered = false;
            const skillsChartObserver = new IntersectionObserver((entries) => {
                if (skillsChartRendered || !entries[0].isIntersecting) {
                    return;
                }
                const rootStyle = getComputedStyle(document.documentElement);
                const cssVar = (name) => rootStyle.getPropertyValue(name).trim();
                loadChartJs('doughnut').then(() => {
                    if (skillsChartRendered) {
                        return;
                    }
                    skillsChartRendered = true;
                    skillsChartObserver.disconnect();
                    createCircularChart({
                        canvasId: 'skills-chart',
                        data: [45, 25, 15, 10, 5],
                        backgroundColor: [cssVar('--blue'), cssVar('--orange'), cssVar('--green'), cssVar('--red'), cssVar('--purple')],
                        labels: appParseJson(skillsChartCanvas.dataset.labels, []),
                        title: skillsChartCanvas.dataset.title,
                        subtitle: skillsChartCanvas.dataset.subtitle,
                        centerText: skillsChartCanvas.dataset.center
                    });
                }).catch(() => {
                    // Chart.js couldn't be fetched (offline / transient network).
                    // Leave the observer connected so the chart is retried the
                    // next time the canvas scrolls into view.
                });
            });
            skillsChartObserver.observe(skillsChartCanvas);
        }

        const contactFormEl = document.querySelector('form[name="contactForm"]');
        if (contactFormEl) {
            const contactFormObserver = new IntersectionObserver((entries) => {
                if (!entries[0].isIntersecting) {
                    return;
                }
                contactFormObserver.disconnect();
                loadContactScripts();
                document.addEventListener('consentchange', loadContactScripts);
            });
            contactFormObserver.observe(contactFormEl);
        }

        initTennisUpload();

        // A field is checked when the visitor leaves it with something typed, and again at each key once refused, so its error goes as soon as it is fixed
        $('form[name="contactForm"]').on('focusout', '[data-validate]', function () {
            if (this.value || this.getAttribute('aria-invalid') === 'true') {
                checkContactField(this);
            }
        }).on('input', '[data-validate][aria-invalid="true"]', function () {
            checkContactField(this);
        });

        $('form[name="contactForm"]').on('submit', async (event) => {
            event.preventDefault(); // Avoid the native submission, which would leave the page for the thank-you page of Netlify
            if (!validateContactForm(event.target)) {
                return false;
            }
            const formData = new FormData(event.target);
            // The files go with the e-mail from the basket of the tennis upload, never in the copy of Netlify Forms
            formData.delete('attachment');
            try {
                await sendEmail(formData.get('name'), formData.get('subject'), formData.get('message'), contactAttachments);
                if (window.location.protocol === 'https:') {
                    // Keeps a copy in Netlify Forms, posted to the home page of the language since / redirects and would lose the POST
                    formData.set('form-name', event.target.getAttribute('name'));
                    const response = await fetch(`/${langPage}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: new URLSearchParams(formData).toString()
                    });
                    if (!response.ok) {
                        throw new Error(`Netlify Forms answered ${response.status}`);
                    }
                }
            } catch (error) {
                console.error(error);
                return false;
            }
        });

        loadBingo();
}

function initBlogPage(langPage) {
        $('.nav-link:not(.mouse-icon, #word-of-day-link)').each(function (index, navLink) {
            navLink.href = `/${langPage}#${appAllSections[index]}`;
            navLink.addEventListener('click', function () {
                saveHashToSession(appAllSections[index]);
            });
        });

        $(`.nav-link[href*="${appBlogSection}"]`).addClass('active');

        // A bare /blog (direct link, bookmark, Lighthouse) shows the presentation article, which _includes/head-links.html preloads, instead of the error; an unknown #slug still errors.
        if (!window.location.hash && !getCurrentArticle()) {
            history.replaceState(null, null, `${window.location.pathname}#presentation`);
        }

        const currentArticle = getCurrentArticle();

        if (currentArticle) {
            const $searchForm = $('.search-form');
            const $searchInput = $('input[name="search-input"]');
            const $suggestions = $('#search-suggestions');
            const $resetSpan = $('.icon-times');
            const $searchSpan = $('.icon-search');
            const $searchInfo = $('#search-info');

            // Points the visitor at the search icon: clicking it again (or pressing Enter) jumps to the next occurrence.
            function pulseSearchButton() {
                $searchSpan.addClass('search-help');
                setTimeout(() => {
                    $searchSpan.removeClass('search-help');
                }, 2500);
            }

            $resetSpan.hide();
            $suggestions.hide();

            const searchHandler = debounce(function () {
                if ($searchInput.val().length > 0) {
                    $resetSpan.show();
                } else {
                    $resetSpan.hide();
                }

                const query = $searchInput.val().toLowerCase().trim();
                $suggestions.empty();

                if (!query) {
                    $suggestions.hide();
                    return;
                }

                const matches = appKeywords.filter(item =>
                    item.toLowerCase().includes(query)
                );

                if (matches.length === 0) {
                    $suggestions.hide();
                    return;
                }

                matches.forEach(item => {
                    $('<li>')
                        .text(item)
                        .on('mousedown', function () {
                            $searchInput.val(item);
                            $suggestions.empty().hide();
                            highlightKeywords([item]);
                        })
                        .appendTo($suggestions);
                });

                $suggestions.stop(true, true).fadeIn(150);
            }, 300);

            $searchInput.on('input', searchHandler);

            $searchInput.on('blur', function () {
                $suggestions.fadeOut(150);
            });

            $searchInput.on('keydown', function (event) {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    $searchSpan.trigger('click');
                } else {
                    restoreArticleContent();
                    $searchInfo.hide().removeClass('no-result').text('');
                }
            });

            $searchForm.on('submit', function (event) {
                event.preventDefault();
                const query = $searchInput.val().trim();
                if (!query) return;
                $suggestions.empty().hide();
                highlightKeywords([query]);
                $searchInfo.show().removeClass('no-result');
                indexSearchOccurence = -1;
                const countHighLight = $('.article-container mark.highlight').length;
                if (countHighLight > 0) {
                    // Only report the count here: the next click on the search icon goes to the first occurrence (indexSearchOccurence is -1).
                    $searchInfo.text(getMessage('search-count', { count: countHighLight }));
                    pulseSearchButton();
                } else {
                    $searchInfo.text(getMessage('search-no-result')).addClass('no-result');
                }
            });

            $resetSpan.on('click', function () {
                indexSearchOccurence = -1;
                $searchInput.val('').trigger('focus');
                $suggestions.empty().hide();
                if (originalArticleContent) {
                    restoreArticleContent();
                }
                $(this).hide();
                $searchInfo.text('').removeClass('search-no-result');
            });

            // The icon is no focusable control: a press on it would move the focus out of the field, where Enter no longer goes on to the next occurrence; keep it in the field
            $searchSpan.on('mousedown', function (event) {
                event.preventDefault();
            });

            $searchSpan.on('click', function () {
                $searchInput.trigger('focus');
                // No count shown yet: nothing searched, or nothing found
                if (!$searchInfo.text() || $searchInfo.hasClass('no-result')) {
                    $searchForm.trigger('submit');
                } else {
                    scrollToNextHighlight();
                }
            });

            // One copy of the model row of the Recent Publications box per recent article, with the picture of its blog card, then the model goes; the whole box goes when the blog holds no other article
            const $recentModel = $('.recent-article').first();
            const recentArticles = getRecentArticles(Number($('.recent-articles').data('recent-months')));
            recentArticles.forEach((article, index) => {
                const $row = $recentModel.clone();
                const headingId = `recent-article-heading-${index + 1}`;
                const articleUrl = `/${langPage}/blog#${article.slug}`;
                // Real href for middle-click / new tab; a plain click only changes the hash on this same page, hence the reload.
                $row.find('.blog-img').attr({ href: articleUrl, 'aria-labelledby': headingId }).css('background-image', `url(images/blog/thumbnails/${article.image}.avif)`).on('click', function (event) {
                    event.preventDefault();
                    window.location.href = articleUrl;
                    setTimeout(() => location.reload(), 150);
                });
                $row.find('h4').attr('id', headingId).text(article.title);
                $row.find('.meta')
                    .text(convertDate(article.date, langPage))
                    .prepend($('<i>', { 'class': 'icon-calendar' }), ' ');
                $row.insertBefore($recentModel);
            });
            $recentModel.remove();
            if (!recentArticles.length) {
                $('.recent-articles').remove();
            }

            const $tagCloud = $('.tagcloud');
            $tagCloud.empty();
            const tags = currentArticle.tags;
            $.each(tags, function (index, tag) {
                const tagName = typeof tag === 'string' ? tag : Object.keys(tag)[0];
                const tagLink = typeof tag === 'string' ? '#' : tag[tagName];
                const $a = $('<a></a>')
                    .attr('href', tagLink)
                    .addClass('tag-cloud-link')
                    .text(tagName);
                $tagCloud.append($a);
            });
        } else {
            $('.sidebar').remove();
        }

        const articleShape = $('#article-shape');
        const hashLink = window.location.hash ? getSlugFromUrl() : '';
        const errorArticle = getMessage('error-generic');
        // Centered (body.article-error, css/app.css) and red (.error-message) instead of the normal top-left, sidebar-flanked article layout. The fetched article's real height is gone, so the page collapses to a couple lines - without the scroll reset the visitor stays scrolled where they were, with the (now much higher up) footer and blank space below it.
        const showArticleError = () => {
            articleShape.addClass('error-message').text(errorArticle);
            document.body.classList.add('article-error');
            window.scrollTo(0, 0);
        };
        const host = window.location.origin;
        // getHashFromSession() is shared with the nav links' section hash
        // (e.g. "blog-section"), so a stale value from browsing the main nav
        // must not be mistaken for a remembered article slug.
        const sessionHash = getHashFromSession();
        const isSessionArticle = appArticles.some(article => article.slug === sessionHash);
        const currentHash = hashLink || (isSessionArticle ? sessionHash : '');

        if (currentHash) {
            saveHashToSession(currentHash);
            clearUrlPath();

            // The blog page's <head> never loads standalone.css/js, needed by injected articles (career timeline, cards, accordion...).
            // The blog page only preloads them (_includes/head-links.html): a preload link applies nothing, so only a stylesheet link counts as already there
            if (!document.querySelector('link[rel="stylesheet"][href="css/standalone.css"]')) {
                const standaloneCss = document.createElement('link');
                standaloneCss.rel = 'stylesheet';
                standaloneCss.href = 'css/standalone.css';
                document.head.appendChild(standaloneCss);
            }

            const standaloneJsReady = document.querySelector('script[src="js/standalone.js"]')
                ? Promise.resolve()
                : new Promise((resolve, reject) => {
                    const standaloneJs = document.createElement('script');
                    standaloneJs.src = 'js/standalone.js';
                    standaloneJs.onload = resolve;
                    standaloneJs.onerror = () => reject(new Error('Failed to load js/standalone.js'));
                    document.head.appendChild(standaloneJs);
                });

            const urlArticle = `${host}/.netlify/functions/article?filename=${currentHash}_${langPage}.html`;

            // Fetched directly (no hidden trigger <iframe>): article responses
            // carry frame-ancestors 'none', so framing them only logged a CSP
            // violation and a second request for the URL fetch() already loads.
            Promise.all([fetch(urlArticle).then(response => response.text()), standaloneJsReady])
                .then(([html]) => {
                    if (html.includes("It seems you've hit a broken link or the page has moved") || html.toLowerCase().includes('"error"')) {
                        throw new Error("Resource not found"); // Catch directly to show error message when fetch redirects to 404 page
                    }

                    const parser = new DOMParser();
                    const doc = parser.parseFromString(html, 'text/html');

                    // Stable ids, not the guessed .header/.footer classes those
                    // elements never actually carry (#ftco-navbar / #ftco-footer)
                    // - the old selectors silently matched nothing, so the fetched
                    // article's own nav and footer (with its copyright) stayed in.
                    const header = doc.querySelector('#ftco-navbar');
                    if (header) header.remove();

                    const footer = doc.querySelector('#ftco-footer');
                    if (footer) footer.remove();

                    // The fetched article is a full standalone page: its own
                    // #ftco-loader ships "shown" (only ever dismissed once, by
                    // the *current* page's copy, right after initial load) and
                    // its #ftco-visitor is a duplicate counter. Left in, the
                    // injected loader sits fixed/fullscreen over the article
                    // forever, hiding the content behind a blank overlay.
                    const injectedLoader = doc.querySelector('#ftco-loader');
                    if (injectedLoader) injectedLoader.remove();

                    const injectedVisitor = doc.querySelector('#ftco-visitor');
                    if (injectedVisitor) injectedVisitor.remove();

                    // Its skip link, scroll button and consent banner too: the blog page has its own, and a second #back-to-top or #consent-banner would sit fixed over the first without any listener
                    doc.querySelectorAll('#skip-link, #back-to-top, #consent-banner').forEach(el => el.remove());

                    // Its <main> turned into a plain .article-main (css/app.css keeps its layout): inside the main of the blog page, it made a second #ftco-main and a nested main landmark
                    const injectedMain = doc.querySelector('#ftco-main');
                    if (injectedMain) {
                        const wrapper = doc.createElement('div');
                        wrapper.className = 'article-main';
                        wrapper.append(...injectedMain.childNodes);
                        injectedMain.replaceWith(wrapper);
                    }

                    // Strip elements and attributes that could execute script.
                    // Article HTML is first-party - the function validates the
                    // filename against a strict allowlist - so this is defense in depth.
                    doc.querySelectorAll('script, iframe, object, embed, link, style, meta').forEach(el => el.remove());

                    doc.querySelectorAll('*').forEach(el => {
                        [...el.attributes].forEach(attr => {
                            const name = attr.name.toLowerCase();
                            const value = attr.value.replace(/\s+/g, '').toLowerCase();
                            const isUrlAttr = ['src', 'xlink:href', 'action', 'formaction'].includes(name);
                            const isDangerousUrl = /^(javascript|data|vbscript):/.test(value);
                            if (name.startsWith('on') || name === 'srcdoc' || (isUrlAttr && isDangerousUrl)) {
                                el.removeAttribute(attr.name);
                            }
                        });
                    });

                    // Sanitize anchor hrefs to prevent open redirects
                    const links = doc.querySelectorAll('a[href]');
                    links.forEach(link => {
                        const href = link.getAttribute('href');
                        if (!href.startsWith('https')) {
                            link.setAttribute('href', appRoutes.error404);
                        }
                    });

                    // Insert the already-parsed and sanitized nodes directly, keeping
                    // whatever markup #article-shape already held after them. Avoids
                    // re-serializing to an HTML string and re-parsing it at a .html() sink.
                    const sanitizedNodes = Array.from(doc.body.childNodes);
                    const existingShapeContent = articleShape.contents().detach();
                    articleShape.empty();
                    sanitizedNodes.forEach(node => articleShape[0].appendChild(node));
                    articleShape.append(existingShapeContent);

                    initArticle(false);
                    $('a[article-link]').each(function () {
                        const articleId = $(this).attr('article-link');
                        $(this).attr('href', `/${langPage}/blog#${articleId}`);
                    });
                    originalArticleContent = $('.article-container').html();
                })
                .catch(error => {
                    console.error(error);
                    showArticleError();
                })
                .finally(() => {
                    $('.about-author').removeClass('d-none').addClass('d-flex');
                });
        } else {
            showArticleError();
        }

        if (currentHash === "presentation") {
            const $sidebarBox = $('<div>', {
                class: 'sidebar-box'
            });
            const $imgDiploma = $('<img>', {
                src: 'images/profile/diploma.avif',
                // The alt text is translated in _data/blog.json and passed on by the sidebar.
                alt: $('.sidebar').data('diplomaAlt'),
                class: 'img-fluid',
                css: {
                    display: 'none'
                }
            // Its displayed size, which reserves the space before it loads (the file is twice as large for high-density screens); set with attr because width and height in the props object would become inline styles.
            }).attr({ width: 267, height: 400 });
            $sidebarBox.append($imgDiploma);
            $('.sidebar').append($sidebarBox);
            $imgDiploma.fadeIn(600);
        }
}

/* Book of my path */

// The pixels a finger or a pen must slide across the book for a swipe that turns a page
const BOOK_SWIPE = 40;

// The pixels a two-finger slide across a touchpad must scroll sideways over the book to turn a page
const BOOK_WHEEL = 30;

// The milliseconds without a sideways scroll that end a touchpad slide, so one slide and its momentum turn one page only
const BOOK_WHEEL_PAUSE = 250;

// The pixels of one line of a wheel event counted in lines (deltaMode 1, Firefox with Shift and a mouse wheel)
const WHEEL_LINE = 16;

// The book of the About section (_includes/index-about.html): its leaves turn on the spine, the visible faces being the front of the leaf after the turned ones (right page) and the back of the last turned one (left page); closed shows the cover, end the back cover
function initBook() {
    const book = document.getElementById('book');
    if (!book) {
        return;
    }
    const leaves = [...book.querySelectorAll('.book-leaf')];
    const wrap = book.closest('.book-wrap');
    const first = wrap.querySelector('.book-first');
    const prev = wrap.querySelector('.book-prev');
    const next = wrap.querySelector('.book-next');
    const status = wrap.querySelector('.book-status');
    let turned = 0;

    function show(count) {
        turned = Math.max(0, Math.min(leaves.length, count));
        leaves.forEach((leaf, index) => {
            const isTurned = index < turned;
            leaf.classList.toggle('turned', isTurned);
            // The turned leaves pile up on the left in turning order, the others on the right in reading order
            leaf.style.zIndex = isTurned ? index + 1 : leaves.length - index;
            setFaceVisible(leaf.querySelector('.book-front'), index === turned);
            setFaceVisible(leaf.querySelector('.book-back'), index === turned - 1);
        });
        book.dataset.state = bookState(turned, leaves.length);
        first.disabled = prev.disabled = turned === 0;
        next.disabled = turned === leaves.length;
        status.textContent = bookStatus(status.dataset, turned, leaves.length);
    }

    // Back to the cover from any page, the focus kept on the controls since this button gets disabled
    first.addEventListener('click', () => {
        show(0);
        next.focus();
    });
    prev.addEventListener('click', () => show(turned - 1));
    next.addEventListener('click', () => show(turned + 1));
    book.querySelector('.book-open').addEventListener('click', () => {
        show(1);
        next.focus();
    });
    // A swipe of a finger or a pen across the book turns the pages, to the left forward and to the right back, as in a paper book; the CSS (touch-action: pan-y) leaves the up and down scroll of the page to the browser
    let swipeStart = null;
    let swiped = false;
    book.addEventListener('pointerdown', event => {
        swiped = false;
        swipeStart = event.pointerType === 'mouse' ? null : [event.clientX, event.clientY];
    });
    book.addEventListener('pointerup', event => {
        if (!swipeStart) {
            return;
        }
        const dx = event.clientX - swipeStart[0];
        const dy = event.clientY - swipeStart[1];
        swipeStart = null;
        // Too short, or more up and down than across: a tap or a scroll, not a swipe
        if (Math.abs(dx) < BOOK_SWIPE || Math.abs(dx) < Math.abs(dy)) {
            return;
        }
        swiped = true;
        show(turned + (dx < 0 ? 1 : -1));
    });
    book.addEventListener('pointercancel', () => {
        swipeStart = null;
    });
    // A sideways slide of two fingers on a touchpad over the book turns one page, to the left forward and to the right back, as a finger does; an up and down one still scrolls the page
    let wheelSum = 0;
    let wheelTurned = false;
    let wheelEnd = null;
    book.addEventListener('wheel', event => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) {
            return;
        }
        // Not the browser's back or forward swipe nor a sideways scroll of the page
        event.preventDefault();
        clearTimeout(wheelEnd);
        wheelEnd = setTimeout(() => {
            wheelSum = 0;
            wheelTurned = false;
        }, BOOK_WHEEL_PAUSE);
        if (wheelTurned) {
            return;
        }
        wheelSum += event.deltaX * (event.deltaMode === 1 ? WHEEL_LINE : 1);
        if (Math.abs(wheelSum) >= BOOK_WHEEL) {
            wheelTurned = true;
            show(turned + (wheelSum > 0 ? 1 : -1));
        }
    }, { passive: false });
    // A click on a page turns it: the right one forward, the left one back; not the click that may follow a swipe, which has already turned it
    book.addEventListener('click', event => {
        if (swiped || event.target.closest('button, a')) {
            swiped = false;
            return;
        }
        const face = event.target.closest('.book-face');
        if (face?.classList.contains('book-front')) {
            show(turned + 1);
        } else if (face) {
            show(turned - 1);
        }
    });
    // The arrow keys turn the pages while the focus is in the book or on its buttons, Home goes back to the cover
    wrap.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight') {
            show(turned + 1);
        } else if (event.key === 'ArrowLeft') {
            show(turned - 1);
        } else if (event.key === 'Home') {
            show(0);
        }
    });
    show(0);
}

// A face out of sight is hidden from screen readers and from the keyboard
function setFaceVisible(face, visible) {
    face.inert = !visible;
    face.setAttribute('aria-hidden', String(!visible));
}

// closed on the cover, end on the back cover, open in between: the CSS centres the book on the one visible page of the first two
function bookState(turned, leafCount) {
    if (turned === 0) {
        return 'closed';
    }
    return turned === leafCount ? 'end' : 'open';
}

// The text under the book, read by screen readers on each turn: the cover, the back cover or the two pages shown
function bookStatus({ cover, back, pages, total }, turned, leafCount) {
    if (turned === 0) {
        return cover;
    }
    if (turned === leafCount) {
        return back;
    }
    return pages.replace('{from}', 2 * turned - 1).replace('{to}', 2 * turned).replace('{total}', total);
}

/* Globe of the visited countries */

// d3-geo needs d3-array before it, topojson-client turns the world map (Natural Earth 1:110m of world-atlas) into shapes: all four load once the globe comes near the screen
const GLOBE_SCRIPTS = ['js/d3-array.min.js', 'js/d3-geo.min.js', 'js/topojson-client.min.js'];
const GLOBE_MAP = 'js/countries-110m.json';
// Degrees turned per frame while nobody drags it, and per pixel dragged
const GLOBE_SPIN = 0.12;
const GLOBE_DRAG = 0.4;
let globe = null;

function initGlobe() {
    const canvas = document.getElementById('globe');
    if (!canvas) {
        return;
    }
    const observer = new IntersectionObserver(entries => {
        const visible = entries.some(entry => entry.isIntersecting);
        if (globe) {
            globe.visible = visible;
            if (visible) {
                spinGlobe();
            }
        } else if (visible) {
            // Fire and forget: startGlobe catches its own errors (it hides the globe and warns), so its promise never rejects
            void startGlobe(canvas);
        }
    }, { rootMargin: '200px' });
    observer.observe(canvas);
}

async function startGlobe(canvas) {
    if (canvas.dataset.loading) {
        return;
    }
    canvas.dataset.loading = 'true';
    try {
        const [world] = await Promise.all([
            fetch(GLOBE_MAP).then(response => {
                if (!response.ok) {
                    throw new Error(`${GLOBE_MAP}: HTTP ${response.status}`);
                }
                return response.json();
            }),
            GLOBE_SCRIPTS.reduce((chain, src) => chain.then(() => loadScriptOnce(src)), Promise.resolve())
        ]);
        globe = createGlobe(canvas, world);
        bindGlobeDrag(canvas);
        drawGlobe();
        spinGlobe();
    } catch (error) {
        // Offline or a blocked script: the hint goes too, the countries stay listed on the back of their card
        console.warn('Globe not drawn:', error);
        canvas.closest('.col-12').hidden = true;
    } finally {
        delete canvas.dataset.loading;
    }
}

// The visited part of a country: the polygons of its shape that hold none of the points of its notVisited list (French Guiana and Corsica for France), the whole shape without that list
function visitedShape(feature, visit) {
    const skipped = Array.isArray(visit?.notVisited) ? visit.notVisited : [];
    // Nothing left out, or a shape of a single polygon that cannot be split
    if (skipped.length === 0 || feature.geometry?.type !== 'MultiPolygon') {
        return feature;
    }
    const coordinates = feature.geometry.coordinates.filter(polygon => !skipped.some(point => d3.geoContains({ type: 'Polygon', coordinates: polygon }, point)));
    return { ...feature, geometry: { ...feature.geometry, coordinates } };
}

// The region the fill of a visited country is cut to, from the ring of its within list (England, which the 1:110m map does not split off the United Kingdom), wound the way d3-geo reads a small polygon; undefined without a ring of three points or more
function visitRegion(visit) {
    if (!Array.isArray(visit?.within) || visit.within.length < 3) {
        return undefined;
    }
    const ring = [...visit.within, visit.within[0]];
    const region = { type: 'Polygon', coordinates: [ring] };
    // A ring wound the other way: d3-geo reads it as the rest of the sphere, so it is turned round
    if (d3.geoArea(region) > 2 * Math.PI) {
        return { type: 'Polygon', coordinates: [ring.toReversed()] };
    }
    return region;
}

// A visited country as the globe fills it: its visited polygons, with the region its fill is cut to when it has one
function visitedFeature(feature, visit) {
    const shape = visitedShape(feature, visit);
    const region = visitRegion(visit);
    return region ? { ...shape, within: region } : shape;
}

// The dots of a visited country, each with the name its tooltip shows in the language of the page: the country at its coords, then each of its places with coords, the visited places the 1:110m map lacks or that lie apart (the Canary Islands for Spain); none without coords
function visitDots(visit) {
    // No coords: no dot for the country nor its places
    if (!Array.isArray(visit.coords)) {
        return [];
    }
    const lang = document.documentElement.lang;
    const country = visit.name?.[lang] ?? '';
    const places = Array.isArray(visit.places) ? visit.places.filter(place => Array.isArray(place?.coords)) : [];
    return [
        { coords: visit.coords, name: country },
        // A place followed by its country in brackets, "Canary Islands (Spain)", or alone when one of the two has no name in the language
        ...places.map(place => {
            const name = place.name?.[lang] ?? '';
            return { coords: place.coords, name: name && country ? `${name} (${country})` : name };
        })
    ];
}

// The dot of the globe under a pointer, the nearest one facing the viewer within 10 pixels of the screen; null away from every dot
function globeDotAt(event) {
    const rect = globe.canvas.getBoundingClientRect();
    const scale = globe.size / rect.width;
    const x = (event.clientX - rect.left) * scale;
    const y = (event.clientY - rect.top) * scale;
    const [lambda, phi] = globe.projection.rotate();
    let nearest = null;
    let best = 10 * scale;
    for (const point of globe.points) {
        // A dot behind the globe cannot be pointed at
        if (d3.geoDistance(point.coords, [-lambda, -phi]) >= Math.PI / 2) {
            continue;
        }
        const [dotX, dotY] = globe.projection(point.coords);
        const distance = Math.hypot(dotX - x, dotY - y);
        if (distance <= best) {
            best = distance;
            nearest = { ...point, x: dotX / scale, y: dotY / scale };
        }
    }
    return nearest;
}

// Shows the name of the dot under the pointer above it, the globe holding still meanwhile, or hides it away from every dot (or for a dot without a name), the globe turning again
function pointGlobe(event) {
    const tooltip = globe.tooltip;
    const dot = globeDotAt(event);
    if (dot?.name) {
        tooltip.textContent = dot.name;
        tooltip.style.left = `${globe.canvas.offsetLeft + dot.x}px`;
        tooltip.style.top = `${globe.canvas.offsetTop + dot.y}px`;
        tooltip.hidden = false;
        globe.pointed = true;
        return;
    }
    hideGlobeTooltip();
}

function hideGlobeTooltip() {
    globe.tooltip.hidden = true;
    if (globe.pointed) {
        globe.pointed = false;
        spinGlobe();
    }
}

// The projection, centred on Europe, the shapes of the countries and the visited ones, drawn on a canvas sized for the screen density
function createGlobe(canvas, world) {
    const size = canvas.width;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.height = size * ratio;
    const context = canvas.getContext('2d');
    context.scale(ratio, ratio);
    // No data-countries, or one that is not JSON: no visited country, the globe shows the land alone
    const visits = appParseJson(canvas.dataset.countries, []);
    const byIso = new Map(visits.map(country => [country.iso, country]));
    const countries = topojson.feature(world, world.objects.countries).features;
    const projection = d3.geoOrthographic().scale(size / 2 - 2).translate([size / 2, size / 2]).rotate([-10, -40]).clipAngle(90);
    return {
        canvas,
        context,
        size,
        projection,
        path: d3.geoPath(projection, context),
        land: { type: 'FeatureCollection', features: countries },
        visited: { type: 'FeatureCollection', features: countries.filter(country => byIso.has(country.id)).map(country => visitedFeature(country, byIso.get(country.id))) },
        borders: topojson.mesh(world, world.objects.countries, (a, b) => a !== b),
        graticule: d3.geoGraticule10(),
        // A country without its coords gets no dot
        points: visits.flatMap(visitDots),
        tooltip: canvas.parentElement.querySelector('.globe-tooltip'),
        pointed: false,
        colors: globeColors(),
        dragging: false,
        visible: true,
        frame: 0,
        // No turning by itself for a visitor who asks for less motion: the globe still turns when dragged
        still: window.matchMedia('(prefers-reduced-motion: reduce)').matches
    };
}

// The colours of the theme, as hex since a canvas can't read oklch() from a variable: a pale sea, grey land, the visited countries and their dots in the site colours, the lines in the page background
function globeColors() {
    return {
        sea: `#${cssVarToHex('--globe-sea')}`,
        land: `#${cssVarToHex('--gray-light')}`,
        visited: `#${cssVarToHex('--primary')}`,
        dot: `#${cssVarToHex('--accent-color')}`,
        line: `#${cssVarToHex('--background-color')}`
    };
}

function drawGlobe() {
    const { context, path, projection, size, colors } = globe;
    context.clearRect(0, 0, size, size);
    const fill = (shape, color) => {
        context.beginPath();
        path(shape);
        context.fillStyle = color;
        context.fill();
    };
    const stroke = (shape, color, width) => {
        context.beginPath();
        path(shape);
        context.strokeStyle = color;
        context.lineWidth = width;
        context.stroke();
    };
    fill({ type: 'Sphere' }, colors.sea);
    stroke(globe.graticule, colors.line, 0.4);
    fill(globe.land, colors.land);
    fill({ type: 'FeatureCollection', features: globe.visited.features.filter(feature => !feature.within) }, colors.visited);
    // A country with a region, filled inside it only
    globe.visited.features.filter(feature => feature.within).forEach(feature => {
        context.save();
        context.beginPath();
        path(feature.within);
        context.clip();
        fill(feature, colors.visited);
        context.restore();
    });
    stroke(globe.borders, colors.line, 0.5);
    // A dot on each visited country facing the viewer, so the smallest ones (Vatican City) show too
    const [lambda, phi] = projection.rotate();
    const centre = [-lambda, -phi];
    context.fillStyle = colors.dot;
    globe.points.filter(point => d3.geoDistance(point.coords, centre) < Math.PI / 2).forEach(point => {
        const [x, y] = projection(point.coords);
        context.beginPath();
        context.arc(x, y, 3, 0, 2 * Math.PI);
        context.fill();
    });
    stroke({ type: 'Sphere' }, colors.visited, 1);
}

// Turns the globe a little each frame while it is on screen, not dragged and motion is welcome
function spinGlobe() {
    if (!globe || globe.still || globe.frame) {
        return;
    }
    const step = () => {
        if (!globe.visible || globe.dragging || globe.pointed) {
            globe.frame = 0;
            return;
        }
        const [lambda, phi] = globe.projection.rotate();
        globe.projection.rotate([lambda + GLOBE_SPIN, phi]);
        drawGlobe();
        globe.frame = requestAnimationFrame(step);
    };
    globe.frame = requestAnimationFrame(step);
}

// Dragging with a mouse, a pen or a finger turns the globe, up and down within the poles; a pointer resting on a dot, or a tap on it, shows its name
function bindGlobeDrag(canvas) {
    let last = null;
    let start = null;
    canvas.addEventListener('pointerdown', event => {
        last = [event.clientX, event.clientY];
        start = last;
        globe.dragging = true;
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(event.pointerId);
        hideGlobeTooltip();
    });
    canvas.addEventListener('pointermove', event => {
        // Not dragging: the pointer only hovers, and names the dot under it
        if (!last) {
            pointGlobe(event);
            return;
        }
        const [lambda, phi] = globe.projection.rotate();
        const dx = event.clientX - last[0];
        const dy = event.clientY - last[1];
        last = [event.clientX, event.clientY];
        globe.projection.rotate([lambda + dx * GLOBE_DRAG, Math.max(-90, Math.min(90, phi - dy * GLOBE_DRAG))]);
        drawGlobe();
    });
    const release = event => {
        if (!last) {
            return;
        }
        last = null;
        globe.dragging = false;
        canvas.classList.remove('dragging');
        // A tap, a press that hardly moved: the name of the dot under it, as a hover gives with a mouse
        if (event.type === 'pointerup' && Math.hypot(event.clientX - start[0], event.clientY - start[1]) < 5) {
            pointGlobe(event);
        }
        spinGlobe();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', event => {
        // A mouse leaving the globe takes the name away; a finger lifted also fires pointerleave, so the name of a tapped dot stays until the next touch
        if (!last && event.pointerType === 'mouse') {
            hideGlobeTooltip();
        }
    });
}

function initPage() {
    const idPage = getCurrentRoute();
    const langPage = getCurrentLanguage();

    loadImages('.icon.svg', 'icons', 'svg');

    initTranslator();

    initMode();

    $('#cv-download').on('click', function () {
        const $btn = $(this).addClass('loading');
        setTimeout(() => $btn.removeClass('loading'), 2000);
    });

    // A native button: Enter and Space click it too
    $('.open-mfp').on('click', function () {
        const target = $(this).data('target');
        toggleVisibility(target);
        $(this).attr('aria-expanded', !$(target).is('[hidden]'));
    });

    $('.mfp-close').on('click', function () {
        const modalId = $(this).closest('.mfp')[0].id;
        toggleVisibility(`#${modalId}`);
        $(`[aria-controls="${modalId}"]`).attr('aria-expanded', false);
    });

    $('.owl-menu').on('click', function () {
        const target = $(this).data('target');
        $('.owl-carousel').not(target).each(function () {
            if (!$(this).hasClass('d-none')) {
                $(this).addClass('d-none');
            }
            $(this).removeClass('active');
        });
        if ($(target).hasClass('owl-loaded')) {
            $(`.owl-menu[data-target="${target}"]`).addClass('active').siblings('.owl-menu').removeClass('active');
        } else {
            initCarousel(target);
        }
        // The filter of a carousel only shows with it
        $('.skill-filter').each((index, filter) => $(filter).toggleClass('d-none', filter.dataset.target !== target));
        // To avoid glitch switching to other carousel
        $(target).removeClass('d-none').trigger('refresh.owl.carousel');
        labelCarouselControls(target);
        // Asked for by the visitor: every picture of the carousel loads now, not only those shown, so the next slides are ready when autoplay brings them
        $(target).find('img').attr('loading', 'eager');
        showCarouselLoading(target, 400);
    });

    if (idPage === 'index') {
        initIndexPage(langPage);
    } else if (idPage === 'blog') {
        initBlogPage(langPage);
    }

    $('a[href="#"]').on('click', function (event) {
        event.preventDefault();
    });

    $(document).on('keydown', function (event) {
        // Disable Ctrl + F
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
            event.preventDefault();
            $('input[name="search-input"]').trigger('focus').addClass('highlight-flash');
            setTimeout(function () {
                $('input[name="search-input"]').removeClass('highlight-flash');
            }, 1000);
        }
    });
}

/* Contact Form */

function gapiLoaded() {
    gapi.load('client', async () => {
        await gapi.client.init({
            discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest'],
        });
    });
}

function gisLoaded() {
    fetch('/.netlify/functions/env')
        .then(response => response.json())
        .then(variables => {
            // ENV_CLIENT_ID not set in Netlify, or a 429 of the rate limit: no token client, so a later form submit fails through handleSendFailure
            if (!variables?.ENV_CLIENT_ID) {
                console.warn('ENV_CLIENT_ID missing from the env function');
                return;
            }
            appGoogleToken =google.accounts.oauth2.initTokenClient({
                client_id: variables.ENV_CLIENT_ID,
                scope: 'https://www.googleapis.com/auth/gmail.send',
                // Only gmail.send: with the default true, Google adds the scopes the account granted before to the project (the Analytics client of the same project), unverified ones, and shows the unverified app screen
                include_granted_scopes: false,
                callback: (resp) => {
                    if (resp.error !== undefined) {
                        throw resp;
                    }
                }
            });
        })
        // appGoogleToken stays undefined, so a later form submit fails through handleSendFailure.
        .catch(error => console.error(error));
}

async function sendEmail(senderName, subject, message, attachments = []) {
    // Strip CR/LF from header fields to prevent email header injection
    const safeSubject = String(subject).replace(/[\r\n]+/g, ' ');
    const safeSenderName = String(senderName).replace(/[\r\n]+/g, ' ');
    const appName = document.querySelector('meta[property="og:site_name"]').content;
    const recipient = decodeEmail(document.querySelector('meta[name="email"]').content);
    const headers = ['From: me', `To: ${recipient}`, `Subject: ${safeSubject}`];
    const text = [
        `${message}`,
        '----------------------------------------',
        `Message sent by ${safeSenderName} (${appName})`,
    ].join('\n');
    const emailString = [...headers, '', text].join('\n');
    const successMessage = getMessage('success-generic');
    const errorMessage = getMessage('error-generic');
    const callbackForm = $('#callback-form');
    callbackForm.text('');

    function handleSendFailure(error) {
        if (error) {
            console.error(error);
        }
        // The visitor's mail app, with the message filled in, for a send Google refused (in-app browsers of LinkedIn or Instagram, no Google account)
        const mailtoLink = $('<a>', {
            href: `mailto:${recipient}?subject=${encodeURIComponent(safeSubject)}&body=${encodeURIComponent(message)}`,
            text: getMessage('contact-mailto')
        });
        callbackForm.text(`${errorMessage} `).append(mailtoLink);
        appGmailToken = null;
    }

    // With files of the contact form, a multipart message holding them; a file that cannot be read fails like a refused send
    let rawEmail = emailString;
    if (attachments.length > 0) {
        try {
            rawEmail = await mimeWithAttachments(headers, text, attachments);
        } catch (error) {
            handleSendFailure(error);
            return;
        }
    }

    // Base64 encode the email in URL-safe format
    const base64EncodedEmail = removeTrailingEquals(btoa(rawEmail).replaceAll('+', '-').replaceAll('/', '_'));

    async function sendHelper(apiToken) {
        const response = await fetch('https://www.googleapis.com/gmail/v1/users/me/messages/send', {
            method: 'POST',
            headers: {
                'Authorization': `${apiToken.token_type} ${apiToken.access_token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                raw: base64EncodedEmail
            })
        });

        if (response.ok) {
            callbackForm.text(successMessage);
            if (window.location.protocol === 'https:') {
                // The live site forgets the session once the message is sent: the next message asks for consent again
                sessionStorage.clear();
            } else {
                // The local site keeps the token for the next messages
                appGmailToken = apiToken;
            }
        } else {
            handleSendFailure();
        }
    }

    async function checkTokenConsent() {
        return new Promise((resolve, reject) => {
            const interval = 3000;
            // Two minutes, long enough to sign in to Google on a phone (password, two-step verification)
            const timeout = 120;
            const maxRetries = timeout / (interval / 1000);
            let attempts = 0;

            const checkInterval = setInterval(async () => {
                const tokenConsent = gapi.client.getToken();
                if (tokenConsent) {
                    clearInterval(checkInterval);
                    // A send that throws (Gmail unreachable) rejects, so handleSendFailure shows the error instead of the promise never settling
                    try {
                        await sendHelper(tokenConsent);
                        resolve(tokenConsent);
                    } catch (error) {
                        reject(error);
                    }
                } else if (++attempts >= maxRetries) {
                    clearInterval(checkInterval);
                    reject(new Error(`Consent not given within ${timeout} seconds`));
                }
            }, interval);
        });
    }

    // A token kept from an earlier message, otherwise a consent to request
    if (appGmailToken) {
        try {
            await sendHelper(appGmailToken);
        } catch (error) {
            handleSendFailure(error);
        }
    } else {
        callbackForm.text('');
        // Request access token and wait for user consent with Google Identity Services
        try {
            appGoogleToken.requestAccessToken({
                prompt: 'consent'
            });
            await checkTokenConsent();
        } catch (error) {
            handleSendFailure(error);
        }
    }
}

// The bytes of a Blob (a file, or a text in UTF-8) in base64, cut into lines of 76 characters as MIME asks
async function base64Lines(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    // By chunks, since String.fromCodePoint takes its bytes (each 0 to 255, the same character as with fromCharCode) as arguments and a big file would overflow the stack
    for (let start = 0; start < bytes.length; start += 0x8000) {
        binary += String.fromCodePoint(...bytes.subarray(start, start + 0x8000));
    }
    return btoa(binary).match(/.{1,76}/g)?.join('\r\n') ?? '';
}

// One file of the contact form as a part of the MIME message: its type, its name encoded as RFC 2231 asks so any character survives, and its bytes in base64
async function attachmentPart(file) {
    const fileName = encodeURIComponent(file.name).replace(/['()*]/g, char => `%${char.codePointAt(0).toString(16).toUpperCase()}`);
    // The type the browser gives, when it is a plain type/subtype that cannot break the header
    const fileType = /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type : 'application/octet-stream';
    return [
        `Content-Type: ${fileType}; name*=UTF-8''${fileName}`,
        `Content-Disposition: attachment; filename*=UTF-8''${fileName}`,
        'Content-Transfer-Encoding: base64',
        '',
        await base64Lines(file)
    ].join('\r\n');
}

// The e-mail with the files of the contact form, as a multipart/mixed MIME message: the text in UTF-8, then each file, all in base64
async function mimeWithAttachments(headers, text, files) {
    const boundary = `portfolio-${Date.now().toString(36)}`;
    const textPart = ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', await base64Lines(new Blob([text]))].join('\r\n');
    // The files read together, their parts kept in the order of the files
    const parts = [textPart, ...await Promise.all(files.map(attachmentPart))];
    return [
        ...headers,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        ...parts.map(part => `--${boundary}\r\n${part}`),
        `--${boundary}--`
    ].join('\r\n');
}

function enableSubmitForm() {
    const submitButton = $('form[name="contactForm"] [type="submit"]');
    const recaptchaResponse = grecaptcha.getResponse();
    submitButton.prop('disabled', !(recaptchaResponse.length));
}

function initCaptcha() {
    fetch('/.netlify/functions/env')
        .then(response => response.json())
        .then(variables => {
            // SITE_RECAPTCHA_KEY not set in Netlify, or a 429 of the rate limit: no captcha, so the submit button stays disabled
            if (!variables?.SITE_RECAPTCHA_KEY) {
                console.warn('SITE_RECAPTCHA_KEY missing from the env function');
                return;
            }
            grecaptcha.render('captcha-check', {
                'sitekey': variables.SITE_RECAPTCHA_KEY,
                'callback': enableSubmitForm
            });
        })
        .catch(error => {
            console.error(error);
            return false;
        });
}

/* Dark Mode */

// common.js owns the toggle (class + icon + storage) and fires darkmodechange;
// the skills chart just needs its title and center label recoloured to the
// new --text-color and its subtitle to the new --secondary (doughnutLabel bakes its
// color into the options, unlike our previous custom plugin which read
// --text-color fresh on every draw).
document.addEventListener('darkmodechange', function () {
    // The globe takes the sea, land and line colours of the new theme
    if (globe) {
        globe.colors = globeColors();
        drawGlobe();
    }
    if (chart) {
        const rootStyle = getComputedStyle(document.documentElement);
        const textColor = rootStyle.getPropertyValue('--text-color').trim();
        chart.options.plugins.title.color = textColor;
        chart.options.plugins.subtitle.color = `#${cssVarToHex('--secondary')}`;
        if (chart.options.plugins.doughnutLabel) {
            chart.options.plugins.doughnutLabel.labels[0].color = textColor;
        }
        chart.update();
    }
});