/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/app.js, the script of the home and blog pages, and of the small helpers of its modules, on the jsdom page of tests/jest/fixture.cjs (the docblock above, a block by Jest's syntax, picks that environment and the https origin of the live site, each test setting its own path; js/app.http.test.js covers the http one). Each other module has its test next to it, in js/modules/.
const { loadApp, cleanUp } = require('../tests/jest/fixture.cjs');

afterEach(cleanUp);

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
