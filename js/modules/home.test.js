/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/home.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { observerOf, installChart, loadApp, cleanUp, flush, scriptFor, routeFetch, withGoogleConsent, observers } = require('../../tests/jest/fixture.cjs');

afterEach(cleanUp);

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

describe('the loading of the globe', () => {
    const body = '<div class="col-12"><canvas id="globe"></canvas></div>';
    const canvas = () => document.getElementById('globe');
    const see = visible => observerOf(canvas()).callback([{ isIntersecting: visible }]);
    const module = { startGlobe: jest.fn(), showGlobe: jest.fn(), recolorGlobe: jest.fn() };

    beforeEach(() => {
        Object.values(module).forEach(mock => mock.mockReset());
        jest.doMock('./globe.js', () => module);
    });

    afterEach(() => jest.dontMock('./globe.js'));

    test('does nothing on a page without the globe', () => {
        const app = loadApp();
        app.initGlobe();
        expect(observers).toHaveLength(0);
        expect(() => document.dispatchEvent(new CustomEvent('darkmodechange'))).not.toThrow();
    });

    test('loads its module once near the screen, once, then tells it when it is on screen and when the theme changes', async () => {
        const app = loadApp({ body });
        app.initGlobe();
        expect(observerOf(canvas()).options).toEqual({ rootMargin: '200px' });
        see(false);
        await flush();
        expect(module.startGlobe).not.toHaveBeenCalled();
        see(true);
        see(true);
        await flush();
        expect(module.startGlobe).toHaveBeenCalledTimes(1);
        expect(module.startGlobe).toHaveBeenCalledWith(canvas());
        expect(canvas().dataset.loading).toBeUndefined();
        see(false);
        see(true);
        expect(module.showGlobe.mock.calls).toEqual([[false], [true]]);
        document.dispatchEvent(new CustomEvent('darkmodechange'));
        expect(module.recolorGlobe).toHaveBeenCalledTimes(1);
    });

    test('hides itself and its hint when it cannot be drawn', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const error = new Error('offline');
        module.startGlobe.mockRejectedValue(error);
        loadApp({ body }).initGlobe();
        see(true);
        await flush();
        expect(warn).toHaveBeenCalledWith('Globe not drawn:', error);
        expect(canvas().closest('.col-12').hidden).toBe(true);
        expect(canvas().dataset.loading).toBeUndefined();
    });
});
