// What the home and blog pages share: the scroll, the menu, the banner of a mode and the layout
import { appParseJson, appSkills, getMessage } from './helpers.js';
import { initCarousel } from './resume.js';

/* The scroll to a section and the scroll reveal */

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
export function navbarHeight() {
    return document.getElementById('ftco-navbar')?.offsetHeight ?? 0;
}

// Scrolls to a section, gap px under its top (a number, or a function such as navbarHeight read again at each step), then keeps it there while the pictures and blocks of the sections above load or grow (a first visit has nothing in its cache): landing short of it left the previous section under the navbar and the menu highlighting it
export function scrollToSection(target, gap) {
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

/* The menu with an alt label */

// The section a menu link scrolls to: while its alt label shows, the section of that label (data-alt-target, the skills carousel for the Projects menu) if it is on screen at this size (the carousel is not on phones), its own href otherwise
function menuTarget(link) {
    const alt = $(link.dataset.altTarget || []);
    if ($('#ftco-nav').hasClass('show-alt') && alt.length && alt.css('display') !== 'none') {
        return alt;
    }
    return $($.attr(link, 'href'));
}

// A menu with an alt label (has-alt, the Projects menu also naming the Skills) turns over like a card every 3 seconds, the class show-alt of the menu bringing the alt face up; the swap waits while the pointer or the keyboard is on the menu, and never starts for visitors who ask for less motion
export function initNavAlt() {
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

/* The modes a link turns on with ?mode=<name> */

// The modes a link turns on with ?mode=<name>, each with the message of its banner in _data/messages.json; a ?mode without a name turns on the default one, first (a link shared to someone opening the site for the first time)
const appModes = { first: 'welcome-banner' };

const appDefaultMode = 'first';

// A visitor whose address holds ?mode=<name> gets that mode: remembered in localStorage (sessionStorage is cleared by the navigation links), a new link replacing the mode kept and bringing back a banner closed earlier; the marker taken out of the address, even for a name that is no mode; a <name>-mode class on the body and the banner of the mode until its close button is clicked; storage may be blocked (private mode), and the page then works without the mode
export function initMode() {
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

/* The layout shared by the home and blog pages */

// Types then deletes each text of a list in turn in an element, forever, each one kept whole for `period` ms
class TxtRotate {
    constructor(el, toRotate, period) {
        this.toRotate = toRotate;
        this.el = el;
        this.loopNum = 0;
        this.period = Number.parseInt(period, 10) || 2000;
        this.txt = '';
        this.isDeleting = false;
        this.tick();
    }

    tick() {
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
    }
}

// What the home and blog pages share: the hero, the navbar, the links to a section, the carousel, the counters, the scroll reveal, the rotating text and the tooltips
export function initLayout() {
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
}
