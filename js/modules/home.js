// The home page: its cards, its decorations, the booking popup and the loading of the globe
import { initBook } from './book.js';
import { initContactForm } from './contact.js';
import { appAllSections, appHomeSection, appSubSections, clearUrlPath, cssVarToHex, getSlugFromUrl, loadScriptOnce, saveHashToSession } from './helpers.js';
import { initNavAlt, navbarHeight, scrollToSection } from './layout.js';
import { initExperienceFilters, initSkillFilter, initSkillsChart } from './resume.js';

/* The cards of the home page: turned over, filtered, opened by a link or a popover, and the bingo */

// Turns a card over when its toggle is clicked (Enter and Space click a button too), and back again: the soft skill cards (a padlock) and the certifications counter (a question mark, data-icons of the button naming its two icons); the hidden back is inert, so its links can't be tabbed to; while a card of a carousel is open the carousel stops sliding, so its back stays on screen
export function initFlipCards() {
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
export function initCounterFilters() {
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

// A link of the missions to a project card (#esh) scrolls to the card and opens it as on hover: the focus goes to its Explore button, so :focus-within shows its overlay and the keyboard lands on it too; a link to anything else keeps its default
export function initProjectLinks() {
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
export function initDocPopovers() {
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

export function loadBingo() {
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

/* The decorations: the counters leaning towards the mouse, its sparks and the delivery pipeline */

// Hovered with a mouse, a counter of #counter-section leans towards the pointer as it moves (at most 8 degrees each way, through the --tilt-x and --tilt-y properties its CSS transform reads, one update per frame), and straightens when the pointer leaves; nothing on touch screens or for visitors who ask for less motion
export function initCounterTilt() {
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

// A faint blue halo follows the mouse over the whole page (its place in --x and --y, read by its CSS transform) and the mouse drops a lightning spark every 50px it travels, kept calm for the eyes: small zigzags drawn on a canvas the size of the window, at the pixel ratio of the screen so they stay sharp, each drifting slowly off at its own angle (the golden angle from one to the next, no random numbers) and fading out within half a second, at most 8 at a time; the frames run only while a spark is alive, and everything fades out when the pointer leaves the window; nothing on touch screens, for visitors who ask for less motion or without a 2D canvas
export function initCursorSparks() {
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

// Lights the stages of the delivery pipeline one after the other, a stage every 1.2s, back to the first after the last, only while the pipeline is on screen; not started when the visitor asked for reduced motion
export function initPipelineLoop() {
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

/* The booking popup of Calendly */

// Live SaaS embed tied to Calendly's booking backend, not vendored like the static libs.
const CALENDLY_WIDGET = 'https://assets.calendly.com/assets/external/widget';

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

/* Loads js/modules/globe.js, the globe of the visited countries, only once it comes near the screen */

// The module that draws the globe, js/modules/globe.js, once it has drawn it: loaded when the globe comes near the screen
let globeModule = null;

export function initGlobe() {
    const canvas = document.getElementById('globe');
    if (!canvas) {
        return;
    }
    const observer = new IntersectionObserver(entries => {
        const visible = entries.some(entry => entry.isIntersecting);
        if (globeModule) {
            globeModule.showGlobe(visible);
        } else if (visible) {
            // Fire and forget: loadGlobe catches its own errors (it hides the globe and warns), so its promise never rejects
            void loadGlobe(canvas);
        }
    }, { rootMargin: '200px' });
    observer.observe(canvas);
}

async function loadGlobe(canvas) {
    if (canvas.dataset.loading) {
        return;
    }
    canvas.dataset.loading = 'true';
    try {
        // Resolved from the address of this module, not from the page
        const module = await import('./globe.js');
        await module.startGlobe(canvas);
        globeModule = module;
    } catch (error) {
        // Offline or a blocked script: the hint goes too, the countries stay listed on the back of their card
        console.warn('Globe not drawn:', error);
        canvas.closest('.col-12').hidden = true;
    } finally {
        delete canvas.dataset.loading;
    }
}

// Takes the colours of the new theme, once the globe is drawn
export function updateGlobeTheme() {
    globeModule?.recolorGlobe();
}

/* The home page */

export const appScrollSections = [];
let appCheckpointSubSection;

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

// Counts the visit and shows the number of visits, on the live site only
function updateVisitCount() {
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

export function initIndexPage(langPage) {
    if (window.location.protocol === 'https:') {
        updateCvDate(langPage);
        updateVisitCount();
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

    initSkillsChart();
    initContactForm(langPage);
    loadBingo();
}
