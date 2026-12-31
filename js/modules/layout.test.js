/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/layout.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { observers, observerOf, loadApp, cleanUp } = require('../../tests/jest/fixture.cjs');

afterEach(cleanUp);

// A click event as a mouse makes it (detail 1) or a keyboard (detail 0)
const clickEvent = detail => new MouseEvent('click', { bubbles: true, detail });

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

describe('the modes a link turns on', () => {
    const { messages } = require('../../tests/jest/fixture.cjs');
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
