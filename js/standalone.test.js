// Unit tests of js/standalone.js: initArticle loads the images and, on a page of its own, the translator; initPage is defined only when app.js has not defined its own, and keeps the empty links from jumping to the top; initCoachingOffer shows the prices of the coaching page with the discount of one offer (Leoply, the referral) or without; initCoachingBooking opens the Calendly popup from its booking buttons.

// The helpers of js/common.js the script calls, and the links of the page, recorded so each test can read what it did
function fakePage(links = []) {
    global.window = global;
    global.loadImages = jest.fn();
    global.initTranslator = jest.fn();
    global.document = { querySelectorAll: jest.fn(() => links), querySelector: jest.fn(() => null), getElementById: jest.fn(() => null) };
}

// Loads standalone.js on the fake page and returns its top-level functions, exported by tests/jest/transform.cjs
function runScript() {
    let script;
    jest.isolateModules(() => {
        script = require('./standalone.js');
    });
    return script;
}

// A link with href="#", keeping the click listener the script adds
function fakeLink() {
    const link = { listeners: {} };
    link.addEventListener = (type, listener) => {
        link.listeners[type] = listener;
    };
    return link;
}

afterEach(() => {
    for (const name of ['window', 'document', 'loadImages', 'initTranslator', 'initPage', 'whenConsented', 'Calendly']) delete global[name];
});

describe('initArticle', () => {
    test('loads the article images and the svg icons, then the translator on a page of its own', () => {
        fakePage();
        runScript().initArticle();
        expect(global.loadImages.mock.calls).toEqual([['.article-image', 'blog/pictures', 'png'], ['.icon.svg', 'icons', 'svg']]);
        expect(global.initTranslator).toHaveBeenCalledTimes(1);
    });

    test('leaves the translator to the blog page when the article is injected into it', () => {
        fakePage();
        runScript().initArticle(false);
        expect(global.loadImages).toHaveBeenCalledTimes(2);
        expect(global.initTranslator).not.toHaveBeenCalled();
    });
});

describe('initPage', () => {
    test('is defined when app.js has not defined one: svg icons, translator, and empty links that do not jump', () => {
        const links = [fakeLink(), fakeLink()];
        fakePage(links);
        runScript();
        window.initPage();
        expect(global.loadImages.mock.calls).toEqual([['.icon.svg', 'icons', 'svg']]);
        expect(global.initTranslator).toHaveBeenCalledTimes(1);
        expect(document.querySelectorAll).toHaveBeenCalledWith('a[href="#"]');
        for (const link of links) {
            const event = { preventDefault: jest.fn() };
            link.listeners.click(event);
            expect(event.preventDefault).toHaveBeenCalledTimes(1);
        }
    });

    test('keeps the initPage of app.js when the blog page already has it', () => {
        fakePage();
        const appInitPage = jest.fn();
        global.initPage = appInitPage;
        runScript();
        expect(window.initPage).toBe(appInitPage);
    });
});

describe('initCoachingOffer', () => {
    // An offer button of the coaching page, with the attributes and the text the script reads and writes
    function fakeButton(offer) {
        const text = { textContent: 'Apply' };
        const attributes = { 'aria-pressed': 'false' };
        const button = {
            hidden: true,
            text,
            attributes,
            dataset: { offer, labelApply: 'Apply', labelRemove: 'Remove' },
            listeners: {},
            getAttribute: name => attributes[name],
            setAttribute: (name, value) => {
                attributes[name] = value;
            },
            querySelector: () => text,
            addEventListener: (type, listener) => {
                button.listeners[type] = listener;
            }
        };
        return button;
    }

    // The two offer buttons (Leoply, the referral) and the list of prices, on the fake page
    function fakeOffers() {
        const buttons = [fakeButton('leoply'), fakeButton('referral')];
        const classes = new Set();
        const prices = { dataset: {}, classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) }, scrollIntoView: jest.fn() };
        global.document.querySelectorAll = jest.fn(selector => (selector === '.coaching-offer-toggle' ? buttons : []));
        global.document.getElementById = jest.fn(id => (id === 'coaching-prices' ? prices : null));
        return { buttons, classes, prices };
    }

    test('does nothing on a page without the offers', () => {
        fakePage();
        expect(() => runScript().initCoachingOffer()).not.toThrow();
    });

    test('shows its buttons, then applies the discount of the pressed one, one offer at a time, and removes it on a second click', () => {
        fakePage();
        const { buttons: [leoply, referral], classes, prices } = fakeOffers();
        runScript().initCoachingOffer();
        expect(leoply.hidden).toBe(false);
        expect(referral.hidden).toBe(false);
        leoply.listeners.click();
        expect(leoply.attributes['aria-pressed']).toBe('true');
        expect(leoply.text.textContent).toBe('Remove');
        expect(classes.has('coaching-offer-applied')).toBe(true);
        expect(prices.dataset.offer).toBe('leoply');
        expect(prices.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
        // The other offer replaces it
        referral.listeners.click();
        expect(referral.attributes['aria-pressed']).toBe('true');
        expect(leoply.attributes['aria-pressed']).toBe('false');
        expect(leoply.text.textContent).toBe('Apply');
        expect(prices.dataset.offer).toBe('referral');
        // A second click on it shows the full prices again
        referral.listeners.click();
        expect(referral.attributes['aria-pressed']).toBe('false');
        expect(classes.has('coaching-offer-applied')).toBe(false);
        expect(prices.dataset.offer).toBeUndefined();
        expect(prices.scrollIntoView).toHaveBeenCalledTimes(2);
    });

    test('runs from the initPage of the light pages', () => {
        fakePage();
        const { buttons } = fakeOffers();
        runScript();
        window.initPage();
        expect(buttons[0].hidden).toBe(false);
    });
});

describe('initCoachingBooking', () => {
    // The head of the fake page, recording what the script adds to it, the elements it creates, and the third-party services allowed
    function fakeBooking(links = []) {
        const added = [];
        global.document.querySelectorAll = jest.fn(selector => (selector === '.coaching-cta' ? links : []));
        global.document.querySelector = jest.fn(selector => added.find(element => selector === `link[href="${element.href}"]`) ?? null);
        global.document.createElement = jest.fn(tag => ({ tag, remove: jest.fn() }));
        global.document.head = { appendChild: jest.fn(element => added.push(element)) };
        global.whenConsented = jest.fn((category, callback) => callback());
        global.Calendly = { initPopupWidget: jest.fn() };
        global.open = jest.fn();
        return added;
    }
    // A booking link, keeping the click listener the script adds
    const fakeBookingLink = href => Object.assign(fakeLink(), { href });
    const flush = () => new Promise(resolve => setTimeout(resolve, 0));

    test('opens the Calendly popup of the link once the services are allowed, its files fetched on the first click only', async () => {
        fakePage();
        const link = fakeBookingLink('https://calendly.com/me');
        const added = fakeBooking([link]);
        runScript().initCoachingBooking();
        const event = { preventDefault: jest.fn() };
        link.listeners.click(event);
        expect(event.preventDefault).toHaveBeenCalledTimes(1);
        expect(global.whenConsented).toHaveBeenCalledWith('services', expect.any(Function));
        expect(added.map(element => element.tag)).toEqual(['link', 'script']);
        added[1].onload();
        await flush();
        expect(global.Calendly.initPopupWidget).toHaveBeenCalledWith({ url: 'https://calendly.com/me' });
        link.listeners.click({ preventDefault: jest.fn() });
        await flush();
        expect(added).toHaveLength(2);
        expect(global.Calendly.initPopupWidget).toHaveBeenCalledTimes(2);
    });

    test('waits for the third-party services before fetching anything', () => {
        fakePage();
        const link = fakeBookingLink('https://calendly.com/me');
        const added = fakeBooking([link]);
        global.whenConsented.mockImplementation(() => {});
        runScript().initCoachingBooking();
        link.listeners.click({ preventDefault: jest.fn() });
        expect(added).toHaveLength(0);
    });

    test('opens the booking page in a new tab when the Calendly script cannot be fetched, and retries on the next click', async () => {
        fakePage();
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const added = fakeBooking();
        const script = runScript();
        script.openBookingPopup('https://calendly.com/me');
        const failed = added[1];
        failed.onerror();
        await flush();
        expect(failed.remove).toHaveBeenCalled();
        expect(log).toHaveBeenCalled();
        expect(global.open).toHaveBeenCalledWith('https://calendly.com/me', '_blank', 'noopener');
        script.openBookingPopup('https://calendly.com/me');
        expect(added.filter(element => element.tag === 'script')).toHaveLength(2);
        log.mockRestore();
    });
});
