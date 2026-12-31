/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/contact.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { loadApp, cleanUp, flush, scriptFor, routeFetch, withGoogleConsent } = require('../../tests/jest/fixture.cjs');

afterEach(cleanUp);

describe('the contact form validation', () => {
    const messages = require('../../_data/messages.json');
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
