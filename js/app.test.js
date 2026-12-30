/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/app.js, the script of the home and blog pages, on the jsdom page of tests/jest/fixture.cjs (the docblock above, a block by Jest's syntax, picks that environment and the https origin of the live site, each test setting its own path; js/app.http.test.js covers the http one).
const { articlesIn, observers, observerOf, installChart, loadApp, cleanUp, flush, scriptFor, routeFetch, withGoogleConsent } = require('../tests/jest/fixture.cjs');

// The real articles of the English pages, and the one the sidebar offers next to the article of a slug: the first other one
const articles = articlesIn('en');
// The recent articles the blog lists today: those of the last 6 months (config.recentMonths), or else the newest one, the open one left out
const recentTo = slug => {
    const since = new Date();
    since.setMonth(since.getMonth() - 6);
    const recent = articles.filter(article => new Date(article.date) >= since);
    return (recent.length ? recent : articles.slice(0, 1)).filter(article => article.slug !== slug);
};

afterEach(cleanUp);

// A click event as a mouse makes it (detail 1) or a keyboard (detail 0)
const clickEvent = detail => new MouseEvent('click', { bubbles: true, detail });

describe('small helpers', () => {
    test('debounce runs the last call only, once the delay has passed', () => {
        jest.useFakeTimers();
        const app = loadApp();
        const spy = jest.fn();
        const debounced = app.debounce(spy, 300);
        debounced(1);
        debounced(2);
        jest.advanceTimersByTime(299);
        expect(spy).not.toHaveBeenCalled();
        jest.advanceTimersByTime(1);
        expect(spy).toHaveBeenCalledWith(2);
        expect(spy).toHaveBeenCalledTimes(1);
    });

    test('removeTrailingEquals drops the base64 padding only', () => {
        const app = loadApp();
        expect(app.removeTrailingEquals('YWI=')).toBe('YWI');
        expect(app.removeTrailingEquals('a==')).toBe('a');
        expect(app.removeTrailingEquals('===')).toBe('');
        expect(app.removeTrailingEquals('a=b')).toBe('a=b');
    });

    test('escapeRegExp escapes every character a RegExp reads', () => {
        const app = loadApp();
        expect(new RegExp(app.escapeRegExp('C++ (.NET)')).test('C++ (.NET)')).toBe(true);
        expect(app.escapeRegExp('a.b*c?')).toBe(String.raw`a\.b\*c\?`);
    });

    test('getMessage reads the i18n messages in the page language', () => {
        expect(loadApp({ lang: 'en' }).getMessage('carousel-prev')).toBe('Previous');
        expect(loadApp({ lang: 'fr' }).getMessage('carousel-prev')).toBe('Précédent');
    });

    test('getMessage fills the variables of a message, as they are written', () => {
        const app = loadApp({ lang: 'en' });
        expect(app.getMessage('form-file-content', { name: 'a.pdf', type: '.pdf' })).toBe('Out! a.pdf is not really a .pdf file.');
        // A file name is a text: neither escaped nor read as a pattern, a variable or another message
        for (const name of ['<b>&.pdf', '$&.pdf', '{type}.pdf', '$t(form-required).pdf']) {
            expect(app.getMessage('contact-file-in', { name })).toBe(`In! ${name} is attached.`);
        }
    });

    test('getMessage writes the s of a plural when the page language asks for it', () => {
        const forms = lang => {
            const app = loadApp({ lang });
            return [0, 1, 2].map(count => app.getMessage('form-file-too-many', { max: count }));
        };
        expect(forms('en')).toEqual(['Out! 0 files at most.', 'Out! 1 file at most.', 'Out! 2 files at most.']);
        // Zero is singular in French
        expect(forms('fr')).toEqual(['Faute ! 0 fichier au maximum.', 'Faute ! 1 fichier au maximum.', 'Faute ! 2 fichiers au maximum.']);
    });

    test('toggleVisibility shows a hidden or d-none element with its class, and hides a shown one', () => {
        const app = loadApp({ body: '<div id="a" hidden></div><div id="b" class="d-none"></div><div id="c" class="d-flex"></div>' });
        app.toggleVisibility('#a');
        expect($('#a').prop('hidden')).toBe(false);
        expect($('#a').hasClass('d-flex')).toBe(true);
        app.toggleVisibility('#b', 'd-block');
        expect($('#b').hasClass('d-none')).toBe(false);
        expect($('#b').hasClass('d-block')).toBe(true);
        app.toggleVisibility('#c');
        expect($('#c').prop('hidden')).toBe(true);
        expect($('#c').hasClass('d-flex')).toBe(false);
    });

    test('saveHashToSession stores a new hash and refreshes the switcher, and skips the same one', () => {
        const app = loadApp();
        app.saveHashToSession('about-section');
        expect(sessionStorage.getItem('currentHash')).toBe('about-section');
        expect(window.initTranslator).toHaveBeenCalledTimes(1);
        app.saveHashToSession('about-section');
        expect(window.initTranslator).toHaveBeenCalledTimes(1);
    });

    test('clearUrlPath drops the hash and the query, and the slug comes from the hash', () => {
        const app = loadApp({ url: '/en/blog?x=1#mcs' });
        expect(app.getSlugFromUrl()).toBe('mcs');
        app.clearUrlPath();
        expect(window.location.pathname + window.location.search + window.location.hash).toBe('/en/blog');
    });

    test('the current article comes from the hash, or else from the session, and is never one of the recent ones', () => {
        let app = loadApp({ url: '/en/blog#mcs' });
        expect(app.getCurrentArticle().slug).toBe('mcs');
        expect(app.getRecentArticles(6).map(article => article.slug)).not.toContain('mcs');
        app = loadApp({ url: '/en/blog' });
        sessionStorage.setItem('currentHash', 'presentation');
        expect(app.getCurrentArticle().slug).toBe('presentation');
        expect(app.getRecentArticles(6).map(article => article.slug)).not.toContain('presentation');
    });

    test('the recent articles are those of the last months, the newest first, or else the newest one alone, never the open one', () => {
        const dated = [['new', '2026-11-01'], ['open', '2026-10-01'], ['spring', '2026-05-24'], ['winter', '2026-01-10'], ['old', '2025-03-01']].map(([slug, date]) => ({ slug, title: slug, date, tags: [] }));
        const app = loadApp({ url: '/en/blog#open', articles: dated });
        const slugs = (months, today) => app.getRecentArticles(months, new Date(today)).map(article => article.slug);
        // Six months back from 24 November 2026 is 24 May 2026, that day included
        expect(slugs(6, '2026-11-24')).toEqual(['new', 'spring']);
        expect(slugs(12, '2026-11-24')).toEqual(['new', 'spring', 'winter']);
        // None that recent: the newest article
        expect(slugs(6, '2027-12-01')).toEqual(['new']);
        expect(slugs(1, '2026-11-24')).toEqual(['new']);
        history.replaceState(null, '', '/en/blog#new');
        expect(slugs(6, '2026-11-24')).toEqual(['open', 'spring']);
        // The open article is the only recent one, or the newest when none is recent: no other article to list, not an older one instead
        expect(slugs(1, '2026-11-24')).toEqual([]);
        expect(slugs(1, '2026-12-15')).toEqual([]);
    });

    test('cssVarToHex resolves a CSS variable through a canvas pixel', () => {
        const app = loadApp();
        expect(app.cssVarToHex('--primary')).toBe('102030');
        expect(document.querySelectorAll('span')).toHaveLength(0);
    });
});

describe('on load', () => {
    // The heights of the fixed navbar measured on a computer (1280px wide) and on a small laptop (992px), where the full menu runs over two lines
    const desktopNavbarHeight = 68;
    const laptopNavbarHeight = 97;
    // A fixed navbar of the given height, which jsdom never lays out
    const addNavbar = height => {
        const navbar = document.createElement('nav');
        navbar.id = 'ftco-navbar';
        Object.defineProperty(navbar, 'offsetHeight', { value: height });
        document.body.prepend(navbar);
    };

    test('makes the full-height blocks at least as tall as the window, on resize too', () => {
        loadApp({ body: '<div class="js-fullheight"></div>' });
        expect($('.js-fullheight')[0].style.minHeight).toBe(`${$(window).height()}px`);
        $('.js-fullheight')[0].style.minHeight = '';
        $(window).trigger('resize');
        expect($('.js-fullheight')[0].style.minHeight).toBe(`${$(window).height()}px`);
    });

    test('marks the burger button active while the menu is closed, and not once it is open', () => {
        loadApp({ body: '<button class="navbar-toggler"></button><div id="ftco-nav" data-visible="false"></div>' });
        $('.navbar-toggler').trigger('click');
        expect($('.navbar-toggler').hasClass('active')).toBe(true);
        $('#ftco-nav').attr('data-visible', 'true');
        $('.navbar-toggler').trigger('click');
        expect($('.navbar-toggler').hasClass('active')).toBe(false);
    });

    test('scrolls to the section of a menu link, and ignores a link to a section of another page', () => {
        loadApp({ body: '<div id="ftco-nav"><a href="#about-section">About</a><a href="#missing">Missing</a></div><section id="about-section"></section>' });
        addNavbar(desktopNavbarHeight);
        const animate = jest.spyOn($.fn, 'animate');
        $('#ftco-nav a').eq(1).trigger('click');
        expect(animate).not.toHaveBeenCalled();
        $('#ftco-nav a').eq(0).trigger('click');
        expect(animate).toHaveBeenCalledWith({ scrollTop: -desktopNavbarHeight }, 500);
    });

    test('scrolls as the menu does, under the navbar measured at the click, to a section of this page that a button links to by its full address, and leaves the browser the links to another page or to no section', () => {
        loadApp({ body: '<main id="ftco-main"><section id="contact-section"></section></main><footer id="footer"></footer><a id="cta" href="/en#contact-section">Contact</a><a id="other-page" href="/en/blog#contact-section">Blog</a><a id="no-section" href="/en#footer">Footer</a><a id="no-hash" href="/en/blog">Blog</a>' });
        const animate = jest.spyOn($.fn, 'animate');
        const click = id => {
            const event = $.Event('click');
            $(`#${id}`).trigger(event);
            return event.isDefaultPrevented();
        };
        expect(click('other-page')).toBe(false);
        expect(click('no-section')).toBe(false);
        expect(click('no-hash')).toBe(false);
        expect(animate).not.toHaveBeenCalled();
        // No navbar on the page: right at the top of the section
        expect(click('cta')).toBe(true);
        expect(animate).toHaveBeenLastCalledWith({ scrollTop: 0 }, 500);
        // The taller navbar of a small laptop
        addNavbar(laptopNavbarHeight);
        click('cta');
        expect(animate).toHaveBeenLastCalledWith({ scrollTop: -laptopNavbarHeight }, 500);
    });

    test('scrolls to the section of the alt label while it shows, to its own section otherwise and while that section is hidden (the carousel on phones)', () => {
        loadApp({ body: '<div id="ftco-nav"><a href="#projects-section" data-alt-target="#carousel-section">Projects</a><a href="#about-section">About</a></div><section id="projects-section"></section><section id="carousel-section" style="display: none"></section><section id="about-section"></section>' });
        addNavbar(desktopNavbarHeight);
        const scrolled = () => $.fn.animate.mock.lastCall[0].scrollTop;
        jest.spyOn($.fn, 'animate');
        jest.spyOn($.fn, 'offset').mockImplementation(function () { return { top: { 'carousel-section': 2000, 'about-section': 500 }[this[0].id] ?? 1000 }; });
        const link = $('#ftco-nav a').first();
        link.trigger('click');
        expect(scrolled()).toBe(1000 - desktopNavbarHeight);
        $('#ftco-nav').addClass('show-alt');
        link.trigger('click');
        expect(scrolled()).toBe(1000 - desktopNavbarHeight);
        $('#carousel-section').css('display', '');
        link.trigger('click');
        expect(scrolled()).toBe(2000 - desktopNavbarHeight);
        $('#ftco-nav a').last().trigger('click');
        expect(scrolled()).toBe(500 - desktopNavbarHeight);
    });

    test('keeps a section in place after scrolling to it while the page grows above it, for 3 seconds or until the visitor scrolls', async () => {
        const app = loadApp({ body: '<section id="projects-section"></section>' });
        document.body.dataset.spy = 'scroll';
        document.body.dataset.offset = '300';
        $.fn.scrollspy = jest.fn();
        let resized;
        const observer = { observe: jest.fn(), disconnect: jest.fn() };
        window.ResizeObserver = jest.fn(callback => {
            resized = callback;
            return observer;
        });
        window.scrollTo = jest.fn();
        let sectionTop = 1000;
        jest.spyOn($.fn, 'offset').mockImplementation(() => ({ top: sectionTop, left: 0 }));
        const scrollTop = jest.spyOn($.fn, 'scrollTop').mockReturnValue(930);
        const animate = jest.spyOn($.fn, 'animate');
        jest.useFakeTimers();
        app.scrollToSection($('#projects-section'), 70);
        // jQuery runs the callbacks of a promise in a timeout
        jest.advanceTimersByTime(1);
        expect(animate).toHaveBeenCalledWith({ scrollTop: 930 }, 500);
        // Already in place: no scroll, the menu measured again, the page watched
        expect(window.scrollTo).not.toHaveBeenCalled();
        expect($.fn.scrollspy).toHaveBeenCalledWith('refresh');
        expect(observer.observe).toHaveBeenCalledWith(document.body);
        // The page grows above the section: put back in place
        sectionTop = 1300;
        resized();
        expect(window.scrollTo).toHaveBeenCalledWith(0, 1230);
        // 3 seconds later the watch ends
        jest.advanceTimersByTime(3000);
        expect(observer.disconnect).toHaveBeenCalledTimes(1);
        // The visitor scrolling ends it at once
        observer.disconnect.mockClear();
        scrollTop.mockReturnValue(1230);
        app.scrollToSection($('#projects-section'), 70);
        jest.advanceTimersByTime(1);
        window.dispatchEvent(new Event('wheel'));
        expect(observer.disconnect).toHaveBeenCalledTimes(1);
        jest.useRealTimers();
    });

    test('moves the line of the scrollspy under the open menu of a phone, taller than its offset, and back once the menu is folded', () => {
        loadApp({ body: '<nav id="ftco-navbar"><div id="ftco-nav"></div></nav>' });
        Object.assign(document.body.dataset, { spy: 'scroll', target: '#ftco-navbar', offset: '300' });
        $(document.body).removeData();
        $.fn.scrollspy = jest.fn(function () {
            return this;
        });
        const height = jest.spyOn(document.getElementById('ftco-navbar'), 'offsetHeight', 'get').mockReturnValue(422);
        $('#ftco-nav').trigger('shown.bs.collapse');
        expect($.fn.scrollspy.mock.calls).toEqual([['dispose'], [{ target: '#ftco-navbar', offset: 472 }]]);
        // Same height: the sections alone are measured again
        $.fn.scrollspy.mockClear();
        $('#ftco-nav').trigger('shown.bs.collapse');
        expect($.fn.scrollspy.mock.calls).toEqual([['refresh']]);
        $.fn.scrollspy.mockClear();
        height.mockReturnValue(68);
        $('#ftco-nav').trigger('hidden.bs.collapse');
        expect($.fn.scrollspy.mock.calls).toEqual([['dispose'], [{ target: '#ftco-navbar', offset: 300 }]]);
    });

    test('starts the hard skills carousel with labelled controls, and marks its menu active', () => {
        const app = loadApp({ body: '<div id="hard-skills"><div class="owl-prev" role="presentation"></div><div class="owl-next" role="presentation"></div><div class="owl-dot"></div><div class="owl-dot"></div></div><span class="owl-menu" data-target="#hard-skills"></span><span class="owl-menu active" data-target="#soft-skills"></span>' });
        app.initCarousel('#hard-skills');
        expect($.fn.owlCarousel).toHaveBeenCalledWith(expect.objectContaining({ rewind: true, responsive: expect.objectContaining({ 0: { items: 2 }, 1200: { items: 5 } }) }));
        expect($('.owl-prev').attr('role')).toBeUndefined();
        expect($('.owl-prev').attr('aria-label')).toBe('Previous');
        expect($('.owl-next').attr('aria-label')).toBe('Next');
        expect($('.owl-dot').eq(1).attr('aria-label')).toMatch(/ 2$/);
        expect($('.owl-menu').eq(0).hasClass('active')).toBe(true);
        expect($('.owl-menu').eq(1).hasClass('active')).toBe(false);
        expect($('#hard-skills').hasClass('active')).toBe(true);
    });

    test('starts the hard skills carousel only once its section comes near the screen, and not over a carousel already started', () => {
        const body = '<section id="carousel-section"><div id="hard-skills" class="owl-carousel"></div><div id="soft-skills" class="owl-carousel"></div></section><span class="owl-menu" data-target="#hard-skills"></span>';
        loadApp({ body });
        const section = document.getElementById('carousel-section');
        const observer = observerOf(section);
        expect(observer.options).toEqual({ rootMargin: '400px 0px' });
        expect($.fn.owlCarousel).not.toHaveBeenCalled();
        observer.callback([{ isIntersecting: false, target: section }]);
        expect($.fn.owlCarousel).not.toHaveBeenCalled();
        expect(observer.disconnect).not.toHaveBeenCalled();
        observer.callback([{ isIntersecting: true, target: section }]);
        expect(observer.disconnect).toHaveBeenCalled();
        expect($.fn.owlCarousel).toHaveBeenCalledTimes(1);
        expect($.fn.owlCarousel.mock.contexts[0][0].id).toBe('hard-skills');
        // The soft skills started first from their menu: the hard skills stay as they are
        loadApp({ body });
        $('#soft-skills').addClass('owl-loaded');
        $.fn.owlCarousel.mockClear();
        observerOf(document.getElementById('carousel-section')).callback([{ isIntersecting: true }]);
        expect($.fn.owlCarousel).not.toHaveBeenCalled();
    });

    test('starts no carousel on a page without its section, which does not load Owl Carousel', () => {
        loadApp({ body: '<main id="ftco-main"></main>' });
        expect($.fn.owlCarousel).not.toHaveBeenCalled();
    });

    test('gives the soft skills carousel fewer, wider cards per slide than the others', () => {
        const app = loadApp({ body: '<div id="soft-skills"></div><span class="owl-menu" data-target="#soft-skills"></span>' });
        $.fn.owlCarousel.mockClear();
        app.initCarousel('#soft-skills');
        expect($.fn.owlCarousel).toHaveBeenCalledWith(expect.objectContaining({ responsive: { 0: { items: 1 }, 576: { items: 2 }, 992: { items: 3 }, 1200: { items: 4 } } }));
    });

    test('makes the navbar opaque past 150px, awake past 350px, and asleep only on the way back up', () => {
        loadApp({ body: '<nav id="ftco-navbar"></nav>' });
        const scrollTo = top => {
            Object.defineProperty(window, 'pageYOffset', { value: top, configurable: true });
            $(window).trigger('scroll');
        };
        const navbar = $('#ftco-navbar');
        scrollTo(200);
        expect(navbar.attr('class')).toBe('scrolled');
        scrollTo(400);
        expect(navbar.hasClass('awake')).toBe(true);
        expect(navbar.hasClass('sleep')).toBe(false);
        scrollTo(200);
        expect(navbar.hasClass('sleep')).toBe(true);
        expect(navbar.hasClass('awake')).toBe(false);
        scrollTo(0);
        expect(navbar.attr('class')).toBe('');
        Object.defineProperty(window, 'pageYOffset', { value: 0, configurable: true });
    });

    test('counts the numbers up when they come into view, and only once', () => {
        jest.spyOn(performance, 'now').mockReturnValue(0);
        loadApp({ body: '<span class="number" data-number="1200"></span><span class="number"></span>' });
        const [first, second] = document.querySelectorAll('.number');
        const observer = observerOf(first);
        expect(observer.options).toEqual({ rootMargin: '0px 0px -5% 0px' });
        observer.callback([{ isIntersecting: false, target: first }]);
        expect(window.requestAnimationFrame).not.toHaveBeenCalled();
        observer.callback([{ isIntersecting: true, target: first }, { isIntersecting: true, target: second }]);
        expect(observer.unobserve).toHaveBeenCalledWith(first);
        const [step] = window.requestAnimationFrame.mock.calls[0];
        step(1000);
        expect(first.textContent).toBe('1,050');
        expect(window.requestAnimationFrame).toHaveBeenCalledTimes(3);
        step(3000);
        expect(first.textContent).toBe('1,200');
        expect(window.requestAnimationFrame).toHaveBeenCalledTimes(3);
        // A number without data-number counts to 0
        window.requestAnimationFrame.mock.calls[1][0](3000);
        expect(second.textContent).toBe('0');
    });

    test('shows the final number at once when the visitor asks for reduced motion, and skips a page without numbers', () => {
        loadApp({ body: '<span class="number" data-number="15"></span>', before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        expect(observers).toHaveLength(1);
        const element = document.querySelector('.number');
        observers[0].callback([{ isIntersecting: true, target: element }]);
        expect(element.textContent).toBe('15');
        loadApp({ body: '<p></p>' });
        expect(observers).toHaveLength(0);
    });

    test('reveals the animated blocks once they reach 95% of the window, one after the other, with their own effect, and skips a page without them', () => {
        jest.useFakeTimers();
        loadApp({ body: '<div class="ftco-animate" data-animate-effect="fadeIn"></div><div class="ftco-animate"></div><div class="ftco-animate ftco-animated"></div>' });
        const [first, second, done] = document.querySelectorAll('.ftco-animate');
        const observer = observerOf(first);
        expect(observer.options).toEqual({ rootMargin: '0px 0px -5% 0px' });
        expect(observer.targets).toEqual([first, second, done]);
        // Not on screen yet: nothing happens
        observer.callback([{ isIntersecting: false, target: first }]);
        expect(first.classList.contains('item-animate')).toBe(false);
        expect(observer.unobserve).not.toHaveBeenCalled();
        // Already revealed (a filtered card): no longer watched, nothing queued
        observer.callback([{ isIntersecting: true, target: done }]);
        expect(observer.unobserve).toHaveBeenCalledWith(done);
        expect(done.classList.contains('item-animate')).toBe(false);
        observer.callback([{ isIntersecting: true, target: first }, { isIntersecting: true, target: second }]);
        expect(observer.unobserve).toHaveBeenCalledWith(first);
        jest.advanceTimersByTime(100);
        jest.advanceTimersByTime(50);
        expect(first.className).toBe('ftco-animate fadeIn ftco-animated');
        expect(second.className).toBe('ftco-animate fadeInUp ftco-animated');
        loadApp({ body: '<p></p>' });
        expect(observers).toHaveLength(0);
    });

    test('scrolls the arrow of the hero to its target, and does nothing without it', () => {
        loadApp({ body: '<a class="mouse-icon" href="#projects-section">Down</a><section id="projects-section"></section>' });
        const animate = jest.spyOn($.fn, 'animate');
        $('.mouse-icon').trigger('click');
        expect(animate).toHaveBeenCalledWith({ scrollTop: 0 }, 500);
        animate.mockClear();
        $('#projects-section').remove();
        $('.mouse-icon').trigger('click');
        expect(animate).not.toHaveBeenCalled();
    });

    test('types the roles one letter at a time, waits, deletes them and goes to the next one', () => {
        jest.useFakeTimers();
        jest.spyOn(Math, 'random').mockReturnValue(0);
        loadApp({ body: `<span class="txt-rotate" data-period="1000" data-rotate='["ab", "c"]'></span><span class="txt-rotate"></span><span class="txt-rotate" data-period="x" data-rotate='["z"]'></span>` });
        const [rotating, empty, fallback] = document.querySelectorAll('.txt-rotate');
        const text = () => rotating.textContent;
        expect(text()).toBe('a');
        expect(empty.textContent).toBe('');
        expect(fallback.txtRotate.period).toBe(2000);
        jest.advanceTimersByTime(300);
        expect(text()).toBe('ab');
        jest.advanceTimersByTime(1000);
        expect(text()).toBe('a');
        jest.advanceTimersByTime(150);
        expect(text()).toBe('');
        jest.advanceTimersByTime(500);
        expect(text()).toBe('c');
    });

    test('creates a Bootstrap tooltip the first time its control is pointed at or focused, sending that event again to it, and closes one on a mouse click but not on a key press', () => {
        loadApp({ body: '<button data-bs-toggle="tooltip" title="Theme"></button><i data-bs-toggle="tooltip" title="Icon"></i>' });
        const [button, icon] = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        expect(window.bootstrap.Tooltip).not.toHaveBeenCalled();
        const sent = jest.fn();
        $(button).on('mouseenter.bs.tooltip', sent);
        button.dispatchEvent(new Event('mouseenter'));
        expect(window.bootstrap.Tooltip).toHaveBeenCalledWith(button);
        expect(button.tooltip).toBe(window.bootstrap.Tooltip.mock.instances[0]);
        expect(sent).toHaveBeenCalledTimes(1);
        // Made once: the next events go to the tooltip alone
        button.dispatchEvent(new Event('focusin'));
        expect(window.bootstrap.Tooltip).toHaveBeenCalledTimes(1);
        icon.dispatchEvent(new Event('focusin'));
        expect(window.bootstrap.Tooltip).toHaveBeenLastCalledWith(icon);
        const blur = jest.spyOn(button, 'blur');
        button.dispatchEvent(clickEvent(0));
        expect(blur).not.toHaveBeenCalled();
        button.dispatchEvent(clickEvent(1));
        expect(blur).toHaveBeenCalledTimes(1);
    });
});

describe('loading scripts', () => {
    test('loadScript resolves on load, and removes the script and rejects on error', async () => {
        const app = loadApp();
        const ok = app.loadScript('js/a.js');
        scriptFor('js/a.js').onload();
        await expect(ok).resolves.toBeUndefined();
        const failed = app.loadScript('js/b.js');
        scriptFor('js/b.js').onerror();
        await expect(failed).rejects.toThrow('Failed to load js/b.js');
        expect(scriptFor('js/b.js')).toBeUndefined();
    });

    test('loadScriptOnce shares one load per address, and forgets a failed one so it can be retried', async () => {
        const app = loadApp();
        const first = app.loadScriptOnce('js/c.js');
        expect(app.loadScriptOnce('js/c.js')).toBe(first);
        scriptFor('js/c.js').onerror();
        await expect(first).rejects.toThrow();
        const retry = app.loadScriptOnce('js/c.js');
        expect(retry).not.toBe(first);
        scriptFor('js/c.js').onload();
        await expect(retry).resolves.toBeUndefined();
    });

    test('loadChartJs fetches Chart.js only when missing, and the doughnut label plugin only for a doughnut or a pie', async () => {
        let app = loadApp();
        const bar = app.loadChartJs('bar');
        expect(scriptFor('js/chart.umd.min.js')).toBeDefined();
        scriptFor('js/chart.umd.min.js').onload();
        await expect(bar).resolves.toBeUndefined();

        app = loadApp();
        installChart({ registered: false });
        const doughnut = app.loadChartJs();
        await flush();
        expect(scriptFor('js/chartjs-plugin-doughnutlabel.min.js')).toBeDefined();
        scriptFor('js/chartjs-plugin-doughnutlabel.min.js').onload();
        await expect(doughnut).resolves.toBeUndefined();

        app = loadApp();
        installChart({ registered: true });
        await expect(app.loadChartJs('pie')).resolves.toBeUndefined();
        expect(document.querySelectorAll('script')).toHaveLength(0);
    });

    test('loadContactScripts appends the Google API, Identity and reCAPTCHA scripts once, the consent notice hidden', () => {
        const app = loadApp({ lang: 'fr', body: '<div id="contact-consent"></div>' });
        app.loadContactScripts();
        app.loadContactScripts();
        const sources = [...document.body.querySelectorAll('script')].map(script => script.src);
        expect(sources).toEqual(['https://apis.google.com/js/api.js', 'https://accounts.google.com/gsi/client', 'https://www.google.com/recaptcha/api.js?hl=fr&onload=initCaptcha&render=explicit']);
        expect(scriptFor('api.js').onload).toBe(app.gapiLoaded);
        expect(scriptFor('gsi/client').onload).toBe(app.gisLoaded);
        expect(window.hasConsent).toHaveBeenCalledWith('services');
        expect(document.getElementById('contact-consent').hidden).toBe(true);
    });

    test('loadContactScripts loads nothing and shows the consent notice while the third-party services are refused', () => {
        const app = loadApp({ body: '<div id="contact-consent" hidden></div>' });
        window.hasConsent.mockReturnValue(false);
        app.loadContactScripts();
        expect(document.body.querySelectorAll('script')).toHaveLength(0);
        expect(document.getElementById('contact-consent').hidden).toBe(false);
    });
});

describe('the skills chart', () => {
    const canvasBody = `<canvas id="skills-chart" data-labels='["Back-end", "Front-end", "Project management", "Support", "CI/CD"]' data-title="Time" data-subtitle="5 years" data-center="AI"></canvas>`;

    test('fitCenterTextToHole shrinks the center text to the hole, down to 8px, and skips a chart without it', () => {
        const app = loadApp();
        const label = { text: 'AI-Augmented', font: { weight: 'bold', family: 'Poppins', size: 16 } };
        const chartWith = innerRadius => ({ options: { plugins: { doughnutLabel: { labels: [label] } } }, getDatasetMeta: () => ({ controller: { innerRadius } }), ctx: { measureText: text => ({ width: text.length * 10 }) } });
        app.fitCenterTextToHole(chartWith(1000));
        expect(label.font.size).toBe(16);
        app.fitCenterTextToHole(chartWith(50));
        expect(label.font.size).toBe(Math.floor(16 * (100 / Math.hypot(120, 19.2))));
        app.fitCenterTextToHole(chartWith(1));
        expect(label.font.size).toBe(8);
        label.font.size = 12;
        app.fitCenterTextToHole({ options: { plugins: {} }, getDatasetMeta: () => ({}) });
        app.fitCenterTextToHole({ ...chartWith(0) });
        app.fitCenterTextToHole({ options: { plugins: { doughnutLabel: { labels: [label] } } }, getDatasetMeta: () => ({}) });
        expect(label.font.size).toBe(12);
    });

    test('createCircularChart draws a doughnut with the center text, its legend in percentages, and reuses a chart already drawn', () => {
        const app = loadApp({ body: canvasBody });
        installChart();
        const options = { canvasId: 'skills-chart', data: [45, 25, 15, 10, 5], backgroundColor: ['#1', '#2', '#3', '#4', '#5'], labels: ['A', 'B', 'C', 'D', 'E'], title: 'Time', subtitle: '5 years', centerText: 'AI' };
        const chart = app.createCircularChart(options);
        expect(chart.config.type).toBe('doughnut');
        expect(chart.options.cutout).toBe('50%');
        expect(chart.options.plugins.doughnutLabel.labels[0].text).toBe('AI');
        expect(chart.options.plugins.subtitle.color).toBe('#102030');
        expect(chart.options.plugins.doughnutLabel.labels[0].font.size).toBe(16);
        chart.config.plugins[0].beforeDraw(chart);
        const legend = chart.options.plugins.legend.labels.generateLabels(chart);
        expect(legend.map(item => item.text)).toEqual(['A (45%)', 'B (25%)', 'C (15%)', 'D (10%)', 'E (5%)']);
        expect(legend[0]).toEqual(expect.objectContaining({ fillStyle: '#1', lineWidth: 0 }));
        expect(app.createCircularChart(options)).toBe(chart);
    });

    test('createCircularChart leaves the center text out of a chart without a hole or without a text', () => {
        let app = loadApp({ body: canvasBody });
        installChart();
        let chart = app.createCircularChart({ canvasId: 'skills-chart', type: 'bar', data: [1], backgroundColor: ['#1'], labels: ['A'], centerText: 'AI' });
        expect(chart.options.plugins.doughnutLabel).toBeUndefined();
        expect(chart.config.plugins).toEqual([]);
        app = loadApp({ body: canvasBody });
        installChart();
        chart = app.createCircularChart({ canvasId: 'skills-chart', type: 'pie', data: [1], backgroundColor: ['#1'], labels: ['A'] });
        expect(chart.options.plugins.doughnutLabel).toBeUndefined();
    });

    test('recolours the chart when the theme changes, center text included when it has one', () => {
        let app = loadApp({ body: canvasBody });
        installChart();
        let chart = app.createCircularChart({ canvasId: 'skills-chart', data: [1], backgroundColor: ['#1'], labels: ['A'], centerText: 'AI' });
        chart.options.plugins.doughnutLabel.labels[0].color = 'old';
        document.dispatchEvent(new CustomEvent('darkmodechange'));
        expect(chart.update).toHaveBeenCalled();
        expect(chart.options.plugins.doughnutLabel.labels[0].color).toBe('');
        app = loadApp({ body: canvasBody });
        installChart();
        chart = app.createCircularChart({ canvasId: 'skills-chart', type: 'bar', data: [1], backgroundColor: ['#1'], labels: ['A'] });
        document.dispatchEvent(new CustomEvent('darkmodechange'));
        expect(chart.update).toHaveBeenCalled();
    });

    test('does nothing on a theme change before any chart is drawn', () => {
        loadApp();
        expect(() => document.dispatchEvent(new CustomEvent('darkmodechange'))).not.toThrow();
    });
});

describe('the experience filters', () => {
    const experiences = `<div id="experiences"><h2 class="heading">Experiences</h2>
        <div class="resume-wrap"><span class="badge">CDI</span><span class="company-type-badge">Startup</span><span class="sector-tag">Health</span><span class="standard-tag">IGI 1300</span><span class="standard-tag">ISO 42001</span><span class="standard-tag">EN 50128</span><span class="standard-tag">ISO 27001</span><span class="standard-tag">ISO 9001</span></div>
        <div class="resume-wrap ftco-animated"><span class="badge">Internship</span><span class="sector-tag">Health</span></div>
    </div>`;

    test('are skipped on a page without experiences, or with no experience in it', () => {
        let app = loadApp();
        app.initExperienceFilters();
        expect(document.getElementById('experience-filters')).toBeNull();
        app = loadApp({ body: '<div id="experiences"><h2 class="heading"></h2></div>' });
        app.initExperienceFilters();
        expect(document.getElementById('experience-filters')).toBeNull();
    });

    test('build one closed group of chips per filter that has values, under the heading', () => {
        const app = loadApp({ body: experiences });
        app.initExperienceFilters();
        const toggle = document.getElementById('experience-filters-toggle');
        const toolbar = document.getElementById('experience-filters');
        expect(toggle.nextElementSibling).toBe(toolbar);
        expect(document.querySelector('#experiences h2').nextElementSibling).toBe(toggle);
        expect(toolbar.hidden).toBe(true);
        expect([...toolbar.querySelectorAll('.filter-group-label')].map(label => label.textContent)).toEqual(['Contract', 'Company type', 'Sector', 'Standards']);
        expect([...toolbar.querySelectorAll('.filter-chip')].map(chip => chip.textContent)).toEqual(['CDI', 'Internship', 'Startup', 'Health', 'ISO 9001', 'ISO 27001', 'ISO 42001', 'IGI 1300', 'EN 50128']);
        toggle.click();
        expect(toolbar.hidden).toBe(false);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        toggle.click();
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
    });

    test('keep the experiences that carry every active chip, count them on the toggle, and reset', () => {
        const app = loadApp({ body: experiences });
        app.initExperienceFilters();
        const chip = text => [...document.querySelectorAll('.filter-chip')].find(element => element.textContent === text);
        const [first, second] = document.querySelectorAll('.resume-wrap');
        const toggleLabel = document.querySelector('#experience-filters-toggle span');
        chip('CDI').click();
        expect(chip('CDI').getAttribute('aria-pressed')).toBe('true');
        expect(second.classList.contains('filtered-out')).toBe(true);
        expect(first.classList.contains('fadeInUp')).toBe(true);
        expect(toggleLabel.textContent).toMatch(/\(1\)$/);
        expect(document.getElementById('experiences-empty').classList.contains('d-none')).toBe(true);
        chip('Internship').click();
        expect(first.classList.contains('filtered-out')).toBe(true);
        expect(document.getElementById('experiences-empty').classList.contains('d-none')).toBe(false);
        chip('Internship').click();
        expect(chip('Internship').classList.contains('active')).toBe(false);
        expect(first.classList.contains('filtered-out')).toBe(false);
        document.getElementById('experience-filters-reset').click();
        expect(document.querySelectorAll('.filter-chip.active')).toHaveLength(0);
        expect(second.classList.contains('filtered-out')).toBe(false);
        expect(second.classList.contains('fadeInUp')).toBe(false);
        expect(toggleLabel.textContent).not.toMatch(/\(/);
        chip('ISO 27001').click();
        expect(first.classList.contains('filtered-out')).toBe(false);
        expect(second.classList.contains('filtered-out')).toBe(true);
    });

    test('offer every contract of the site as a chip in the order of resume.json, even one without an experience', () => {
        const app = loadApp({ body: experiences.replace('<div id="experiences">', `<div id="experiences" data-contracts='["CDI","Internship","CDD","Freelance","Other"]'>`) });
        app.initExperienceFilters();
        expect([...document.querySelectorAll('#experience-filters .filter-group')][0].querySelectorAll('.filter-chip').length).toBe(5);
        expect([...document.querySelectorAll('#experience-filters .filter-group')][0].textContent).toBe('ContractCDIInternshipCDDFreelanceOther');
        // A contract no experience has leaves none
        [...document.querySelectorAll('.filter-chip')].find(chip => chip.textContent === 'Freelance').click();
        expect(document.querySelectorAll('.resume-wrap.filtered-out')).toHaveLength(2);
    });
});

describe('the home page', () => {
    // The menu: links 0 to 6 in the navbar, link 7 (education) in the resume submenu, and the scroll-down arrow left out of the sequence
    const navLinks = ['Home', 'About', 'Resume', 'Services', 'Projects', 'Blog', 'Contact'].map(label => `<a class="nav-link">${label}</a>`).join('');
    const homeBody = `<nav id="ftco-navbar">${navLinks}<a class="nav-link mouse-icon" href="#projects-section">Down</a></nav>
        <div id="navi"><a class="nav-link">Education</a></div>
        <section id="home-section"></section><section id="about-section"></section><section id="education"></section>
        <span id="ftco-visitor"></span>`;

    test('counts the visit, sets the menu and keeps the hash of the URL', async () => {
        const app = loadApp({ body: homeBody, url: '/en#about-section', before: () => routeFetch({ 'functions/visit': { visits: 42 } }) });
        app.initIndexPage('en');
        await flush();
        expect($('#ftco-visitor').text()).toBe('42');
        expect([...document.querySelectorAll('#ftco-navbar .nav-link:not(.mouse-icon)')].map(link => link.getAttribute('href'))).toEqual(['#home-section', '#about-section', '#resume-section', '#services-section', '#projects-section', '#blog-section', '#contact-section']);
        expect($('.mouse-icon').attr('href')).toBe('#projects-section');
        expect(sessionStorage.getItem('currentHash')).toBe('about-section');
        expect(window.location.hash).toBe('');
        expect(window.loadImages.mock.calls.map(call => call[0])).toEqual(['.logo-school', '.blog-img:not(.main-language)', '.main-language', '.project.img', '.article-image']);
        expect(window.loadImages).toHaveBeenCalledWith('.logo-school', 'schools', 'avif');
    });

    test('hides a menu whose section is not on the page, as Contact in a mobile build, and keeps the others in their place', () => {
        const items = ['Home', 'About', 'Resume', 'Services', 'Projects', 'Blog', 'Contact'].map(label => `<li class="nav-item"><a class="nav-link">${label}</a></li>`).join('');
        const app = loadApp({ body: `<nav id="ftco-navbar"><ul>${items}</ul></nav><section id="home-section"></section><section id="about-section"></section><section id="blog-section"></section><span id="ftco-visitor"></span>`, before: () => routeFetch({ 'functions/visit': { visits: 1 } }) });
        app.initIndexPage('en');
        const hidden = [...document.querySelectorAll('#ftco-navbar .nav-item')].map(item => item.hidden);
        expect(hidden).toEqual([false, false, true, true, true, false, true]);
        expect($('#ftco-navbar .nav-link').eq(5).attr('href')).toBe('#blog-section');
    });

    describe('the date of the CV', () => {
        const cv = 'https://cvdesignr.com/p/1';
        const cvBody = `${homeBody}<a id="cv-download" href="${cv}"></a><span id="last-update-date">Updated on <time datetime="2026-12-11">December 11, 2026</time></span>`;
        const dateAfter = async (answer, lang = 'en') => {
            const app = loadApp({ body: cvBody, before: () => routeFetch({ 'functions/cv': answer }) });
            app.initIndexPage(lang);
            await flush();
            return [$('#last-update-date time').attr('datetime'), $('#last-update-date').text()];
        };

        test('becomes the one the daily check saw, in the language of the page', async () => {
            for (const lang of ['en', 'fr']) {
                expect(await dateAfter({ [cv]: '2027-01-05' }, lang)).toEqual(['2027-01-05', 'Updated on date 2027-01-05']);
                expect(window.convertDate).toHaveBeenCalledWith('2027-01-05', lang, { dateStyle: 'long', timeZone: 'UTC' }, false);
            }
        });

        test('stays the one of the build when the answer has no date for this CV, or none comes', async () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
            const built = ['2026-12-11', 'Updated on December 11, 2026'];
            expect(await dateAfter({ error: 'Too many requests' })).toEqual(built);
            expect(await dateAfter(null)).toEqual(built);
            expect(warn).not.toHaveBeenCalled();
            expect(await dateAfter(new Error('down'))).toEqual(built);
            expect(warn).toHaveBeenCalledWith('CV date not updated', expect.any(Error));
        });
    });

    test('shows the error of the visit counter', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body: homeBody, before: () => routeFetch({ 'functions/visit': new Error('down') }) });
        app.initIndexPage('en');
        await flush();
        expect($('#ftco-visitor').text()).toBe('Error: down');
    });

    test('shows 0 visits when the answer lacks its key', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body: homeBody, before: () => routeFetch({ 'functions/visit': { error: 'Too many requests' } }) });
        app.initIndexPage('en');
        await flush();
        expect($('#ftco-visitor').text()).toBe('0');
        expect(log).not.toHaveBeenCalled();
    });

    test('scrolls to the top for the home link and to a resume part for the submenu, remembering the section', () => {
        const app = loadApp({ body: homeBody });
        app.initIndexPage('en');
        const animate = jest.spyOn($.fn, 'animate');
        const links = document.querySelectorAll('.nav-link:not(.mouse-icon)');
        links[0].click();
        expect(animate).toHaveBeenCalledWith({ scrollTop: 0 }, 500);
        expect(sessionStorage.getItem('currentHash')).toBe('home-section');
        animate.mockClear();
        links[1].click();
        expect(animate).not.toHaveBeenCalled();
        expect(sessionStorage.getItem('currentHash')).toBe('about-section');
        links[7].click();
        expect(animate).toHaveBeenCalledWith({ scrollTop: -180 }, 500);
        expect(sessionStorage.getItem('currentHash')).toBe('education');
    });

    test('follows the scroll: the home link near the top, the section in the middle of the window, and the resume part in the submenu', () => {
        const app = loadApp({ body: homeBody });
        app.initIndexPage('en');
        // Every section spans the middle of the window, except about-section, far below
        jest.spyOn($.fn, 'offset').mockImplementation(function () {
            return { top: this.attr('id') === 'about-section' ? 1e9 : 0, left: 0 };
        });
        jest.spyOn($.fn, 'outerHeight').mockReturnValue(100000);
        Object.defineProperty(window, 'pageYOffset', { value: 0, configurable: true });
        $(window).trigger('scroll');
        expect($('.nav-link[href*="home-section"]').hasClass('active')).toBe(true);
        expect(sessionStorage.getItem('currentHash')).toBe('education');
        expect($('#navi a').hasClass('current')).toBe(true);
        // Further down, the same resume part stays current
        Object.defineProperty(window, 'pageYOffset', { value: 500, configurable: true });
        $(window).trigger('scroll');
        expect($('#navi a').hasClass('current')).toBe(true);
        // A section without an id counts as the home section
        app.appScrollSections.push($('<div>'));
        $(window).trigger('scroll');
        expect(sessionStorage.getItem('currentHash')).toBe('home-section');
        Object.defineProperty(window, 'pageYOffset', { value: 0, configurable: true });
    });

    // The booking button of _includes/index-contact.html, its address in href
    const calendlyBody = '<a id="calendly-cta" href="https://calendly.com/me" target="_blank" rel="noopener">Book</a>';

    test('opens Calendly in a popup with the site colour, fetching its files on the first click only', async () => {
        const app = loadApp({ body: calendlyBody });
        window.Calendly = { initPopupWidget: jest.fn() };
        app.initIndexPage('en');
        $('#calendly-cta').trigger('click');
        expect(document.querySelectorAll('link[href$="widget.css"]')).toHaveLength(1);
        scriptFor('external/widget.js').onload();
        await flush();
        expect(window.Calendly.initPopupWidget).toHaveBeenCalledWith({ url: 'https://calendly.com/me', color: '102030' });
        $('#calendly-cta').trigger('click');
        await flush();
        expect(document.querySelectorAll('link[href$="widget.css"]')).toHaveLength(1);
        expect(window.Calendly.initPopupWidget).toHaveBeenCalledTimes(2);
    });

    test('asks for the third-party services before opening Calendly', () => {
        const app = loadApp({ body: calendlyBody });
        window.whenConsented.mockImplementation(() => {});
        app.initIndexPage('en');
        $('#calendly-cta').trigger('click');
        expect(window.whenConsented).toHaveBeenCalledWith('services', expect.any(Function));
        expect(document.head.querySelector('link[href*="calendly"]')).toBeNull();
        expect(scriptFor('widget.js')).toBeUndefined();
    });

    test('opens the Calendly page in a new tab when its widget cannot be fetched', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body: calendlyBody });
        app.initIndexPage('en');
        $('#calendly-cta').trigger('click');
        scriptFor('external/widget.js').onerror();
        await flush();
        expect(log).toHaveBeenCalled();
        expect(window.open).toHaveBeenCalledWith('https://calendly.com/me', '_blank', 'noopener');
    });

    const chartBody = `<canvas id="skills-chart" data-labels='["A", "B", "C", "D", "E"]' data-title="Time" data-subtitle="5 years" data-center="AI"></canvas>`;

    test('draws the skills chart once, when it comes into view', async () => {
        const app = loadApp({ body: chartBody });
        const Chart = installChart();
        app.initIndexPage('en');
        const canvas = document.getElementById('skills-chart');
        const observer = observerOf(canvas);
        observer.callback([{ isIntersecting: false }]);
        await flush();
        expect(Chart.getChart(canvas)).toBeUndefined();
        // Two callbacks before Chart.js is ready: the second one finds the chart already drawn
        observer.callback([{ isIntersecting: true }]);
        observer.callback([{ isIntersecting: true }]);
        await flush();
        const chart = Chart.getChart(canvas);
        expect(chart.data.labels).toEqual(['A', 'B', 'C', 'D', 'E']);
        expect(chart.options.plugins.title.text).toBe('Time');
        expect(chart.options.plugins.subtitle.text).toBe('5 years');
        expect(observer.disconnect).toHaveBeenCalledTimes(1);
        observer.callback([{ isIntersecting: true }]);
        await flush();
        expect(observer.disconnect).toHaveBeenCalledTimes(1);
    });

    test('draws the skills chart without labels when the canvas has no data-labels', async () => {
        const app = loadApp({ body: '<canvas id="skills-chart" data-title="Time"></canvas>' });
        const Chart = installChart();
        app.initIndexPage('en');
        const canvas = document.getElementById('skills-chart');
        observerOf(canvas).callback([{ isIntersecting: true }]);
        await flush();
        expect(Chart.getChart(canvas).data.labels).toEqual([]);
    });

    test('keeps watching the skills chart when Chart.js cannot be fetched, to retry', async () => {
        const app = loadApp({ body: chartBody });
        app.initIndexPage('en');
        const observer = observerOf(document.getElementById('skills-chart'));
        observer.callback([{ isIntersecting: true }]);
        scriptFor('js/chart.umd.min.js').onerror();
        await flush();
        expect(observer.disconnect).not.toHaveBeenCalled();
    });

    test('loads the Google scripts of the contact form only when it comes into view', () => {
        const app = loadApp({ body: '<form name="contactForm"><div id="contact-consent" hidden></div></form>' });
        app.initIndexPage('en');
        const observer = observerOf(document.querySelector('form'));
        observer.callback([{ isIntersecting: false }]);
        expect(scriptFor('api.js')).toBeUndefined();
        observer.callback([{ isIntersecting: true }]);
        expect(observer.disconnect).toHaveBeenCalled();
        expect(scriptFor('api.js')).toBeDefined();
    });

    test('loads the Google scripts of the contact form in view once a choice of the consent banner allows the third-party services', () => {
        const app = loadApp({ body: '<form name="contactForm"><div id="contact-consent" hidden></div></form>' });
        window.hasConsent.mockReturnValue(false);
        app.initIndexPage('en');
        observerOf(document.querySelector('form')).callback([{ isIntersecting: true }]);
        expect(scriptFor('api.js')).toBeUndefined();
        expect(document.getElementById('contact-consent').hidden).toBe(false);
        window.hasConsent.mockReturnValue(true);
        document.dispatchEvent(new CustomEvent('consentchange', { detail: { services: true } }));
        expect(scriptFor('api.js')).toBeDefined();
        expect(document.getElementById('contact-consent').hidden).toBe(true);
    });

    const formBody = '<form name="contactForm"><input name="name" value="Nico"><input name="subject" value="Hello"><textarea name="message">Hi</textarea><button type="submit">Send</button></form><p id="callback-form"></p>';

    // The token client of gisLoaded, whose consent the Google API reports at its first check, then one message sent from the contact form
    async function submitContactForm(app) {
        await withGoogleConsent(app);
        app.initPage();
        $('form').trigger('submit');
        await jest.advanceTimersByTimeAsync(3000);
        await flush(20);
    }

    test('sends the message of the contact form once consent is given, then posts a copy to Netlify Forms on the home page of the language', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body: formBody, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true }, '/en': { ok: true } }) });
        await submitContactForm(app);
        expect($('#callback-form').text()).toBe(app.getMessage('success-generic'));
        const [, options] = window.fetch.mock.calls.find(([url]) => url === '/en');
        expect(options.method).toBe('POST');
        expect(options.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
        expect(Object.fromEntries(new URLSearchParams(options.body))).toEqual({ name: 'Nico', subject: 'Hello', message: 'Hi', 'form-name': 'contactForm' });
    });

    test('logs a copy that Netlify Forms refuses, the e-mail being sent', async () => {
        jest.useFakeTimers();
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body: formBody, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true }, '/en': { ok: false, status: 404 } }) });
        await submitContactForm(app);
        expect($('#callback-form').text()).toBe(app.getMessage('success-generic'));
        expect(log).toHaveBeenCalledWith(new Error('Netlify Forms answered 404'));
    });

    test('logs a message that cannot even be built, without submitting', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body: formBody });
        document.querySelector('meta[property="og:site_name"]').remove();
        app.initPage();
        $('form').trigger('submit');
        await flush(20);
        expect(log).toHaveBeenCalledWith(expect.any(TypeError));
        expect(window.fetch).not.toHaveBeenCalledWith('/en', expect.anything());
    });

    // The tennis upload of index-contact.html, its file list faked since jsdom cannot set one: emptying the value empties it, as in a browser
    const tennisBody = '<form name="contactForm"><input name="name" value="Nico"><input name="subject" value="Hello"><textarea name="message">Hi</textarea><div class="tennis-upload" data-max-mb="3" data-max-files="3"><input type="file" id="contact-file" name="attachment" class="tennis-upload-input" multiple accept=".pdf,.png"><label for="contact-file" class="tennis-upload-zone"><span class="tennis-basket-balls"></span></label><ul class="tennis-upload-files" hidden></ul><p class="tennis-upload-status"></p><p id="contact-file-error" hidden></p></div><button type="submit">Send</button></form><p id="callback-form"></p>';
    function fakeFiles(input) {
        let files = [];
        Object.defineProperty(input, 'files', { configurable: true, get: () => files });
        Object.defineProperty(input, 'value', { configurable: true, get: () => (files.length ? files[0].name : ''), set: value => { if (value === '') files = []; } });
        // Picks the given files, as the dialog of the browser does
        return async picked => {
            files = picked;
            input.dispatchEvent(new Event('change'));
            await basketRead();
        };
    }
    // Waits for the basket to read the first bytes of the files it was given, on the fake timers when a test runs them
    async function basketRead() {
        for (let tick = 0; tick < 50 && tennisZone().getAttribute('aria-busy') === 'true'; tick++) {
            await (setTimeout.clock ? jest.advanceTimersByTimeAsync(10) : new Promise(resolve => setTimeout(resolve, 0)));
        }
    }
    // The first bytes of the formats the tests pick, so that their content matches their extension
    const heads = { pdf: [0x25, 0x50, 0x44, 0x46], png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], jpg: [0xff, 0xd8, 0xff], docx: [0x50, 0x4b, 0x03, 0x04] };
    const pdf = (size = 2048, name = 'CV é.pdf') => {
        const bytes = new Uint8Array(size).fill(65);
        bytes.set((heads[name.split('.').pop().toLowerCase()] ?? []).slice(0, size));
        return new File([bytes], name, { type: 'application/pdf', lastModified: 1 });
    };
    const tennisInput = () => document.getElementById('contact-file');
    const tennisZone = () => document.querySelector('.tennis-upload');
    const listed = () => [...document.querySelectorAll('.tennis-upload-files li > span')].map(name => name.textContent);
    const ballsInBasket = () => document.querySelectorAll('.tennis-basket-ball').length;
    // jsdom's Blob has no arrayBuffer(), which every browser of the site has: read through its FileReader instead
    Blob.prototype.arrayBuffer ??= function readBlob() {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(this);
        });
    };

    test('refuses a file whose extension is not one of the accept attribute, naming it', () => {
        const app = loadApp({ body: tennisBody });
        const input = tennisInput();
        expect(app.attachmentTypeError(pdf(), input)).toBe('');
        expect(app.attachmentTypeError(pdf(10, 'PHOTO.PNG'), input)).toBe('');
        expect(app.attachmentTypeError(pdf(10, 'virus.exe'), input)).toBe(app.getMessage('form-file-type', { name: 'virus.exe', types: '.pdf, .png' }));
        expect(app.attachmentTypeError(pdf(10, 'README'), input)).toBe(app.getMessage('form-file-type', { name: 'README', types: '.pdf, .png' }));
    });

    test('checks the content of a file against its extension from its first bytes', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const app = loadApp({ body: tennisBody });
        const file = (content, name) => new File([content], name);
        expect(await app.contentMatchesExtension(pdf(10, 'a.pdf'))).toBe(true);
        expect(await app.contentMatchesExtension(pdf(10, 'B.PNG'))).toBe(true);
        expect(await app.contentMatchesExtension(pdf(10, 'c.jpg'))).toBe(true);
        expect(await app.contentMatchesExtension(pdf(10, 'd.docx'))).toBe(true);
        // A program renamed with an accepted extension: its MZ header is no signature of the format
        const program = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
        expect(await app.contentMatchesExtension(file(program, 'photo.jpg'))).toBe(false);
        expect(await app.contentMatchesExtension(file('%PD', 'short.pdf'))).toBe(false);
        // Plain text: refused only with a NUL byte, an empty file passes
        expect(await app.contentMatchesExtension(file('Hello, é', 'notes.txt'))).toBe(true);
        expect(await app.contentMatchesExtension(file('', 'empty.txt'))).toBe(true);
        expect(await app.contentMatchesExtension(file(program, 'notes.TXT'))).toBe(false);
        // An extension with no known signature is taken on its name
        expect(await app.contentMatchesExtension(file(program, 'data.csv'))).toBe(true);
        // A file that cannot be read is refused
        const unreadable = pdf(10, 'gone.pdf');
        unreadable.slice = () => ({ arrayBuffer: () => Promise.reject(new Error('NotReadableError')) });
        expect(await app.contentMatchesExtension(unreadable)).toBe(false);
        expect(warn).toHaveBeenCalledWith('Attachment gone.pdf not read', new Error('NotReadableError'));
    });

    test('bounces a file whose content does not match its extension, naming it, and keeps the others of the pick', async () => {
        const app = loadApp({ body: tennisBody });
        app.initTennisUpload();
        const pick = fakeFiles(tennisInput());
        await pick([new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], 'photo.png'), pdf(10, 'virus.exe')]);
        expect(tennisZone().classList.contains('is-out')).toBe(true);
        expect(tennisZone().hasAttribute('aria-busy')).toBe(false);
        expect(listed()).toEqual([]);
        expect(document.getElementById('contact-file-error').textContent).toBe(`${app.getMessage('form-file-content', { name: 'photo.png', type: '.png' })} ${app.getMessage('form-file-type', { name: 'virus.exe', types: '.pdf, .png' })}`);
        await pick([new File([new Uint8Array([0x4d, 0x5a])], 'fake.pdf'), pdf(10, 'real.pdf')]);
        expect(listed()).toEqual(['real.pdf (0 kB)']);
        expect(tennisZone().classList.contains('is-in')).toBe(true);
    });

    test('frees the zone and logs an unexpected error of a pick, leaving the basket as it was', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        loadApp({ body: tennisBody }).initTennisUpload();
        const broken = pdf(10, 'a.pdf');
        Object.defineProperty(broken, 'name', { get: () => { throw new Error('No name'); } });
        await fakeFiles(tennisInput())([broken]);
        expect(log).toHaveBeenCalledWith(new Error('No name'));
        expect(tennisZone().hasAttribute('aria-busy')).toBe(false);
        expect(listed()).toEqual([]);
    });

    test('writes a file size in kB under a megabyte and in MB above, in the language of the page', () => {
        let app = loadApp();
        expect(app.fileSize(2048)).toBe('2 kB');
        expect(app.fileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
        app = loadApp({ lang: 'fr', url: '/fr' });
        expect(app.fileSize(1.5 * 1024 * 1024).replace(/\s/g, ' ')).toBe('1,5 Mo');
    });

    test('serves several files into the basket, adds the next pick to them, and takes each one out with its own cross', async () => {
        const app = loadApp({ body: tennisBody });
        app.initTennisUpload();
        const pick = fakeFiles(tennisInput());
        await pick([pdf(2048, 'a.pdf'), pdf(1024, 'b.png')]);
        expect(tennisZone().classList.contains('is-in')).toBe(true);
        expect(listed()).toEqual(['a.pdf (2 kB)', 'b.png (1 kB)']);
        expect(ballsInBasket()).toBe(2);
        expect(document.querySelector('.tennis-upload-files').hidden).toBe(false);
        expect(document.querySelector('.tennis-upload-status').textContent).toBe(`${app.getMessage('contact-file-in', { name: 'a.pdf' })} ${app.getMessage('contact-file-in', { name: 'b.png' })}`);
        expect(tennisInput().getAttribute('aria-invalid')).toBe('false');
        expect(document.getElementById('contact-file-error').hidden).toBe(true);
        // The input is emptied after each pick, so a file taken out can be picked again
        expect(tennisInput().files).toHaveLength(0);
        await pick([pdf(512, 'c.pdf')]);
        expect(listed()).toEqual(['a.pdf (2 kB)', 'b.png (1 kB)', 'c.pdf (0.5 kB)']);
        const removeB = document.querySelectorAll('.tennis-upload-remove')[1];
        expect(removeB.getAttribute('aria-label')).toBe(app.getMessage('contact-file-remove', { name: 'b.png' }));
        expect(removeB.title).toBe(removeB.getAttribute('aria-label'));
        expect(removeB.querySelector('.icon-close').getAttribute('aria-hidden')).toBe('true');
        removeB.click();
        expect(listed()).toEqual(['a.pdf (2 kB)', 'c.pdf (0.5 kB)']);
        expect(ballsInBasket()).toBe(2);
        expect(tennisZone().classList.contains('is-in')).toBe(false);
        expect(document.querySelector('.tennis-upload-status').textContent).toBe('');
        expect(document.activeElement).toBe(tennisInput());
        document.querySelectorAll('.tennis-upload-remove').forEach(remove => remove.click());
        expect(document.querySelector('.tennis-upload-files').hidden).toBe(true);
        expect(ballsInBasket()).toBe(0);
    });

    test('keeps a file picked twice once, with no error and no new shot', async () => {
        const app = loadApp({ body: tennisBody });
        app.initTennisUpload();
        const pick = fakeFiles(tennisInput());
        await pick([pdf()]);
        tennisZone().classList.remove('is-in');
        await pick([pdf()]);
        expect(listed()).toHaveLength(1);
        expect(tennisZone().classList.contains('is-in')).toBe(false);
        expect(tennisZone().classList.contains('is-out')).toBe(false);
        expect(document.getElementById('contact-file-error').hidden).toBe(true);
    });

    test('bounces refused files off the rim with one error per reason, keeping the valid files of the same pick', async () => {
        const app = loadApp({ body: tennisBody });
        app.initTennisUpload();
        const pick = fakeFiles(tennisInput());
        const error = document.getElementById('contact-file-error');
        await pick([pdf(10, 'virus.exe')]);
        expect(tennisZone().classList.contains('is-out')).toBe(true);
        expect(tennisInput().getAttribute('aria-invalid')).toBe('true');
        expect(error.hidden).toBe(false);
        expect(error.textContent).toBe(app.getMessage('form-file-type', { name: 'virus.exe', types: '.pdf, .png' }));
        expect(listed()).toEqual([]);
        // Over the total size: the first file goes in, the second is refused
        await pick([pdf(2 * 1024 * 1024, 'a.pdf'), pdf(1024 * 1024 + 1, 'b.pdf')]);
        expect(tennisZone().classList.contains('is-in')).toBe(true);
        expect(listed()).toEqual(['a.pdf (2 MB)']);
        expect(error.textContent).toBe(app.getMessage('form-file-too-big', { max: '3' }));
        // Past the number of files: the third one goes in, the next ones are refused, with one error for both
        await pick([pdf(10, 'c.pdf'), pdf(10, 'd.pdf'), pdf(10, 'e.pdf')]);
        expect(listed()).toHaveLength(3);
        expect(error.textContent).toBe('Out! 3 files at most.');
        // A pick that fits clears the error
        document.querySelector('.tennis-upload-remove').click();
        await pick([pdf(10, 'f.pdf')]);
        expect(error.hidden).toBe(true);
        expect(tennisInput().getAttribute('aria-invalid')).toBe('false');
    });

    test('takes the files dropped on the court, and ignores a drop without a file', async () => {
        const app = loadApp({ body: tennisBody });
        app.initTennisUpload();
        fakeFiles(tennisInput());
        const court = document.querySelector('.tennis-upload-zone');
        const dragEvent = (type, files) => Object.assign(new Event(type, { cancelable: true }), { dataTransfer: { files } });
        const over = dragEvent('dragover', []);
        court.dispatchEvent(over);
        expect(over.defaultPrevented).toBe(true);
        expect(tennisZone().classList.contains('is-dragover')).toBe(true);
        court.dispatchEvent(new Event('dragleave'));
        expect(tennisZone().classList.contains('is-dragover')).toBe(false);
        court.dispatchEvent(dragEvent('drop', []));
        await basketRead();
        expect(listed()).toEqual([]);
        expect(tennisZone().classList.contains('is-in')).toBe(false);
        const drop = dragEvent('drop', [pdf(2048, 'a.pdf'), pdf(2048, 'b.pdf')]);
        court.dispatchEvent(drop);
        await basketRead();
        expect(drop.defaultPrevented).toBe(true);
        expect(listed()).toEqual(['a.pdf (2 kB)', 'b.pdf (2 kB)']);
        expect(tennisZone().classList.contains('is-in')).toBe(true);
    });

    test('leaves a page without the tennis upload alone', () => {
        const app = loadApp();
        expect(() => app.initTennisUpload()).not.toThrow();
    });

    // The raw message the Gmail API received, decoded from its URL-safe base64
    const gmailRaw = () => atob(JSON.parse(window.fetch.mock.calls.find(call => String(call[0]).includes('gmail'))[1].body).raw.replaceAll('-', '+').replaceAll('_', '/'));
    // Runs the fake timers a second at a time until the check holds, 30 seconds at most: jsdom's FileReader reads each part of the message on timers, before the token check of every 3 seconds
    async function settle(check) {
        for (let second = 0; !check() && second < 30; second++) {
            await jest.advanceTimersByTimeAsync(1000);
        }
    }
    // Waits for a send of sendEmail to finish
    async function settleSend(sending) {
        let done = false;
        sending.finally(() => { done = true; });
        await settle(() => done);
        await sending;
    }
    // A base64 part of the MIME message, decoded as UTF-8 (jsdom has no TextDecoder)
    const decodePart = base64 => Buffer.from(base64.replace(/\r\n/g, ''), 'base64').toString('utf8');

    test('sends the files of the contact form as MIME attachments, the text in UTF-8, the file names encoded', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body: tennisBody, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true } }) });
        await withGoogleConsent(app);
        const first = new File([new Uint8Array(100).fill(66)], "CV (Nico)'s é.pdf", { type: 'application/pdf' });
        const second = new File(['png'], 'photo.png', { type: 'image/png' });
        const sending = app.sendEmail('Nico', 'Hello', 'Héllo 👋', [first, second]);
        await settleSend(sending);
        const raw = gmailRaw();
        const boundary = raw.match(/boundary="([^"]+)"/)[1];
        expect(raw).toContain('To: me@example.com\r\nSubject: Hello\r\nMIME-Version: 1.0');
        const parts = raw.split(`--${boundary}`);
        expect(parts).toHaveLength(5);
        expect(parts[4]).toBe('--');
        const [textHead, textBody] = parts[1].split('\r\n\r\n');
        expect(textHead).toContain('Content-Type: text/plain; charset=UTF-8');
        expect(decodePart(textBody.trim())).toBe('Héllo 👋\n----------------------------------------\nMessage sent by Nico (Portfolio)');
        const [fileHead, fileBody] = parts[2].split('\r\n\r\n');
        expect(fileHead).toContain("Content-Type: application/pdf; name*=UTF-8''CV%20%28Nico%29%27s%20%C3%A9.pdf");
        expect(fileHead).toContain("Content-Disposition: attachment; filename*=UTF-8''CV%20%28Nico%29%27s%20%C3%A9.pdf");
        expect(fileBody.trim().split('\r\n').every(line => line.length <= 76)).toBe(true);
        expect(decodePart(fileBody.trim())).toBe('B'.repeat(100));
        const [pngHead, pngBody] = parts[3].split('\r\n\r\n');
        expect(pngHead).toContain("Content-Type: image/png; name*=UTF-8''photo.png");
        expect(decodePart(pngBody.trim())).toBe('png');
        expect($('#callback-form').text()).toBe(app.getMessage('success-generic'));
    });

    test('sends a file without a type, or with a type that is not a plain type/subtype, as application/octet-stream', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body: tennisBody, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true } }) });
        await withGoogleConsent(app);
        let sending = app.sendEmail('Nico', 'Hello', 'Hi', [new File([], 'notes.txt')]);
        await settleSend(sending);
        expect(gmailRaw()).toContain("Content-Type: application/octet-stream; name*=UTF-8''notes.txt");
        window.fetch.mockClear();
        sending = app.sendEmail('Nico', 'Hello', 'Hi', [new File(['x'], 'notes.txt', { type: 'text/plain; charset=x' })]);
        await settleSend(sending);
        expect(gmailRaw()).toContain("Content-Type: application/octet-stream; name*=UTF-8''notes.txt");
    });

    test('offers the mail app when a file cannot be read, without calling Gmail', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body: tennisBody, before: () => routeFetch({ 'gmail/v1': { ok: true } }) });
        const file = pdf();
        file.arrayBuffer = () => Promise.reject(new Error('NotReadableError'));
        await app.sendEmail('Nico', 'Hello', 'Hi', [file]);
        expect(log).toHaveBeenCalledWith(new Error('NotReadableError'));
        expect($('#callback-form').text()).toBe(`${app.getMessage('error-generic')} ${app.getMessage('contact-mailto')}`);
        expect(window.fetch.mock.calls.some(call => String(call[0]).includes('gmail'))).toBe(false);
    });

    test('sends the files of the basket with the message, and leaves them out of the copy of Netlify Forms', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body: tennisBody, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true }, '/en': { ok: true } }) });
        await withGoogleConsent(app);
        app.initPage();
        const pick = fakeFiles(tennisInput());
        await pick([pdf(), pdf(10, 'b.png')]);
        $('form').trigger('submit');
        // The copy of Netlify Forms is posted once the e-mail is sent
        await settle(() => window.fetch.mock.calls.some(([url]) => url === '/en'));
        expect(gmailRaw()).toContain("filename*=UTF-8''CV%20%C3%A9.pdf");
        expect(gmailRaw()).toContain("filename*=UTF-8''b.png");
        const [, options] = window.fetch.mock.calls.find(([url]) => url === '/en');
        expect(Object.fromEntries(new URLSearchParams(options.body))).toEqual({ name: 'Nico', subject: 'Hello', message: 'Hi', 'form-name': 'contactForm' });
    });

    test('sends a plain message when the basket is empty', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body: tennisBody, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true }, '/en': { ok: true } }) });
        await submitContactForm(app);
        expect(gmailRaw()).not.toContain('multipart');
        expect(gmailRaw()).toContain('Subject: Hello\n\nHi');
    });

    test('unlocks a soft skill card only from its padlock to show its experiences, stops the carousel while one is open, and locks it again', () => {
        const card = () => '<div class="soft-card"><button class="soft-card-toggle" aria-expanded="false"><i class="icon-lock"></i></button><div class="soft-card-back" aria-hidden="true" inert></div></div>';
        const app = loadApp({ body: `<div id="soft-skills" class="owl-carousel">${card()}${card()}</div>` });
        app.initFlipCards();
        const autoplay = [];
        $('#soft-skills').on('stop.owl.autoplay play.owl.autoplay', event => autoplay.push(event.type));
        const [team, empathy] = $('.soft-card').toArray().map(element => $(element));
        const state = skill => [skill.hasClass('is-unlocked'), skill.find('.soft-card-toggle').attr('aria-expanded'), skill.find('i').attr('class'), skill.find('.soft-card-back').attr('aria-hidden'), skill.find('.soft-card-back').is('[inert]')];
        team.trigger('click');
        expect(state(team)).toEqual([false, 'false', 'icon-lock', 'true', true]);
        team.find('.soft-card-toggle').trigger('click');
        expect(state(team)).toEqual([true, 'true', 'icon-unlock', 'false', false]);
        expect(state(empathy)).toEqual([false, 'false', 'icon-lock', 'true', true]);
        empathy.find('.soft-card-toggle').trigger('click');
        team.find('.soft-card-toggle').trigger('click');
        expect(state(team)).toEqual([false, 'false', 'icon-lock', 'true', true]);
        empathy.find('.soft-card-toggle').trigger('click');
        expect(autoplay).toEqual(['stop', 'stop', 'stop', 'play']);
    });

    test('turns the certifications card over from its question mark, with the two icons its button names, outside any carousel', () => {
        const app = loadApp({ body: '<div class="stat-card soft-card"><button class="soft-card-toggle" aria-expanded="false" data-icons="icon-question-circle icon-close"><i class="icon-question-circle"></i></button><div class="soft-card-back" aria-hidden="true" inert><img loading="lazy"><a href="/docs/public/TOEIC.pdf">TOEIC</a></div></div>' });
        app.initFlipCards();
        const toggle = $('.soft-card-toggle');
        toggle.trigger('click');
        // Its lazy pictures load as it turns over
        expect($('.soft-card-back img').attr('loading')).toBe('eager');
        expect([$('.soft-card').hasClass('is-unlocked'), toggle.find('i').attr('class'), $('.soft-card-back').is('[inert]')]).toEqual([true, 'icon-close', false]);
        toggle.trigger('click');
        expect([$('.soft-card').hasClass('is-unlocked'), toggle.find('i').attr('class'), $('.soft-card-back').is('[inert]')]).toEqual([false, 'icon-question-circle', true]);
    });

    test('keeps only the items of the group pressed on the back of a counter, and all of them again from its first button, leaving the other cards alone', () => {
        const app = loadApp({ body: '<div class="soft-card-back"><div class="counter-filter"><button data-filter="" aria-pressed="true"></button><button data-filter="europe" aria-pressed="false"></button><button data-filter="africa" aria-pressed="false"></button></div><ul class="counter-flags"><li data-filter="europe"></li><li data-filter="africa"></li><li data-filter="europe africa"></li></ul></div><div class="soft-card-back" id="other"><ul class="counter-list"><li data-filter="cyber"></li></ul></div>' });
        app.initCounterFilters();
        const buttons = $('.counter-filter button');
        const state = () => [buttons.toArray().map(button => button.getAttribute('aria-pressed')), $('.counter-flags li').toArray().map(flag => flag.hidden)];
        buttons.eq(2).trigger('click');
        // An item of two groups shows under both
        expect(state()).toEqual([['false', 'false', 'true'], [true, false, false]]);
        buttons.eq(1).trigger('click');
        expect(state()).toEqual([['false', 'true', 'false'], [false, true, false]]);
        buttons.eq(0).trigger('click');
        expect(state()).toEqual([['true', 'false', 'false'], [false, false, false]]);
        expect($('#other li').prop('hidden')).toBe(false);
    });

    test('keeps only the hard skills of the category pressed, the same elements, in a carousel started again, and all of them from the first button', () => {
        const app = loadApp({ body: '<div id="hard-skills-filter" class="skill-filter" data-target="#hard-skills"><button data-filter="" aria-pressed="true"></button><button data-filter="frontend" aria-pressed="false"></button><button data-filter="backend" aria-pressed="false"></button></div><div id="hard-skills" class="owl-carousel owl-loaded"><div id="html" data-filter="frontend"><img loading="lazy"></div><div id="ts" data-filter="frontend backend"></div><div id="sql" data-filter="backend"></div><div id="agile" data-filter=""></div></div>' });
        app.initSkillFilter();
        const html = document.getElementById('html');
        const destroy = jest.fn();
        $('#hard-skills').on('destroy.owl.carousel', destroy);
        const shown = () => $('#hard-skills').children().toArray().map(item => item.id);
        $('#hard-skills-filter button').eq(2).trigger('click');
        expect(destroy).toHaveBeenCalledTimes(1);
        expect(shown()).toEqual(['ts', 'sql']);
        expect($('#hard-skills-filter button').toArray().map(button => button.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
        expect($.fn.owlCarousel).toHaveBeenCalled();
        $('#hard-skills-filter button').eq(1).trigger('click');
        expect(shown()).toEqual(['html', 'ts']);
        expect($('#html img').attr('loading')).toBe('eager');
        expect(document.getElementById('html')).toBe(html);
        $('#hard-skills-filter button').eq(0).trigger('click');
        expect(shown()).toEqual(['html', 'ts', 'sql', 'agile']);
    });

    test('opens the certificates of a hard skill in a popover from its PDF icon, focuses its first link, and closes it from outside or with Escape', () => {
        const tip = document.createElement('div');
        tip.innerHTML = '<a href="/docs/public/a.pdf">A</a>';
        const popover = { toggle: jest.fn(), hide: jest.fn(), getTipElement: () => tip };
        const app = loadApp({ body: '<div><button class="hard-skill-docs"></button><span class="hard-skill-docs-list" hidden><a href="/docs/public/a.pdf">A</a></span></div><p id="elsewhere"></p>' });
        window.bootstrap.Popover.mockImplementation(() => popover);
        app.initDocPopovers();
        const button = document.querySelector('.hard-skill-docs');
        expect(window.bootstrap.Popover).toHaveBeenCalledWith(button, expect.objectContaining({ html: true, container: 'body', boundary: 'window', trigger: 'manual', content: '<a href="/docs/public/a.pdf">A</a>' }));
        $(button).trigger('click');
        expect(popover.toggle).toHaveBeenCalledTimes(1);
        document.body.appendChild(tip);
        $(button).trigger('shown.bs.popover');
        expect(document.activeElement).toBe(tip.querySelector('a'));
        // A click inside the popover keeps it, a click elsewhere closes it
        $(tip.querySelector('a')).wrap('<div class="popover"></div>').trigger('click');
        expect(popover.hide).not.toHaveBeenCalled();
        $('#elsewhere').trigger('click');
        expect(popover.hide).toHaveBeenCalledTimes(1);
        // Another key does nothing, Escape closes the open popover and gives the focus back to the icon
        $(document).trigger($.Event('keydown', { key: 'a' }));
        expect(popover.hide).toHaveBeenCalledTimes(1);
        $(document).trigger($.Event('keydown', { key: 'Escape' }));
        expect(popover.hide).toHaveBeenCalledTimes(2);
        expect(document.activeElement).toBe(button);
        // Closed, Escape leaves the focus where it is
        tip.remove();
        $('#elsewhere').attr('tabindex', '-1').trigger('focus');
        $(document).trigger($.Event('keydown', { key: 'Escape' }));
        expect(popover.hide).toHaveBeenCalledTimes(2);
        // An empty popover has no link to focus
        tip.innerHTML = '';
        $(button).trigger('shown.bs.popover');
    });

    test('scrolls a mission link to its project card and focuses its Explore button so the card opens, and leaves the other links alone', () => {
        const app = loadApp({ body: '<details class="resume-details"><a id="to-card" href="#esh">ESH</a><a id="to-section" href="#blog-section">Blog</a><a id="to-nothing" href="#nowhere">Nowhere</a></details><div id="esh" class="project ftco-animate"><a class="explore" href="https://example.com">Explore</a></div><section id="blog-section"></section>' });
        const animate = jest.spyOn($.fn, 'animate').mockImplementation(function (props, duration, done) {
            done();
            return this;
        });
        app.initProjectLinks();
        const click = id => {
            const event = $.Event('click');
            $(document.getElementById(id)).trigger(event);
            return event.isDefaultPrevented();
        };
        const pinned = () => document.body.classList.contains('projects-pinned');
        const move = (movementX, movementY) => $(document).trigger($.Event('pointermove', { originalEvent: { movementX, movementY } }));
        expect(click('to-card')).toBe(true);
        expect(animate).toHaveBeenCalledWith({ scrollTop: expect.any(Number) }, 500, expect.any(Function));
        expect(document.activeElement).toBe(document.querySelector('.explore'));
        // The card, still hidden by the scroll reveal, was revealed first so its button could take the focus
        expect(document.getElementById('esh').classList.contains('ftco-animated')).toBe(true);
        // The other cards ignore the pointer left still over them, until it really moves
        expect(pinned()).toBe(true);
        move(0, 0);
        $(document).trigger('pointermove');
        expect(pinned()).toBe(true);
        move(0, 3);
        expect(pinned()).toBe(false);
        // or until the focus leaves the card
        click('to-card');
        move(2, 0);
        expect(pinned()).toBe(false);
        click('to-card');
        $('.explore').trigger('focusout');
        expect(pinned()).toBe(false);
        // A card without an Explore button is still scrolled to
        document.querySelector('.explore').remove();
        expect(click('to-card')).toBe(true);
        expect(animate).toHaveBeenCalledTimes(4);
        // A link to a section or to a missing id keeps its default
        expect(click('to-section')).toBe(false);
        expect(click('to-nothing')).toBe(false);
        expect(animate).toHaveBeenCalledTimes(4);
        animate.mockRestore();
    });

    test('lights the pipeline steps one after the other while on screen, loops back to the first and pauses off screen', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: '<ol class="pipeline"><li class="pipeline-step"></li><li class="pipeline-step"></li><li class="pipeline-step"></li></ol>' });
        app.initPipelineLoop();
        const pipeline = document.querySelector('.pipeline');
        const observer = observerOf(pipeline);
        const lit = () => [...document.querySelectorAll('.pipeline-step')].map(step => step.classList.contains('is-active'));
        expect(lit()).toEqual([true, false, false]);
        // Not moving until it comes into view
        jest.advanceTimersByTime(2400);
        expect(lit()).toEqual([true, false, false]);
        observer.callback([{ isIntersecting: true, target: pipeline }]);
        jest.advanceTimersByTime(1200);
        expect(lit()).toEqual([false, true, false]);
        // A second report of being on screen doesn't start a second loop
        observer.callback([{ isIntersecting: true, target: pipeline }]);
        jest.advanceTimersByTime(2400);
        expect(lit()).toEqual([true, false, false]);
        observer.callback([{ isIntersecting: false, target: pipeline }]);
        jest.advanceTimersByTime(3600);
        expect(lit()).toEqual([true, false, false]);
        observer.callback([{ isIntersecting: true, target: pipeline }]);
        jest.advanceTimersByTime(1200);
        expect(lit()).toEqual([false, true, false]);
    });

    test('lights the branches out of the deploy together, as one stage', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: '<ol class="pipeline"><li class="pipeline-step"></li><li class="pipeline-outputs"><ol class="pipeline-branches"><li class="pipeline-step"></li><li class="pipeline-step"></li></ol></li></ol>' });
        app.initPipelineLoop();
        const pipeline = document.querySelector('.pipeline');
        observerOf(pipeline).callback([{ isIntersecting: true, target: pipeline }]);
        const lit = () => [...document.querySelectorAll('.pipeline-step')].map(step => step.classList.contains('is-active'));
        expect(lit()).toEqual([true, false, false]);
        jest.advanceTimersByTime(1200);
        expect(lit()).toEqual([false, true, true]);
        jest.advanceTimersByTime(1200);
        expect(lit()).toEqual([true, false, false]);
    });

    test('lights the webhook between the CI and CD boxes as a stage of its own', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: '<ol class="pipeline"><li class="pipeline-step"></li><li class="pipeline-link"></li><li class="pipeline-step"></li></ol>' });
        app.initPipelineLoop();
        const pipeline = document.querySelector('.pipeline');
        observerOf(pipeline).callback([{ isIntersecting: true, target: pipeline }]);
        jest.advanceTimersByTime(1200);
        expect(document.querySelector('.pipeline-link').classList.contains('is-active')).toBe(true);
        expect(document.querySelectorAll('.is-active')).toHaveLength(1);
    });

    test('runs one stretch along the line from each lit stage to the next, up to the fork of the branches, which has its own beat', () => {
        jest.useFakeTimers();
        const animate = jest.fn();
        const app = loadApp({ body: '<div class="pipeline-frame"><ol class="pipeline"><li class="pipeline-step"><span class="pipeline-icon"></span></li><li class="pipeline-link"><svg class="pipeline-ecg"><path class="pipeline-ecg-trace"></path></svg></li><li class="pipeline-outputs"><ol class="pipeline-branches"><li class="pipeline-step"><span class="pipeline-icon"></span></li><li class="pipeline-step"></li></ol></li></ol></div>', before: () => { Element.prototype.animate = animate; } });
        app.initPipelineLoop();
        const runners = document.querySelectorAll('.pipeline-frame > .pipeline-runner');
        expect(runners).toHaveLength(1);
        expect(runners[0].getAttribute('aria-hidden')).toBe('true');
        const pipeline = document.querySelector('.pipeline');
        observerOf(pipeline).callback([{ isIntersecting: true, target: pipeline }]);
        // From the circle of the first step to the trace of the webhook, then from the webhook to the fork, then nothing on the branches
        expect(animate).toHaveBeenCalledTimes(1);
        expect(animate.mock.calls[0][0][0].transform).toBe('translate(0px, 0px)');
        expect(animate.mock.calls[0][1]).toEqual({ duration: 1200, easing: 'linear' });
        jest.advanceTimersByTime(1200);
        expect(animate).toHaveBeenCalledTimes(2);
        // Out of the webhook, hidden for the first half while the beat crosses the trace, then seen
        expect(animate.mock.calls[1][0].map(frame => frame.opacity)).toEqual([0, 0, 1, 1]);
        jest.advanceTimersByTime(1200);
        expect(animate).toHaveBeenCalledTimes(2);
        // Seen again from the first stage once the loop comes back to it
        jest.advanceTimersByTime(1200);
        expect(animate).toHaveBeenCalledTimes(3);
        // Back on screen while already running: no second loop and no second stretch
        observerOf(pipeline).callback([{ isIntersecting: true, target: pipeline }]);
        expect(animate).toHaveBeenCalledTimes(3);
        delete Element.prototype.animate;
    });

    test('leaves the pipeline unlit without steps or under reduced motion', () => {
        let app = loadApp();
        expect(() => app.initPipelineLoop()).not.toThrow();
        app = loadApp({ body: '<ol class="pipeline"><li class="pipeline-step"></li></ol>', before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        app.initPipelineLoop();
        expect(document.querySelector('.is-active')).toBeNull();
    });

    test('runs the bingo: the counter stops on the second click, a win on 2713 and a loss otherwise', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: '<button id="bingo-btn" data-stop="Stop">Play</button><span id="bingo-timer"></span>' });
        app.loadBingo();
        $('#bingo-btn').trigger('click');
        expect($('#bingo-btn').text()).toBe('Stop');
        jest.advanceTimersByTime(27130);
        expect($('#bingo-timer').text()).toBe('2713');
        $('#bingo-btn').trigger('click');
        expect($('#bingo-timer').hasClass('victory')).toBe(true);
        expect($('#bingo-btn').text()).toBe('Play');
        $('#bingo-btn').trigger('click');
        expect($('#bingo-timer').hasClass('victory')).toBe(false);
        jest.advanceTimersByTime(10);
        $('#bingo-btn').trigger('click');
        expect($('#bingo-timer').hasClass('defeat')).toBe(true);
    });

    test('stops the bingo on a second click that comes before the first tick, leaving no timer running', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: '<button id="bingo-btn" data-stop="Stop">Play</button><span id="bingo-timer">0</span>' });
        app.loadBingo();
        $('#bingo-btn').trigger('click');
        $('#bingo-btn').trigger('click');
        expect($('#bingo-btn').text()).toBe('Play');
        expect($('#bingo-timer').hasClass('defeat')).toBe(true);
        expect(jest.getTimerCount()).toBe(0);
    });
});

describe('the blog page', () => {
    const navLinks = ['Home', 'About', 'Resume', 'Services', 'Projects', 'Blog'].map(label => `<a class="nav-link">${label}</a>`).join('');
    const blogBody = `<nav id="ftco-navbar">${navLinks}</nav>
        <form class="search-form"><input name="search-input"><span class="icon-search"></span><span class="icon-times"></span></form>
        <ul id="search-suggestions"></ul><p id="search-info"></p>
        <div class="recent-articles" data-recent-months="6"><div class="recent-article"><a class="blog-img" aria-labelledby="recent-article-heading-1"></a><h4 id="recent-article-heading-1">Recent</h4><div class="meta"></div></div></div>
        <div class="tagcloud"><a>old</a></div>
        <div class="sidebar" data-diploma-alt="My diploma"></div>
        <div id="article-shape"><div class="kept">kept</div></div>
        <div class="about-author d-none"></div>`;
    // A whole article page, as the article function serves it: its own skip link, navbar, loader, counter, scroll button, main and footer, and markup the sanitizer must strip
    const articleHtml = `<html><head><meta charset="utf-8"><link rel="stylesheet" href="x.css"><style>p {}</style></head><body>
        <a id="skip-link" href="#ftco-main">Skip</a><nav id="ftco-navbar"></nav><div id="ftco-loader" class="show"></div><span id="ftco-visitor">9</span><button id="back-to-top"></button><section id="consent-banner" hidden></section>
        <main id="ftco-main" tabindex="-1"><article class="article-container"><!-- a comment the search skips --><p>I write HTML and CSS. html!</p>
            <div class="card"><input type="checkbox"><p>More HTML here</p></div>
            <a href="http://evil.example">bad</a><a href="https://ok.example">ok</a><a article-link="mcs">next</a>
            <img id="bad-img" src="java script:alert(1)" onclick="x()"><img id="good-img" src="images/a.png" srcdoc="x">
            <script>window.injected = true;</script><iframe src="x"></iframe><object></object><embed>
        </article></main>
        <footer id="ftco-footer"></footer></body></html>`;

    // Opens the blog page on a URL and lets the article load; standalone runs the onload of js/standalone.js, as the browser would
    async function openBlog({ url = '/en/blog', body = blogBody, article = articleHtml, articles: blogArticles, session, before } = {}) {
        if (session) sessionStorage.setItem('currentHash', session);
        const app = loadApp({ body, url, route: 'blog', articles: blogArticles, before: () => {
            routeFetch({ 'functions/article': article });
            before?.();
        } });
        app.initBlogPage('en');
        scriptFor('js/standalone.js')?.onload?.();
        await flush(20);
        return app;
    }

    test('opens the presentation on a bare /blog, injects the sanitized article, and fills the sidebar', async () => {
        await openBlog();
        expect([...document.querySelectorAll('.nav-link')].map(link => link.getAttribute('href'))).toEqual(['/en#home-section', '/en#about-section', '/en#resume-section', '/en#services-section', '/en#projects-section', '/en#blog-section']);
        expect($('.nav-link').eq(5).hasClass('active')).toBe(true);
        expect(window.fetch).toHaveBeenCalledWith('https://nicoboga.netlify.app/.netlify/functions/article?filename=presentation_en.html');
        expect(sessionStorage.getItem('currentHash')).toBe('presentation');
        expect(window.location.hash).toBe('');
        expect(document.querySelectorAll('link[href="css/standalone.css"]')).toHaveLength(1);
        const shape = $('#article-shape');
        for (const selector of ['#ftco-navbar', '#ftco-footer', '#ftco-loader', '#ftco-visitor', '#skip-link', '#back-to-top', '#consent-banner', 'main', 'script', 'iframe', 'object', 'embed', 'style', 'link', 'meta']) {
            expect(shape.find(selector)).toHaveLength(0);
        }
        expect($('#bad-img').attr('src')).toBeUndefined();
        expect($('#bad-img').attr('onclick')).toBeUndefined();
        expect($('#good-img').attr('src')).toBe('images/a.png');
        expect($('#good-img').attr('srcdoc')).toBeUndefined();
        expect(shape.find('a').map((index, link) => link.getAttribute('href')).get()).toEqual(['/404', 'https://ok.example', '/en/blog#mcs']);
        // The <main> of the article page became a plain div, its article kept
        expect(shape.children('.article-main').children('.article-container')).toHaveLength(1);
        expect(shape.children().last().hasClass('kept')).toBe(true);
        expect(window.injected).toBeUndefined();
        expect(window.initArticle).toHaveBeenCalledWith(false);
        expect($('.about-author').hasClass('d-flex')).toBe(true);
        // One row per recent article, the newest first, each with the picture of its blog card, its title, its date and its own heading id
        const recent = recentTo('presentation');
        const rows = $('.recent-article');
        expect(rows).toHaveLength(recent.length);
        rows.each((index, row) => {
            expect($(row).find('.blog-img').attr('href')).toBe(`/en/blog#${recent[index].slug}`);
            expect($(row).find('.blog-img').attr('aria-labelledby')).toBe(`recent-article-heading-${index + 1}`);
            expect($(row).find('h4').attr('id')).toBe(`recent-article-heading-${index + 1}`);
            expect($(row).find('.blog-img')[0].style.backgroundImage).toBe(`url("images/blog/thumbnails/${recent[index].image}.avif")`);
            expect($(row).find('h4').text()).toBe(recent[index].title);
            expect($(row).find('.meta').text()).toBe(` date ${recent[index].date}`);
            expect($(row).find('.meta i').hasClass('icon-calendar')).toBe(true);
        });
        expect(recent.every(article => article.image)).toBe(true);
        // A plain tag links nowhere, a tag with an address links to it
        const tags = articles.find(article => article.slug === 'presentation').tags.map(tag => (typeof tag === 'string' ? [tag, '#'] : Object.entries(tag)[0]));
        expect($('.tagcloud a').map((index, link) => [[link.textContent, link.getAttribute('href')]]).get()).toEqual(tags);
        const diploma = $('.sidebar img');
        expect(diploma.attr('alt')).toBe('My diploma');
        expect(diploma.attr('width')).toBe('267');
        $('.nav-link').eq(1)[0].click();
        expect(sessionStorage.getItem('currentHash')).toBe('about-section');
    });

    test('loads the stylesheet of the articles when the page only preloads it', async () => {
        await openBlog({ body: `${blogBody}<link rel="preload" href="css/standalone.css" as="style">` });
        expect(document.querySelectorAll('link[rel="stylesheet"][href="css/standalone.css"]')).toHaveLength(1);
    });

    test('opens the article of the remembered slug, keeping the stylesheet and the script already on the page', async () => {
        // A bare article, without the navbar, loader, counter and footer of a whole page
        await openBlog({ session: 'mcs', article: '<article class="article-container"><p>MCS</p></article>', body: `${blogBody}<link rel="stylesheet" href="css/standalone.css"><script src="js/standalone.js"></script>` });
        expect(window.fetch).toHaveBeenCalledWith(expect.stringContaining('filename=mcs_en.html'));
        expect(document.querySelectorAll('link[href="css/standalone.css"]')).toHaveLength(1);
        expect(document.querySelectorAll('script[src="js/standalone.js"]')).toHaveLength(1);
        expect($('#article-shape .article-container').text()).toBe('MCS');
        expect($('.sidebar img')).toHaveLength(0);
        expect($('.recent-article .blog-img').map((index, link) => link.getAttribute('href')).get()).toEqual(recentTo('mcs').map(article => `/en/blog#${article.slug}`));
    });

    test('ignores a remembered section that is not an article, and opens the presentation', async () => {
        await openBlog({ session: 'blog-section' });
        expect(window.fetch).toHaveBeenCalledWith(expect.stringContaining('filename=presentation_en.html'));
    });

    test('drops the Recent Publications box when the open article is the only one or the only recent one, and shows the newest one when none is recent', async () => {
        await openBlog({ articles: articles.filter(article => article.slug === 'presentation') });
        expect($('.recent-articles')).toHaveLength(0);
        cleanUp();
        // The open presentation published today, the other article older than six months: not that older one
        const today = new Date().toISOString().slice(0, 10);
        await openBlog({ articles: articles.filter(article => ['presentation', 'mcs'].includes(article.slug)).map(article => (article.slug === 'presentation' ? { ...article, date: today } : article)) });
        expect($('.recent-articles')).toHaveLength(0);
        cleanUp();
        // Both older than six months: the newest one, mcs
        await openBlog({ articles: articles.filter(article => ['presentation', 'mcs'].includes(article.slug)) });
        expect($('.recent-article')).toHaveLength(1);
        expect($('.recent-article .blog-img').attr('href')).toBe('/en/blog#mcs');
    });

    test('shows the error, centered, for a broken link, an error answer, a missing script or an unknown slug', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const expectError = () => {
            expect($('#article-shape').hasClass('error-message')).toBe(true);
            expect($('#article-shape').text()).toBe(window.i18next.t('error-generic'));
            expect(document.body.classList.contains('article-error')).toBe(true);
            expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
            expect($('.about-author').hasClass('d-flex')).toBe(true);
        };
        await openBlog({ article: "<p>It seems you've hit a broken link or the page has moved</p>" });
        expectError();
        await openBlog({ article: '{"error":"Internal error"}' });
        expectError();
        const app = loadApp({ body: blogBody, url: '/en/blog#mcs', route: 'blog', before: () => routeFetch({ 'functions/article': articleHtml }) });
        app.initBlogPage('en');
        scriptFor('js/standalone.js').onerror();
        await flush(20);
        expectError();
        await openBlog({ url: '/en/blog#unknown', before: () => routeFetch({ 'functions/article': new Error('404') }) });
        expectError();
        expect($('.sidebar')).toHaveLength(0);
        expect(log).toHaveBeenCalled();
    });

    test('shows the error without a fetch when no slug is left at all', async () => {
        await openBlog({ before: () => jest.spyOn(history, 'replaceState').mockImplementation(() => {}) });
        expect(window.fetch).not.toHaveBeenCalled();
        expect($('#article-shape').hasClass('error-message')).toBe(true);
        expect($('.sidebar')).toHaveLength(0);
    });

    test('suggests keywords while typing, and highlights the one picked', async () => {
        jest.useFakeTimers();
        const app = await openBlog();
        const input = $('input[name="search-input"]');
        const suggestions = $('#search-suggestions');
        expect($('.icon-times').css('display')).toBe('none');
        input.val('htm').trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.find('li').map((index, item) => item.textContent).get()).toEqual(['HTML']);
        expect(suggestions.css('display')).not.toBe('none');
        expect($('.icon-times').css('display')).not.toBe('none');
        suggestions.find('li').trigger('mousedown');
        expect(input.val()).toBe('HTML');
        expect($('.article-container mark.highlight')).toHaveLength(3);
        // The cities of config.authorCities in package.json are keywords too
        const [city] = require('../package.json').config.authorCities;
        input.val(city.toLowerCase()).trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.find('li').map((index, item) => item.textContent).get()).toContain(city);
        input.val('zzzz').trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.css('display')).toBe('none');
        input.val('').trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.css('display')).toBe('none');
        expect($('.icon-times').css('display')).toBe('none');
        input.val('css').trigger('input');
        jest.advanceTimersByTime(300);
        input.trigger('blur');
        expect(suggestions.css('display')).toBe('none');
        expect(app.getMessage('search-no-result')).toBeTruthy();
    });

    test('keeps the focus in the search field when the search icon is pressed, so Enter then goes on to the next occurrence', async () => {
        await openBlog();
        const input = $('input[name="search-input"]');
        const marks = () => $('.article-container mark.highlight');
        input.val('html');
        $('.search-form').trigger('submit');
        // The press on the icon doesn't take the focus out of the field
        const press = $.Event('mousedown');
        $('.icon-search').trigger(press);
        expect(press.isDefaultPrevented()).toBe(true);
        input[0].blur();
        $('.icon-search').trigger('click');
        expect(document.activeElement).toBe(input[0]);
        expect(marks().eq(0).hasClass('current-match')).toBe(true);
        input.trigger($.Event('keydown', { key: 'Enter' }));
        expect(marks().eq(1).hasClass('current-match')).toBe(true);
        input.trigger($.Event('keydown', { key: 'Enter' }));
        expect(marks().eq(2).hasClass('current-match')).toBe(true);
    });

    test('counts the occurrences on submit, goes from one to the next with the search icon, and resets', async () => {
        jest.useFakeTimers();
        await openBlog();
        const input = $('input[name="search-input"]');
        const info = $('#search-info');
        const marks = () => $('.article-container mark.highlight');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe('');
        input.val('html');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe('3 occurrences');
        expect($('.icon-search').hasClass('search-help')).toBe(true);
        jest.advanceTimersByTime(2500);
        expect($('.icon-search').hasClass('search-help')).toBe(false);
        $('.icon-search').trigger('click');
        expect(marks().eq(0).hasClass('current-match')).toBe(true);
        $('.icon-search').trigger('click');
        $('.icon-search').trigger('click');
        expect(marks().eq(2).hasClass('current-match')).toBe(true);
        expect($('.card input').prop('checked')).toBe(true);
        expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
        // Enter goes on to the next one, back to the first after the last
        input.trigger($.Event('keydown', { key: 'Enter' }));
        expect(marks().eq(0).hasClass('current-match')).toBe(true);
        input.val('css');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe('1 occurrence');
        input.val('nothing');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe(window.i18next.t('search-no-result'));
        expect(info.hasClass('no-result')).toBe(true);
        // Without occurrences, the search icon submits the form again
        input.val('html');
        $('.icon-search').trigger('click');
        expect(info.text()).toBe('3 occurrences');
        // Every search puts the article back first, its glossary filters built again with none on
        expect(window.initGlossaryFilters).toHaveBeenCalledTimes(4);
        // Any other key puts the article back as it was
        input.trigger($.Event('keydown', { key: 'a' }));
        expect(marks()).toHaveLength(0);
        expect(window.initGlossaryFilters).toHaveBeenCalledTimes(5);
        expect(info.css('display')).toBe('none');
        input.val('html');
        $('.search-form').trigger('submit');
        $('.icon-times').trigger('click');
        expect(input.val()).toBe('');
        expect(marks()).toHaveLength(0);
        expect(info.text()).toBe('');
        expect($('.icon-times').css('display')).toBe('none');
        expect(window.initGlossaryFilters).toHaveBeenCalledTimes(7);
    });

    test('leaves the page alone when the search is reset or run before an article is loaded', async () => {
        const app = loadApp({ body: blogBody, url: '/en/blog', route: 'blog' });
        app.initBlogPage('en');
        app.highlightKeywords(['html']);
        app.scrollToNextHighlight();
        $('.icon-times').trigger('click');
        expect($('#article-shape .kept')).toHaveLength(1);
    });

    test('opens the recent article on a plain click, reloading the page for its hash', async () => {
        jest.useFakeTimers();
        await openBlog();
        jest.spyOn(console, 'error').mockImplementation(() => {});
        const event = $.Event('click');
        $('.recent-article .blog-img').first().trigger(event);
        expect(event.isDefaultPrevented()).toBe(true);
        expect(window.location.hash).toBe(`#${recentTo('presentation')[0].slug}`);
        jest.advanceTimersByTime(150);
    });
});

describe('initPage', () => {
    const pageBody = `<button id="cv-download"></button>
        <button type="button" class="open-mfp" data-target="#contact-window" aria-expanded="false"></button>
        <div id="contact-window" class="mfp" hidden><button type="button" class="mfp-close"></button></div>
        <span class="other-control" aria-controls="contact-window"></span>
        <span class="owl-menu" data-target="#hard-skills"></span><span class="owl-menu" data-target="#soft-skills"></span><div id="hard-skills-filter" class="skill-filter" data-target="#hard-skills"></div><div id="soft-filter" class="skill-filter d-none" data-target="#soft-skills"></div>
        <div id="hard-skills" class="owl-carousel"></div><div id="soft-skills" class="owl-carousel d-none"></div><div id="mad-skills" class="owl-carousel"></div>
        <a href="#" id="empty-link">x</a><input name="search-input">`;

    test('runs the home page on the home route, the blog page on the blog route, and neither elsewhere', () => {
        let app = loadApp({ body: '<span id="ftco-visitor"></span>', route: 'index' });
        app.initPage();
        expect(window.fetch).toHaveBeenCalledWith('/.netlify/functions/visit');
        app = loadApp({ body: '<div id="article-shape"></div>', route: 'blog', url: '/en/blog' });
        app.initPage();
        expect(window.fetch).toHaveBeenCalledWith(expect.stringContaining('functions/article'));
        app = loadApp({ route: 'policy', url: '/en/policy' });
        app.initPage();
        expect(window.fetch).not.toHaveBeenCalled();
        expect(window.loadImages).toHaveBeenCalledWith('.icon.svg', 'icons', 'svg');
        expect(window.initTranslator).toHaveBeenCalled();
    });

    test('shows the CV button as loading for two seconds', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: pageBody, route: 'policy' });
        app.initPage();
        $('#cv-download').trigger('click');
        expect($('#cv-download').hasClass('loading')).toBe(true);
        jest.advanceTimersByTime(2000);
        expect($('#cv-download').hasClass('loading')).toBe(false);
    });

    test('opens and closes the contact window with its button, and with its close button', () => {
        const app = loadApp({ body: pageBody, route: 'policy' });
        app.initPage();
        const opener = $('.open-mfp');
        opener.trigger('click');
        expect($('#contact-window').prop('hidden')).toBe(false);
        expect(opener.attr('aria-expanded')).toBe('true');
        opener.trigger('click');
        expect($('#contact-window').prop('hidden')).toBe(true);
        expect(opener.attr('aria-expanded')).toBe('false');
        opener.trigger('click');
        expect($('#contact-window').prop('hidden')).toBe(false);
        $('.mfp-close').trigger('click');
        expect($('#contact-window').prop('hidden')).toBe(true);
        expect($('[aria-controls="contact-window"]').attr('aria-expanded')).toBe('false');
    });

    test('switches the skills carousels, starting one the first time it is shown', () => {
        const app = loadApp({ body: pageBody, route: 'policy' });
        app.initPage();
        app.initCarousel('#hard-skills');
        $.fn.owlCarousel.mockClear();
        const refresh = jest.fn();
        $('#soft-skills').on('refresh.owl.carousel', refresh);
        $('.owl-menu').eq(1).trigger('click');
        expect($.fn.owlCarousel).toHaveBeenCalledTimes(1);
        expect($('#soft-skills').hasClass('d-none')).toBe(false);
        expect(refresh).toHaveBeenCalled();
        expect($('#hard-skills').hasClass('d-none')).toBe(true);
        expect($('#hard-skills').hasClass('active')).toBe(false);
        expect($('#mad-skills').hasClass('d-none')).toBe(true);
        // The filter of the hard skills hides with them and comes back with them
        expect($('#hard-skills-filter').hasClass('d-none')).toBe(true);
        expect($('#soft-filter').hasClass('d-none')).toBe(false);
        $('.owl-menu').eq(0).trigger('click');
        expect($('#hard-skills-filter').hasClass('d-none')).toBe(false);
        expect($.fn.owlCarousel).toHaveBeenCalledTimes(1);
        expect($('.owl-menu').eq(0).hasClass('active')).toBe(true);
        expect($('.owl-menu').eq(1).hasClass('active')).toBe(false);
    });

    test('shows a spinner on a skills carousel for 400ms at least once asked for, and until the pictures of its shown cards have loaded or failed, loading all its pictures', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: pageBody, route: 'policy' });
        app.initPage();
        // The cards owl shows: two pictures on their way, one already there, one card out of sight
        $('#soft-skills').html('<div class="owl-item active"><img id="first" loading="lazy"></div><div class="owl-item active"><img id="second" loading="lazy"></div><div class="owl-item active"><img id="ready"></div><div class="owl-item"><img id="hidden" loading="lazy"></div>');
        const loaded = (id, complete) => Object.defineProperty(document.getElementById(id), 'complete', { value: complete, configurable: true });
        const arrives = (id, type) => { loaded(id, true); document.getElementById(id).dispatchEvent(new Event(type)); };
        for (const id of ['first', 'second', 'hidden']) loaded(id, false);
        loaded('ready', true);
        $('.owl-menu').eq(1).trigger('click');
        expect($('#soft-skills').hasClass('is-loading')).toBe(true);
        expect($('#soft-skills img').toArray().every(img => img.getAttribute('loading') === 'eager')).toBe(true);
        // Started twice (the first start of the carousel, then its showing), the spinner still waits for the last picture
        arrives('first', 'load');
        expect($('#soft-skills').hasClass('is-loading')).toBe(true);
        arrives('second', 'error');
        // Every picture is there before the 400ms, the spinner stays until they are over
        expect($('#soft-skills').hasClass('is-loading')).toBe(true);
        jest.advanceTimersByTime(400);
        expect($('#soft-skills').hasClass('is-loading')).toBe(false);
        // Shown again with every picture in the cache, the spinner still shows for 400ms
        $('.owl-menu').eq(0).trigger('click');
        jest.advanceTimersByTime(400);
        $('.owl-menu').eq(1).trigger('click');
        expect($('#soft-skills').hasClass('is-loading')).toBe(true);
        jest.advanceTimersByTime(399);
        expect($('#soft-skills').hasClass('is-loading')).toBe(true);
        jest.advanceTimersByTime(1);
        expect($('#soft-skills').hasClass('is-loading')).toBe(false);
        // A slide with every picture there shows no spinner; one bringing in a card whose picture is missing shows it until it arrives
        $('#soft-skills').trigger('translated.owl.carousel');
        expect($('#soft-skills').hasClass('is-loading')).toBe(false);
        $('#soft-skills .owl-item').removeClass('active').last().addClass('active');
        $('#soft-skills').trigger('translated.owl.carousel');
        expect($('#soft-skills').hasClass('is-loading')).toBe(true);
        arrives('hidden', 'load');
        expect($('#soft-skills').hasClass('is-loading')).toBe(false);
    });

    test('keeps the empty links in place, and turns Ctrl+F or Cmd+F into the article search', () => {
        jest.useFakeTimers();
        const app = loadApp({ body: pageBody, route: 'policy' });
        app.initPage();
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        document.getElementById('empty-link').dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
        const search = $('input[name="search-input"]');
        $(document).trigger($.Event('keydown', { key: 'g', ctrlKey: true }));
        expect(search.hasClass('highlight-flash')).toBe(false);
        const find = $.Event('keydown', { key: 'F', ctrlKey: true });
        $(document).trigger(find);
        expect(find.isDefaultPrevented()).toBe(true);
        expect(search.hasClass('highlight-flash')).toBe(true);
        expect(document.activeElement).toBe(search[0]);
        jest.advanceTimersByTime(1000);
        expect(search.hasClass('highlight-flash')).toBe(false);
        $(document).trigger($.Event('keydown', { key: 'f', metaKey: true }));
        expect(search.hasClass('highlight-flash')).toBe(true);
        $(document).trigger($.Event('keydown', { key: 'f' }));
    });
});

describe('the contact form', () => {
    const body = '<form name="contactForm"><button type="submit" disabled>Send</button></form><p id="callback-form"></p>';
    // The message the Gmail API received, decoded from its URL-safe base64
    const sentMessage = () => {
        const raw = JSON.parse(window.fetch.mock.calls.find(call => String(call[0]).includes('gmail'))[1].body).raw;
        return atob(raw.replaceAll('-', '+').replaceAll('_', '/'));
    };

    test('initializes the Gmail API client once the Google API script has loaded', () => {
        const app = loadApp();
        window.gapi = { load: jest.fn((name, callback) => callback()), client: { init: jest.fn(() => Promise.resolve()) } };
        app.gapiLoaded();
        expect(window.gapi.load).toHaveBeenCalledWith('client', expect.any(Function));
        expect(window.gapi.client.init).toHaveBeenCalledWith({ discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest'] });
    });

    test('creates the OAuth token client with the client id of the env function, whose callback throws a refusal', async () => {
        const app = loadApp({ before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'client-id' } }) });
        window.google = { accounts: { oauth2: { initTokenClient: jest.fn(config => ({ config })) } } };
        app.gisLoaded();
        await flush();
        const [config] = window.google.accounts.oauth2.initTokenClient.mock.calls[0];
        expect(config.client_id).toBe('client-id');
        expect(config.scope).toBe('https://www.googleapis.com/auth/gmail.send');
        expect(config.include_granted_scopes).toBe(false);
        expect(() => config.callback({ access_token: 't' })).not.toThrow();
        expect(() => config.callback({ error: 'access_denied' })).toThrow();
    });

    test('logs a token client that could not be created', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ before: () => routeFetch({ 'functions/env': new Error('down') }) });
        app.gisLoaded();
        await flush();
        expect(log).toHaveBeenCalledWith(new Error('down'));
    });

    test('creates no token client and logs it when the env function has no client id', async () => {
        const log = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const app = loadApp({ before: () => routeFetch({ 'functions/env': {} }) });
        window.google = { accounts: { oauth2: { initTokenClient: jest.fn() } } };
        app.gisLoaded();
        await flush();
        expect(window.google.accounts.oauth2.initTokenClient).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledWith('ENV_CLIENT_ID missing from the env function');
    });

    test('sends the message with the token of the consent, without line breaks in the headers, and forgets everything on https', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true } }) });
        const client = await withGoogleConsent(app);
        sessionStorage.setItem('currentHash', 'contact-section');
        const sending = app.sendEmail('Nico\r\nBcc: x', 'Hello\nthere', 'Hi');
        await jest.advanceTimersByTimeAsync(3000);
        await sending;
        const [url, init] = window.fetch.mock.calls.find(call => String(call[0]).includes('gmail'));
        expect(url).toBe('https://www.googleapis.com/gmail/v1/users/me/messages/send');
        expect(init.headers.Authorization).toBe('Bearer t');
        const message = sentMessage();
        expect(message).toContain('To: me@example.com');
        expect(message).toContain('Subject: Hello there');
        expect(message).toContain('Message sent by Nico Bcc: x (Portfolio)');
        expect(JSON.parse(init.body).raw).not.toMatch(/[=+/]/);
        expect($('#callback-form').text()).toBe(app.getMessage('success-generic'));
        expect(sessionStorage.length).toBe(0);
        // The next message asks for consent again
        const next = app.sendEmail('Nico', 'Hello', 'Hi');
        await jest.advanceTimersByTimeAsync(3000);
        await next;
        expect(client.requestAccessToken).toHaveBeenCalledTimes(2);
    });

    test('shows the error when Gmail refuses the message or cannot be reached', async () => {
        jest.useFakeTimers();
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        let app = loadApp({ body, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: false } }) });
        await withGoogleConsent(app);
        let sending = app.sendEmail('Nico', 'Hello', 'Hi');
        await jest.advanceTimersByTimeAsync(3000);
        await sending;
        expect($('#callback-form').text()).toBe(`${app.getMessage('error-generic')} ${app.getMessage('contact-mailto')}`);
        expect(log).not.toHaveBeenCalled();
        app = loadApp({ body, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': new Error('offline') }) });
        await withGoogleConsent(app);
        sending = app.sendEmail('Nico', 'Hello', 'Hi');
        await jest.advanceTimersByTimeAsync(3000);
        await sending;
        expect(log).toHaveBeenCalledWith(new Error('offline'));
        expect($('#callback-form').text()).toBe(`${app.getMessage('error-generic')} ${app.getMessage('contact-mailto')}`);
    });

    test('offers the mail app, with the subject and the message filled in, when the send fails', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body });
        await app.sendEmail('Nico', 'Hello\nthere & you', 'Hi?\nBye');
        expect(log).toHaveBeenCalled();
        const link = $('#callback-form a');
        expect(link.text()).toBe(app.getMessage('contact-mailto'));
        expect(link.attr('href')).toBe('mailto:me@example.com?subject=Hello%20there%20%26%20you&body=Hi%3F%0ABye');
    });

    test('shows the error when there is no token and the token client was never created', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body });
        await app.sendEmail('Nico', 'Hello', 'Hi');
        expect(log).toHaveBeenCalledWith(expect.any(TypeError));
        expect($('#callback-form').text()).toBe(`${app.getMessage('error-generic')} ${app.getMessage('contact-mailto')}`);
    });

    test('asks for consent, checks for the token every 3 seconds, and sends once it is given', async () => {
        jest.useFakeTimers();
        const app = loadApp({ body, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' }, 'gmail/v1': { ok: true } }) });
        const client = await withGoogleConsent(app, 2);
        const sending = app.sendEmail('Nico', 'Hello', 'Hi');
        expect(client.requestAccessToken).toHaveBeenCalledWith({ prompt: 'consent' });
        await jest.advanceTimersByTimeAsync(9000);
        await sending;
        expect(window.gapi.client.getToken).toHaveBeenCalledTimes(3);
        expect($('#callback-form').text()).toBe(app.getMessage('success-generic'));
    });

    test('gives up after 2 minutes without consent', async () => {
        jest.useFakeTimers();
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const app = loadApp({ body, before: () => routeFetch({ 'functions/env': { ENV_CLIENT_ID: 'id' } }) });
        await withGoogleConsent(app, Infinity);
        const sending = app.sendEmail('Nico', 'Hello', 'Hi');
        await jest.advanceTimersByTimeAsync(120000);
        await sending;
        expect(window.gapi.client.getToken).toHaveBeenCalledTimes(40);
        expect(log).toHaveBeenCalledWith(new Error('Consent not given within 120 seconds'));
        expect($('#callback-form').text()).toBe(`${app.getMessage('error-generic')} ${app.getMessage('contact-mailto')}`);
    });

    test('enables the send button once the reCAPTCHA is solved', () => {
        const app = loadApp({ body });
        window.grecaptcha = { getResponse: jest.fn(() => '') };
        app.enableSubmitForm();
        expect($('button').prop('disabled')).toBe(true);
        window.grecaptcha.getResponse.mockReturnValue('solved');
        app.enableSubmitForm();
        expect($('button').prop('disabled')).toBe(false);
    });

    test('renders the reCAPTCHA with the site key of the env function, and logs a failure', async () => {
        let app = loadApp({ body, before: () => routeFetch({ 'functions/env': { SITE_RECAPTCHA_KEY: 'site-key' } }) });
        window.grecaptcha = { render: jest.fn() };
        app.initCaptcha();
        await flush();
        expect(window.grecaptcha.render).toHaveBeenCalledWith('captcha-check', { sitekey: 'site-key', callback: app.enableSubmitForm });
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        app = loadApp({ body, before: () => routeFetch({ 'functions/env': new Error('down') }) });
        app.initCaptcha();
        await flush();
        expect(log).toHaveBeenCalledWith(new Error('down'));
    });

    test('renders no reCAPTCHA and logs it when the env function has no site key', async () => {
        const log = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const app = loadApp({ body, before: () => routeFetch({ 'functions/env': {} }) });
        window.grecaptcha = { render: jest.fn() };
        app.initCaptcha();
        await flush();
        expect(window.grecaptcha.render).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledWith('SITE_RECAPTCHA_KEY missing from the env function');
    });
});

describe('the contact form validation', () => {
    const messages = require('../_data/messages.json');
    // The three fields of _includes/index-contact.html, with their limits and their error paragraphs
    const fields = '<input id="contact-name" name="name" minlength="2" maxlength="100" data-validate><p id="contact-name-error" hidden></p>'
        + '<input id="contact-subject" name="subject" minlength="3" maxlength="150" data-validate><p id="contact-subject-error" hidden></p>'
        + '<textarea id="contact-message" name="message" minlength="10" maxlength="5000" data-validate></textarea><p id="contact-message-error" hidden></p>';
    const body = `<form name="contactForm" novalidate>${fields}<button type="submit">Send</button></form><p id="callback-form"></p>`;
    const field = id => document.getElementById(`contact-${id}`);
    const error = id => document.getElementById(`contact-${id}-error`);
    const fill = (name, subject, message) => {
        field('name').value = name;
        field('subject').value = subject;
        field('message').value = message;
    };

    test('refuses an empty field and a field of spaces only, under each field, and focuses the first one', () => {
        const app = loadApp({ body });
        fill('', '   ', 'A message long enough');
        expect(app.validateContactForm(document.querySelector('form'))).toBe(false);
        expect(error('name').hidden).toBe(false);
        expect(error('name').textContent).toBe(messages['form-required'].en);
        expect(error('subject').textContent).toBe(messages['form-required'].en);
        expect(field('name').getAttribute('aria-invalid')).toBe('true');
        expect(error('message').hidden).toBe(true);
        expect(field('message').getAttribute('aria-invalid')).toBe('false');
        expect(document.activeElement).toBe(field('name'));
    });

    test('refuses a value under its minlength or over its maxlength once trimmed, with the limit in the message', () => {
        const app = loadApp({ body });
        fill(' N ', 'Hello', 'x'.repeat(5001));
        expect(app.validateContactForm(document.querySelector('form'))).toBe(false);
        expect(error('name').textContent).toBe(messages['form-too-short'].en.replace('{min}', 2));
        expect(error('message').textContent).toBe(messages['form-too-long'].en.replace('{max}', 5000));
        expect(error('subject').hidden).toBe(true);
    });

    test('accepts any length when the field has no limits', () => {
        const app = loadApp({ body: '<form><input id="contact-free" data-validate><p id="contact-free-error" hidden></p></form>' });
        document.getElementById('contact-free').value = 'x';
        expect(app.validateContactForm(document.querySelector('form'))).toBe(true);
    });

    test('sends nothing while a field is refused, and goes on to the send once they are all valid', async () => {
        const app = loadApp({ body });
        jest.spyOn(console, 'error').mockImplementation(() => {});
        app.initIndexPage('en');
        fill('', '', '');
        $('form').trigger('submit');
        await flush();
        expect(document.activeElement).toBe(field('name'));
        expect(error('message').hidden).toBe(false);
        // Without the token client of Google, a send that starts shows its error under the form
        expect(document.getElementById('callback-form').textContent).toBe('');
        fill('Nico', 'Hello', 'A message long enough');
        $('form').trigger('submit');
        await flush();
        expect(document.getElementById('callback-form').textContent).not.toBe('');
    });

    test('checks a field the visitor leaves with something typed, not an untouched one, then at each key until it is fixed', () => {
        const app = loadApp({ body });
        app.initIndexPage('en');
        $(field('subject')).trigger('focusout');
        expect(error('subject').hidden).toBe(true);
        field('subject').value = 'Hi';
        $(field('subject')).trigger('focusout');
        expect(error('subject').hidden).toBe(false);
        field('subject').value = '';
        $(field('subject')).trigger('focusout');
        expect(error('subject').textContent).toBe(messages['form-required'].en);
        field('subject').value = 'Hello';
        $(field('subject')).trigger('input');
        expect(error('subject').hidden).toBe(true);
        expect(field('subject').getAttribute('aria-invalid')).toBe('false');
        field('subject').value = 'H';
        $(field('subject')).trigger('input');
        expect(error('subject').hidden).toBe(true);
    });
});

describe('the counters following the mouse', () => {
    const card = () => document.querySelector('.stat-card');
    const body = '<section id="counter-section"><div class="stat-card"></div></section>';

    test('lean towards the pointer once a frame, and straighten when it leaves', () => {
        const app = loadApp({ body, before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        window.requestAnimationFrame = jest.fn(callback => { callback(); return 7; });
        window.cancelAnimationFrame = jest.fn();
        app.initCounterTilt();
        jest.spyOn(card(), 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 200, height: 100 });
        $(card()).trigger($.Event('mousemove', { clientX: 300, clientY: 50 }));
        expect(card().style.getPropertyValue('--tilt-x')).toBe('8.0deg');
        expect(card().style.getPropertyValue('--tilt-y')).toBe('8.0deg');
        $(card()).trigger($.Event('mousemove', { clientX: 200, clientY: 150 }));
        expect(window.cancelAnimationFrame).toHaveBeenLastCalledWith(7);
        expect(card().style.getPropertyValue('--tilt-x')).toBe('-8.0deg');
        expect(card().style.getPropertyValue('--tilt-y')).toBe('0.0deg');
        $(card()).trigger('mouseleave');
        expect(card().style.getPropertyValue('--tilt-x')).toBe('');
        expect(card().style.getPropertyValue('--tilt-y')).toBe('');
    });

    test('stay still on touch screens and for visitors who ask for less motion', () => {
        const app = loadApp({ body });
        app.initCounterTilt();
        $(card()).trigger($.Event('mousemove', { clientX: 300, clientY: 50 }));
        expect(window.requestAnimationFrame).not.toHaveBeenCalled();
        expect(card().style.getPropertyValue('--tilt-x')).toBe('');
    });
});

describe('the menu with an alt label', () => {
    const body = '<div id="ftco-nav"><ul class="navbar-nav"><li class="nav-item"><a class="nav-link has-alt"><span>Projects</span><span class="nav-alt" aria-hidden="true">Skills</span></a></li></ul></div>';
    const menu = () => $('#ftco-nav');

    test('swaps its labels every 3 seconds, and waits while the pointer or the keyboard is on the menu', () => {
        jest.useFakeTimers();
        const app = loadApp({ body, before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        app.initNavAlt();
        expect(menu().hasClass('show-alt')).toBe(false);
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(true);
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(false);
        menu().trigger('mouseenter');
        jest.advanceTimersByTime(6000);
        expect(menu().hasClass('show-alt')).toBe(false);
        menu().trigger('mouseleave');
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(true);
        menu().trigger('focusin');
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(true);
        menu().trigger('focusout');
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(false);
    });

    test('drops the alt label whose section is not on the page, as the skills carousel in a mobile build, and keeps the one whose section is', () => {
        jest.useFakeTimers();
        const withTarget = body.replace('class="nav-link has-alt"', 'class="nav-link has-alt" data-alt-target="#carousel-section"');
        let app = loadApp({ body: withTarget, before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        app.initNavAlt();
        expect($('.nav-link').hasClass('has-alt')).toBe(false);
        expect($('.nav-link').text()).toBe('Projects');
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(false);
        cleanUp();
        jest.useFakeTimers();
        app = loadApp({ body: `${withTarget}<section id="carousel-section"></section>`, before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        app.initNavAlt();
        expect($('.nav-link').hasClass('has-alt')).toBe(true);
        jest.advanceTimersByTime(3000);
        expect(menu().hasClass('show-alt')).toBe(true);
    });

    test('keeps its own label for visitors who ask for less motion, and does nothing without an alt label', () => {
        jest.useFakeTimers();
        let app = loadApp({ body });
        app.initNavAlt();
        jest.advanceTimersByTime(6000);
        expect(menu().hasClass('show-alt')).toBe(false);
        cleanUp();
        app = loadApp({ body: '<div id="ftco-nav"></div>', before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        app.initNavAlt();
        expect(window.matchMedia).not.toHaveBeenCalledWith('(prefers-reduced-motion: no-preference)');
    });
});

describe('the sparks following the mouse', () => {
    const layer = () => document.getElementById('cursor-sparks');
    // A 2D context that records the strokes it is asked for, since jsdom draws nothing
    const fakeContext = () => ({ setTransform: jest.fn(), clearRect: jest.fn(), beginPath: jest.fn(), moveTo: jest.fn(), lineTo: jest.fn(), stroke: jest.fn() });

    test('moves a halo with the pointer and drops a sharp spark every 50px it travels, that drifts and fades out frame by frame, and fades out when the pointer leaves the window', () => {
        const context = fakeContext();
        const app = loadApp({ before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
        document.documentElement.style.setProperty('--yellow', ' #ffc107');
        document.documentElement.style.setProperty('--orange', '#fd7e14');
        window.devicePixelRatio = 2;
        // Each frame runs when the test calls frame(), like the browser between two paints
        let pending = null;
        window.requestAnimationFrame = jest.fn(callback => { pending = callback; return 5; });
        const frame = () => { const callback = pending; pending = null; callback(); };
        app.initCursorSparks();
        const canvas = layer().querySelector('canvas');
        expect(layer().getAttribute('aria-hidden')).toBe('true');
        expect([...layer().children].map(child => child.className || child.tagName)).toEqual(['cursor-halo', 'CANVAS']);
        expect([canvas.width, canvas.height]).toEqual([window.innerWidth * 2, window.innerHeight * 2]);
        expect(context.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0);
        window.devicePixelRatio = undefined;
        $(window).trigger('resize');
        expect(context.setTransform).toHaveBeenLastCalledWith(1, 0, 0, 1, 0, 0);
        $(document).trigger($.Event('mousemove', { clientX: 120, clientY: 80 }));
        expect(layer().style.getPropertyValue('--x')).toBe('120px');
        expect(layer().style.getPropertyValue('--y')).toBe('80px');
        expect(layer().classList.contains('is-visible')).toBe(true);
        // A move of less than 50px moves the halo but drops no spark; a longer one drops the next, and asks for no other frame while one is waiting
        $(document).trigger($.Event('mousemove', { clientX: 130, clientY: 90 }));
        expect(layer().style.getPropertyValue('--x')).toBe('130px');
        $(document).trigger($.Event('mousemove', { clientX: 180, clientY: 80 }));
        expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
        frame();
        expect(context.stroke).toHaveBeenCalledTimes(2);
        expect(context.lineWidth).toBe(1.5);
        expect(context.strokeStyle).toBe('#fd7e14');
        expect(context.globalAlpha).toBeCloseTo(0.768);
        // The first spark leaves the tip of the pointer to the right, at the slowest speed
        expect(context.moveTo).toHaveBeenNthCalledWith(1, 120.6, 80);
        // Every spark is gone after 24 frames, and the frames stop
        for (let frames = 0; frames < 40; frames++) if (pending) frame();
        expect(pending).toBeNull();
        expect(context.stroke).toHaveBeenCalledTimes(2 * 24);
        // The oldest sparks are dropped past 8
        for (let moves = 1; moves <= 12; moves++) $(document).trigger($.Event('mousemove', { clientX: moves * 60, clientY: 10 }));
        context.stroke.mockClear();
        frame();
        expect(context.stroke).toHaveBeenCalledTimes(8);
        $(document).trigger($.Event('mouseout', { relatedTarget: document.body }));
        expect(layer().classList.contains('is-visible')).toBe(true);
        $(document).trigger($.Event('mouseout', { relatedTarget: null }));
        expect(layer().classList.contains('is-visible')).toBe(false);
    });

    test('is left out on touch screens, for visitors who ask for less motion and without a 2D canvas', () => {
        let app = loadApp();
        app.initCursorSparks();
        expect(layer()).toBeNull();
        app = loadApp({ before: () => { window.matchMedia = jest.fn(() => ({ matches: true })); } });
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
        app.initCursorSparks();
        expect(layer()).toBeNull();
    });
});

describe('the modes a link turns on', () => {
    const { messages } = require('../tests/jest/fixture.cjs');
    const banner = () => document.getElementById('mode-banner');

    test('turns on the mode of a link with mode=<name>, takes the marker out of the address and shows its banner until it is closed, or until a new link with the marker', () => {
        const app = loadApp({ url: '/en/blog?mode=first&x=1#mcs' });
        app.initMode();
        expect(window.location.pathname + window.location.search + window.location.hash).toBe('/en/blog?x=1#mcs');
        expect(document.body.classList.contains('first-mode')).toBe(true);
        expect(banner().dataset.mode).toBe('first');
        expect(banner().getAttribute('role')).toBe('status');
        expect(banner().querySelector('span').textContent).toBe(messages['welcome-banner'].en);
        expect(banner().querySelector('button').getAttribute('aria-label')).toBe(messages['mode-banner-close'].en);
        banner().querySelector('button').click();
        expect(banner()).toBeNull();
        expect(localStorage.getItem('modeBanner')).toBe('closed');
        // The next page keeps the mode but not the closed banner
        const next = loadApp({ url: '/en' });
        next.initMode();
        expect(document.body.classList.contains('first-mode')).toBe(true);
        expect(banner()).toBeNull();
        // A new link with the marker brings the banner back, and an address with the marker alone ends clean
        const again = loadApp({ url: '/en?mode=first' });
        again.initMode();
        expect(window.location.search).toBe('');
        expect(localStorage.getItem('modeBanner')).toBeNull();
        expect(banner().querySelector('span').textContent).toBe(messages['welcome-banner'].en);
    });

    test('turns on the default mode, first, for a marker without a name', () => {
        for (const url of ['/en?mode', '/en?mode=']) {
            localStorage.clear();
            const app = loadApp({ url });
            app.initMode();
            expect(window.location.search).toBe('');
            expect(localStorage.getItem('mode')).toBe('first');
            expect(document.body.classList.contains('first-mode')).toBe(true);
        }
    });

    test('ignores a name that is no mode, and a mode kept that the site no longer has, taking the marker out all the same', () => {
        let app = loadApp({ url: '/en?mode=unknown&x=1' });
        app.initMode();
        expect(window.location.search).toBe('?x=1');
        expect(localStorage.getItem('mode')).toBeNull();
        expect(document.body.className).toBe('');
        expect(banner()).toBeNull();
        // A known mode kept stays when the next link names an unknown one
        localStorage.setItem('mode', 'first');
        app = loadApp({ url: '/en?mode=unknown' });
        app.initMode();
        expect(localStorage.getItem('mode')).toBe('first');
        expect(document.body.classList.contains('first-mode')).toBe(true);
        localStorage.setItem('mode', 'retired');
        app = loadApp({ url: '/en' });
        app.initMode();
        expect(document.body.className).toBe('');
        expect(banner()).toBeNull();
    });

    test('stays off for the other visitors, and when the storage is blocked', () => {
        let app = loadApp({ url: '/en' });
        app.initMode();
        expect(document.body.classList.contains('first-mode')).toBe(false);
        expect(banner()).toBeNull();
        app = loadApp({ url: '/en?mode=first' });
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        app.initMode();
        expect(document.body.classList.contains('first-mode')).toBe(false);
    });

    test('still closes the banner when the storage refuses to remember it', () => {
        localStorage.setItem('mode', 'first');
        const app = loadApp({ url: '/fr' });
        app.initMode();
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        banner().querySelector('button').click();
        expect(banner()).toBeNull();
    });
});

describe('the book of my path', () => {
    // A cover, four pages and a back cover on three leaves, as _includes/index-about.html renders them
    const face = (side, content) => `<div class="book-face book-${side}">${content}</div>`;
    const bookBody = `<section class="book-wrap">
        <div id="book" class="book" data-state="closed">
            <div class="book-leaf">${face('front', '<button type="button" class="book-open">Open</button>')}${face('back', '<p>Page 1</p>')}</div>
            <div class="book-leaf">${face('front', '<p>Page 2</p>')}${face('back', '<p>Page 3</p>')}</div>
            <div class="book-leaf">${face('front', '<p>Page 4</p>')}${face('back', '<p>The end</p>')}</div>
        </div>
        <div class="book-controls">
            <button type="button" class="book-first">First</button>
            <button type="button" class="book-prev">Previous</button>
            <p class="book-status" data-cover="Cover" data-back="Back cover" data-pages="Pages {from} and {to} of {total}" data-total="4"></p>
            <button type="button" class="book-next">Next</button>
        </div>
    </section>`;
    const book = () => document.getElementById('book');
    const leaves = () => [...document.querySelectorAll('.book-leaf')];
    const status = () => document.querySelector('.book-status').textContent;
    const shown = () => [...document.querySelectorAll('.book-face')].filter(element => !element.inert).map(element => element.textContent);
    const key = name => document.querySelector('.book-wrap').dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));

    test('does nothing on a page without the book', () => {
        const app = loadApp();
        expect(() => app.initBook()).not.toThrow();
    });

    test('starts closed on the cover, the other faces hidden from screen readers and the keyboard', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        expect(book().dataset.state).toBe('closed');
        expect(status()).toBe('Cover');
        expect(shown()).toEqual(['Open']);
        expect(document.querySelector('.book-back').getAttribute('aria-hidden')).toBe('true');
        expect(document.querySelector('.book-front').getAttribute('aria-hidden')).toBe('false');
        expect(document.querySelector('.book-first').disabled).toBe(true);
        expect(document.querySelector('.book-prev').disabled).toBe(true);
        expect(document.querySelector('.book-next').disabled).toBe(false);
        expect(leaves().map(leaf => leaf.style.zIndex)).toEqual(['3', '2', '1']);
    });

    test('opens on the first two pages, the cover leaf turned on top of the left pile, and the focus on the next button', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        document.querySelector('.book-open').click();
        expect(book().dataset.state).toBe('open');
        expect(status()).toBe('Pages 1 and 2 of 4');
        expect(shown()).toEqual(['Page 1', 'Page 2']);
        expect(leaves().map(leaf => leaf.classList.contains('turned'))).toEqual([true, false, false]);
        expect(leaves().map(leaf => leaf.style.zIndex)).toEqual(['1', '2', '1']);
        expect(document.activeElement).toBe(document.querySelector('.book-next'));
        expect(document.querySelector('.book-prev').disabled).toBe(false);
    });

    test('turns with the buttons and the arrow keys up to the back cover and back, never past either end', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        document.querySelector('.book-next').click();
        document.querySelector('.book-next').click();
        expect(status()).toBe('Pages 3 and 4 of 4');
        key('ArrowRight');
        expect(book().dataset.state).toBe('end');
        expect(status()).toBe('Back cover');
        expect(shown()).toEqual(['The end']);
        expect(document.querySelector('.book-next').disabled).toBe(true);
        key('ArrowRight');
        expect(status()).toBe('Back cover');
        key('ArrowLeft');
        expect(status()).toBe('Pages 3 and 4 of 4');
        key('Enter');
        expect(status()).toBe('Pages 3 and 4 of 4');
        document.querySelector('.book-prev').click();
        key('ArrowLeft');
        key('ArrowLeft');
        expect(status()).toBe('Cover');
    });

    test('goes back to the cover from any page with its button or the Home key, the focus moving to the next button', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        document.querySelector('.book-next').click();
        document.querySelector('.book-next').click();
        expect(document.querySelector('.book-first').disabled).toBe(false);
        document.querySelector('.book-first').click();
        expect(status()).toBe('Cover');
        expect(book().dataset.state).toBe('closed');
        expect(document.querySelector('.book-first').disabled).toBe(true);
        expect(document.activeElement).toBe(document.querySelector('.book-next'));
        key('ArrowRight');
        key('ArrowRight');
        key('Home');
        expect(status()).toBe('Cover');
    });

    // A press of a finger (or a mouse) at a point, then its release at another
    const swipe = (from, to, pointerType = 'touch') => {
        book().dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientX: from[0], clientY: from[1], bubbles: true }), { pointerType }));
        book().dispatchEvent(Object.assign(new MouseEvent('pointerup', { clientX: to[0], clientY: to[1], bubbles: true }), { pointerType }));
    };

    test('turns the pages with a swipe of a finger: to the left forward, to the right back, never past either end', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        swipe([300, 100], [200, 110]);
        expect(status()).toBe('Pages 1 and 2 of 4');
        swipe([300, 100], [200, 100], 'pen');
        expect(status()).toBe('Pages 3 and 4 of 4');
        swipe([100, 100], [250, 90]);
        expect(status()).toBe('Pages 1 and 2 of 4');
        swipe([100, 100], [250, 100]);
        swipe([100, 100], [250, 100]);
        expect(status()).toBe('Cover');
    });

    test('leaves the pages alone on a tap, an up and down scroll, a mouse drag or a cancelled touch, and ignores the click that follows a swipe', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        // A tap: too short
        swipe([300, 100], [290, 100]);
        // A scroll: more up and down than across
        swipe([300, 100], [240, 300]);
        // A mouse drag: the mouse turns the pages by clicking them
        swipe([300, 100], [100, 100], 'mouse');
        expect(status()).toBe('Cover');
        // A touch the browser takes back for its own scroll
        book().dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientX: 300, clientY: 100 }), { pointerType: 'touch' }));
        book().dispatchEvent(new MouseEvent('pointercancel'));
        book().dispatchEvent(Object.assign(new MouseEvent('pointerup', { clientX: 100, clientY: 100 }), { pointerType: 'touch' }));
        expect(status()).toBe('Cover');
        // The swipe turns once, the click the browser may send after it turns nothing more
        swipe([300, 100], [200, 100]);
        leaves()[1].querySelector('.book-front p').click();
        expect(status()).toBe('Pages 1 and 2 of 4');
        // The next click turns again
        leaves()[1].querySelector('.book-front p').click();
        expect(status()).toBe('Pages 3 and 4 of 4');
    });

    // A sideways scroll over the book, as a two-finger slide on a touchpad sends it
    const wheel = (deltaX, deltaY = 0, deltaMode = 0) => {
        const event = new WheelEvent('wheel', { deltaX, deltaY, deltaMode, bubbles: true, cancelable: true });
        book().dispatchEvent(event);
        return event;
    };

    test('turns one page per two-finger slide on a touchpad: to the left forward, to the right back, its momentum turning nothing more', () => {
        jest.useFakeTimers();
        try {
            const app = loadApp({ body: bookBody });
            app.initBook();
            // Small steps add up to a turn, and the browser's own sideways swipe is stopped
            expect(wheel(12).defaultPrevented).toBe(true);
            expect(status()).toBe('Cover');
            wheel(12);
            wheel(12);
            expect(status()).toBe('Pages 1 and 2 of 4');
            // The rest of the same slide, its momentum, turns nothing more
            wheel(60);
            jest.advanceTimersByTime(200);
            wheel(60);
            expect(status()).toBe('Pages 1 and 2 of 4');
            // After a pause, a new slide turns again, a line counting as several pixels
            jest.advanceTimersByTime(250);
            wheel(3, 0, 1);
            expect(status()).toBe('Pages 3 and 4 of 4');
            jest.advanceTimersByTime(250);
            wheel(-40);
            expect(status()).toBe('Pages 1 and 2 of 4');
        } finally {
            jest.useRealTimers();
        }
    });

    test('leaves an up and down scroll to the page', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        const event = wheel(20, 40);
        expect(event.defaultPrevented).toBe(false);
        wheel(0, 0);
        expect(status()).toBe('Cover');
    });

    test('turns a page clicked on: the right one forward, the left one back, but not on a click of a button or outside the pages', () => {
        const app = loadApp({ body: bookBody });
        app.initBook();
        document.querySelector('.book-open').click();
        leaves()[1].querySelector('.book-front p').click();
        expect(status()).toBe('Pages 3 and 4 of 4');
        leaves()[1].querySelector('.book-back p').click();
        expect(status()).toBe('Pages 1 and 2 of 4');
        book().click();
        expect(status()).toBe('Pages 1 and 2 of 4');
        document.querySelector('.book-open').click();
        expect(status()).toBe('Pages 1 and 2 of 4');
    });
});

describe('the globe of the visited countries', () => {
    const globeBody = `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"250","coords":[2,46],"name":{"en":"France"}},{"iso":"840","coords":[-98,39],"name":{"en":"United States"}}]'></canvas><span class="globe-tooltip" hidden></span><p class="globe-hint">Drag</p></div>`;
    const canvas = () => document.getElementById('globe');
    const scripts = ['js/d3-array.min.js', 'js/d3-geo.min.js', 'js/topojson-client.min.js'];
    const world = { objects: { countries: 'countries' } };
    let context;
    let rotation;
    let projection;
    let path;

    // A 2D context that records the drawing, and the cssVarToHex probe reads #102030 from it
    const fakeContext = () => ({
        canvas: {}, scale: jest.fn(), clearRect: jest.fn(), beginPath: jest.fn(), fill: jest.fn(), stroke: jest.fn(), arc: jest.fn(), fillRect: jest.fn(), save: jest.fn(), clip: jest.fn(), restore: jest.fn(),
        getImageData: () => ({ data: [16, 32, 48, 255] })
    });

    // d3-geo and topojson-client as createGlobe and drawGlobe use them: the projection keeps its rotation, a point faces the viewer when its longitude is east of -50
    function installD3() {
        rotation = [-10, -40];
        projection = jest.fn(point => [point[0] + 200, point[1] + 200]);
        for (const name of ['scale', 'translate', 'clipAngle']) projection[name] = jest.fn(() => projection);
        projection.rotate = jest.fn(value => {
            if (value) {
                rotation = value;
                return projection;
            }
            return rotation;
        });
        path = jest.fn();
        window.d3 = {
            geoOrthographic: () => projection,
            geoPath: jest.fn(() => path),
            geoGraticule10: () => 'graticule',
            geoDistance: jest.fn(point => (point[0] > -50 ? 0.5 : 2)),
            // Every ring of a test is a small region, wound as d3-geo reads one
            geoArea: jest.fn(() => 0.01)
        };
        window.topojson = {
            feature: jest.fn(() => ({ features: [{ id: '250' }, { id: '840' }, { id: '392' }] })),
            mesh: jest.fn((topology, object, filter) => ({ borders: filter('a', 'b') && !filter('a', 'a') }))
        };
    }

    // Loads app.js on the globe, brings it into view and answers the map and the three scripts; frame() runs the pending animation frames
    async function startGlobe({ ratio = 2, still = false, map = world, body = globeBody } = {}) {
        context = fakeContext();
        const app = loadApp({
            body,
            before: () => {
                window.matchMedia = jest.fn(() => ({ matches: still }));
            }
        });
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
        installD3();
        window.devicePixelRatio = ratio;
        routeFetch({ 'countries-110m.json': map });
        let frames = [];
        window.requestAnimationFrame = jest.fn(callback => { frames.push(callback); return frames.length; });
        app.initGlobe();
        observerOf(canvas()).callback([{ isIntersecting: true }]);
        for (const src of scripts) {
            await flush();
            scriptFor(src)?.onload();
        }
        await flush();
        const frame = () => { const pending = frames; frames = []; pending.forEach(callback => callback()); };
        return { app, frame, frames: () => frames };
    }

    afterEach(() => {
        delete window.d3;
        delete window.topojson;
        window.devicePixelRatio = undefined;
    });

    test('does nothing on a page without the globe, nor spins one not drawn', () => {
        const app = loadApp();
        app.initGlobe();
        expect(observers).toHaveLength(0);
        expect(() => app.spinGlobe()).not.toThrow();
    });

    test('loads nothing until the globe comes near the screen, then the map and the three scripts in order, once', async () => {
        const app = loadApp({ body: globeBody });
        routeFetch({});
        app.initGlobe();
        const observer = observerOf(canvas());
        expect(observer.options).toEqual({ rootMargin: '200px' });
        observer.callback([{ isIntersecting: false }]);
        expect(window.fetch).not.toHaveBeenCalled();
        observer.callback([{ isIntersecting: true }]);
        observer.callback([{ isIntersecting: true }]);
        expect(window.fetch).toHaveBeenCalledTimes(1);
        expect(window.fetch).toHaveBeenCalledWith('js/countries-110m.json');
        await flush();
        expect(scriptFor('js/d3-array.min.js')).toBeDefined();
        expect(scriptFor('js/d3-geo.min.js')).toBeUndefined();
    });

    test('draws the sea, the grid, the land, the visited countries, the borders, a dot on each visited country facing the viewer and the outline, at the density of the screen', async () => {
        await startGlobe();
        expect([canvas().width, canvas().height]).toEqual([840, 840]);
        expect(context.scale).toHaveBeenCalledWith(2, 2);
        expect(projection.scale).toHaveBeenCalledWith(208);
        expect(projection.translate).toHaveBeenCalledWith([210, 210]);
        expect(projection.clipAngle).toHaveBeenCalledWith(90);
        expect(window.d3.geoPath).toHaveBeenCalledWith(projection, context);
        expect(context.clearRect).toHaveBeenCalledWith(0, 0, 420, 420);
        const shapes = path.mock.calls.map(([shape]) => shape);
        expect(shapes[0]).toEqual({ type: 'Sphere' });
        expect(shapes[1]).toBe('graticule');
        expect(shapes[2].features.map(feature => feature.id)).toEqual(['250', '840', '392']);
        expect(shapes[3].features.map(feature => feature.id)).toEqual(['250', '840']);
        expect(shapes[4]).toEqual({ borders: true });
        expect(shapes[5]).toEqual({ type: 'Sphere' });
        expect(window.d3.geoDistance).toHaveBeenCalledWith([2, 46], [10, 40]);
        expect(context.arc).toHaveBeenCalledTimes(1);
        expect(context.arc).toHaveBeenCalledWith(202, 246, 3, 0, 2 * Math.PI);
        expect(context.fillStyle).toBe('#102030');
    });

    test('draws no visited country nor dot without data-countries, and no dot for a country without its coords', async () => {
        await startGlobe({ body: '<div class="col-12"><canvas id="globe" width="420" height="420"></canvas></div>' });
        expect(path.mock.calls[3][0].features).toEqual([]);
        expect(context.arc).not.toHaveBeenCalled();
        path.mockClear();
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"250"}]'></canvas></div>` });
        expect(path.mock.calls[3][0].features.map(feature => feature.id)).toEqual(['250']);
        expect(context.arc).not.toHaveBeenCalled();
    });

    test('draws at one pixel per point on a screen that gives no density', async () => {
        await startGlobe({ ratio: 0 });
        expect(canvas().width).toBe(420);
        expect(context.scale).toHaveBeenCalledWith(1, 1);
    });

    test('draws a dot on each place with coords of a visited country, the places the map lacks such as the Canary Islands, and none for a list that is not one', async () => {
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"724","coords":[-3,40],"places":[{"coords":[-15,28],"name":{"en":"Canary Islands"}},{"name":{"en":"No coords"}},null]},{"iso":"250","coords":[2,46],"places":"no"}]'></canvas></div>` });
        expect(window.d3.geoDistance.mock.calls.map(([point]) => point)).toEqual([[-3, 40], [-15, 28], [2, 46]]);
        expect(context.arc).toHaveBeenCalledTimes(3);
    });

    test('names each dot in the language of the page, a place followed by its country in brackets, and an empty name for one without a name in it', () => {
        const app = loadApp({ lang: 'fr', url: '/fr' });
        expect(app.visitDots({ coords: [-3, 40], name: { en: 'Spain', fr: 'Espagne' }, places: [{ coords: [-15, 28], name: { en: 'Canary Islands', fr: 'Îles Canaries' } }, { coords: [1, 1] }] })).toEqual([
            { coords: [-3, 40], name: 'Espagne' },
            { coords: [-15, 28], name: 'Îles Canaries (Espagne)' },
            { coords: [1, 1], name: '' }
        ]);
        // A country without a name in the language: its place alone
        expect(app.visitDots({ coords: [-3, 40], places: [{ coords: [-15, 28], name: { fr: 'Îles Canaries' } }] })).toEqual([
            { coords: [-3, 40], name: '' },
            { coords: [-15, 28], name: 'Îles Canaries' }
        ]);
        expect(app.visitDots({ name: { fr: 'Espagne' } })).toEqual([]);
    });

    // A pointer event of the given type and kind at a point of the screen, on the globe drawn at half its size (210 pixels for its 420)
    const pointAt = (type, x, y, pointerType = 'mouse') => canvas().dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: 1, pointerType }));
    const tooltip = () => document.querySelector('.globe-tooltip');

    test('names the dot under the mouse above it and holds the globe still, then hides the name and turns again away from every dot or off the globe', async () => {
        const { frame, frames } = await startGlobe();
        jest.spyOn(canvas(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 210 });
        // France is drawn at (202, 246) of the 420 of the globe, so at (101, 123) on the screen
        pointAt('pointermove', 104, 125);
        expect(tooltip().hidden).toBe(false);
        expect(tooltip().textContent).toBe('France');
        expect([tooltip().style.left, tooltip().style.top]).toEqual(['101px', '123px']);
        frame();
        expect(frames()).toHaveLength(0);
        // Over 10 pixels of the screen from France: nothing
        pointAt('pointermove', 101, 134);
        expect(tooltip().hidden).toBe(true);
        expect(frames()).toHaveLength(1);
        // Hidden again without a second loop
        pointAt('pointermove', 0, 0);
        expect(frames()).toHaveLength(1);
        pointAt('pointermove', 101, 123);
        pointAt('pointerleave', 300, 300);
        expect(tooltip().hidden).toBe(true);
    });

    test('names no dot behind the globe nor a dot without a name, and the nearest of two close dots', async () => {
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"1","coords":[-60,0],"name":{"en":"Behind"}},{"iso":"2","coords":[0,0]},{"iso":"3","coords":[10,0],"name":{"en":"Far"}},{"iso":"4","coords":[4,0],"name":{"en":"Near"}}]'></canvas><span class="globe-tooltip" hidden></span></div>` });
        jest.spyOn(canvas(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 210 });
        // Behind the globe: (-60, 0) is drawn at (140, 200), so at (70, 100) on the screen
        pointAt('pointermove', 70, 100);
        expect(tooltip().hidden).toBe(true);
        // The dot without a name, at (100, 100) on the screen
        pointAt('pointermove', 100, 100);
        expect(tooltip().hidden).toBe(true);
        // Between Far (105) and Near (102): Near is nearer
        pointAt('pointermove', 103, 100);
        expect(tooltip().textContent).toBe('Near');
    });

    test('names a tapped dot and keeps the name once the finger is lifted, but names nothing after a drag, and hides the name at the next touch', async () => {
        await startGlobe();
        jest.spyOn(canvas(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 210 });
        canvas().setPointerCapture = jest.fn();
        pointAt('pointerdown', 101, 123, 'touch');
        pointAt('pointerup', 102, 124, 'touch');
        pointAt('pointerleave', 102, 124, 'touch');
        expect(tooltip().hidden).toBe(false);
        expect(tooltip().textContent).toBe('France');
        pointAt('pointerdown', 101, 123, 'touch');
        expect(tooltip().hidden).toBe(true);
        pointAt('pointermove', 140, 123, 'touch');
        pointAt('pointerup', 140, 123, 'touch');
        expect(tooltip().hidden).toBe(true);
        // A leave while dragging leaves the drag alone
        pointAt('pointerdown', 101, 123);
        pointAt('pointerleave', 101, 123);
        expect(canvas().classList.contains('dragging')).toBe(true);
        pointAt('pointercancel', 101, 123);
        expect(tooltip().hidden).toBe(true);
    });

    test('fills a country with a within ring inside that region only, such as England in the United Kingdom, and the others as before', async () => {
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"250","coords":[2,46]},{"iso":"840","coords":[-98,39],"within":[[0,0],[1,0],[1,1]]}]'></canvas></div>` });
        const shapes = path.mock.calls.map(([shape]) => shape);
        expect(shapes[3].features.map(feature => feature.id)).toEqual(['250']);
        expect(shapes[4]).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] });
        expect(shapes[5].id).toBe('840');
        expect(shapes[6]).toEqual({ borders: true });
        expect(context.save).toHaveBeenCalledTimes(1);
        expect(context.clip).toHaveBeenCalledTimes(1);
        expect(context.restore).toHaveBeenCalledTimes(1);
        expect(context.save.mock.invocationCallOrder[0]).toBeLessThan(context.clip.mock.invocationCallOrder[0]);
        expect(context.clip.mock.invocationCallOrder[0]).toBeLessThan(context.restore.mock.invocationCallOrder[0]);
    });

    test('closes the ring of a within list into a region, turns round a ring d3-geo would read as the rest of the sphere, and gives none for a list that is not a ring', () => {
        const app = loadApp();
        window.d3 = { geoArea: jest.fn(() => 0.01) };
        expect(app.visitRegion({ within: [[0, 0], [1, 0], [1, 1]] })).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] });
        window.d3.geoArea.mockReturnValue(4 * Math.PI - 0.01);
        expect(app.visitRegion({ within: [[0, 0], [1, 0], [1, 1]] })).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [1, 1], [1, 0], [0, 0]]] });
        for (const visit of [undefined, {}, { within: 'no' }, { within: [[0, 0], [1, 0]] }]) {
            expect(app.visitRegion(visit)).toBeUndefined();
        }
    });

    test('keeps out of a visited country the polygons that hold a point of its notVisited list, such as French Guiana and Corsica', () => {
        const app = loadApp();
        const mainland = [[[0, 45], [5, 45], [5, 50], [0, 45]]];
        const guiana = [[[-54, 2], [-52, 2], [-52, 5], [-54, 2]]];
        const corsica = [[[8.5, 41.5], [9.5, 41.5], [9.5, 43], [8.5, 41.5]]];
        const france = { id: '250', geometry: { type: 'MultiPolygon', coordinates: [guiana, mainland, corsica] } };
        // A polygon holds a point when the point lies within the box of its ring
        window.d3 = { geoContains: jest.fn(({ coordinates: [ring] }, [x, y]) => x >= Math.min(...ring.map(c => c[0])) && x <= Math.max(...ring.map(c => c[0])) && y >= Math.min(...ring.map(c => c[1])) && y <= Math.max(...ring.map(c => c[1]))) };
        const shape = app.visitedShape(france, { iso: '250', notVisited: [[-53, 4], [9, 42]] });
        expect(shape.geometry.coordinates).toEqual([mainland]);
        expect(shape.id).toBe('250');
        expect(france.geometry.coordinates).toHaveLength(3);
        // No list, a list that is not one, or a shape of a single polygon: the whole shape
        expect(app.visitedShape(france, { iso: '250' })).toBe(france);
        expect(app.visitedShape(france, { iso: '250', notVisited: 'no' })).toBe(france);
        expect(app.visitedShape(france, undefined)).toBe(france);
        const polygon = { id: '724', geometry: { type: 'Polygon', coordinates: mainland } };
        expect(app.visitedShape(polygon, { iso: '724', notVisited: [[1, 46]] })).toBe(polygon);
        expect(app.visitedShape({ id: '1' }, { iso: '1', notVisited: [[1, 46]] })).toEqual({ id: '1' });
    });

    test('turns a little each frame while on screen, stops off screen and starts again once back, without a second loop', async () => {
        const { frame, frames } = await startGlobe();
        expect(frames()).toHaveLength(1);
        frame();
        expect(rotation[0]).toBeCloseTo(-9.88);
        expect(frames()).toHaveLength(1);
        observerOf(canvas()).callback([{ isIntersecting: true }]);
        expect(frames()).toHaveLength(1);
        observerOf(canvas()).callback([{ isIntersecting: false }]);
        frame();
        expect(frames()).toHaveLength(0);
        observerOf(canvas()).callback([{ isIntersecting: true }]);
        expect(frames()).toHaveLength(1);
    });

    test('does not turn by itself for a visitor who asks for less motion', async () => {
        const { frames } = await startGlobe({ still: true });
        expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
        expect(frames()).toHaveLength(0);
        expect(context.clearRect).toHaveBeenCalled();
    });

    test('turns with the pointer dragged, up and down within the poles, then spins again once let go', async () => {
        const { frame, frames } = await startGlobe();
        const pointer = (type, x, y) => canvas().dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: 1 }));
        canvas().setPointerCapture = jest.fn();
        pointer('pointermove', 50, 50);
        expect(rotation).toEqual([-10, -40]);
        pointer('pointerup', 50, 50);
        pointer('pointerdown', 100, 100);
        expect(canvas().classList.contains('dragging')).toBe(true);
        expect(canvas().setPointerCapture).toHaveBeenCalledWith(1);
        frame();
        expect(frames()).toHaveLength(0);
        pointer('pointermove', 110, 90);
        expect(rotation).toEqual([-6, -36]);
        pointer('pointermove', 110, -1000);
        expect(rotation).toEqual([-6, 90]);
        pointer('pointermove', 110, 2000);
        expect(rotation).toEqual([-6, -90]);
        pointer('pointerup', 110, 2000);
        expect(canvas().classList.contains('dragging')).toBe(false);
        expect(frames()).toHaveLength(1);
        delete canvas().setPointerCapture;
        pointer('pointerdown', 0, 0);
        pointer('pointercancel', 0, 0);
        expect(canvas().classList.contains('dragging')).toBe(false);
    });

    test('takes the colours of the new theme', async () => {
        await startGlobe();
        context.clearRect.mockClear();
        document.dispatchEvent(new CustomEvent('darkmodechange'));
        expect(context.clearRect).toHaveBeenCalledTimes(1);
    });

    test('hides itself and its hint when the map does not load', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        await startGlobe({ map: { ok: false, status: 404 } });
        expect(warn).toHaveBeenCalledWith('Globe not drawn:', expect.objectContaining({ message: 'js/countries-110m.json: HTTP 404' }));
        expect(canvas().closest('.col-12').hidden).toBe(true);
        expect(canvas().dataset.loading).toBeUndefined();
    });
});

describe('the metas of base.njk', () => {
    test('reads the JSON of a meta, or the fallback when the page lacks it or its content', () => {
        const app = loadApp();
        expect(app.appMetaJson('articles', null)).toEqual(app.appArticles);
        expect(app.appMetaJson('missing', [])).toEqual([]);
        document.head.insertAdjacentHTML('beforeend', '<meta name="empty" content=""><meta name="broken" content="{oops">');
        expect(app.appMetaJson('empty', {})).toEqual({});
        expect(app.appMetaJson('broken', [])).toEqual([]);
    });
});
