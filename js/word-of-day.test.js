/**
 * @jest-environment jsdom
 */
// Unit tests of js/word-of-day.js on a jsdom page holding its panel, with a stand-in of the Local Notifications plugin of Capacitor: the word of each day, the notifications set, moved, topped up and removed, the refusals and failures, and the definition a notification opens.
const words = Array.from({ length: 40 }, (_, index) => ({ id: `q${index + 1}`, term: `Term ${index + 1}`, text: `Text ${index + 1}` }));
const flush = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
};
const saved = () => JSON.parse(localStorage.getItem('wordOfDay'));
const byId = id => document.getElementById(id);
const statusText = () => byId('word-of-day-status').textContent;

let plugin;
let pending;

// Loads the script on a page; now is the time of the phone, settings what an earlier visit saved
async function load({ now = new Date(2026, 0, 10, 8, 0), settings, display = 'granted', ok = true, lang = 'en', extra = '' } = {}) {
    jest.setSystemTime(now);
    if (settings) localStorage.setItem('wordOfDay', typeof settings === 'string' ? settings : JSON.stringify(settings));
    document.documentElement.lang = lang;
    document.body.innerHTML = `<div id="word-of-day" hidden data-title="Word" data-menu="Word menu" data-notification="Word: {term}" data-on="On at {time}" data-off="Off" data-denied="Denied" data-error="Error">
        <p id="word-of-day-word" hidden><button id="word-of-day-term"></button><span id="word-of-day-text"></span></p>
        <input type="time" id="word-of-day-time" value="09:00"><button id="word-of-day-toggle" data-turn-on="Turn on" data-turn-off="Turn off"></button><p id="word-of-day-status"></p></div>${extra}`;
    pending = [];
    plugin = {
        addListener: jest.fn(),
        requestPermissions: jest.fn(async () => ({ display })),
        createChannel: jest.fn(async () => {}),
        getPending: jest.fn(async () => ({ notifications: pending })),
        cancel: jest.fn(async () => { pending = []; }),
        schedule: jest.fn(async ({ notifications }) => { pending = notifications; })
    };
    window.Capacitor = { Plugins: { LocalNotifications: plugin } };
    global.fetch = jest.fn(async () => ({ ok, status: 404, json: async () => words }));
    let script;
    jest.isolateModules(() => {
        script = require('./word-of-day.js');
    });
    await flush();
    return script;
}

beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    delete window.Capacitor;
    delete global.fetch;
});

test('gives every word once before any comes back, and the same one all day long', async () => {
    const { wordOfDay } = await load();
    const days = Array.from({ length: 40 }, (_, index) => wordOfDay(words, new Date(2026, 2, 1 + index)).id);
    expect(new Set(days).size).toBe(40);
    expect(wordOfDay(words, new Date(2026, 2, 1, 0, 5))).toBe(wordOfDay(words, new Date(2026, 2, 1, 23, 55)));
});

test('shows the panel and the word of today, with nothing asked nor set before the visitor turns it on', async () => {
    const { wordOfDay } = await load();
    expect(byId('word-of-day').hidden).toBe(false);
    expect(byId('word-of-day-term').textContent).toBe(wordOfDay(words, new Date()).term);
    expect(byId('word-of-day-word').hidden).toBe(false);
    expect(byId('word-of-day-toggle').textContent).toBe('Turn on');
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
    expect(plugin.schedule).not.toHaveBeenCalled();
});

test('adds its menu after Home, where the page has a menu, which folds the open menu of a phone', async () => {
    await load({ extra: '<button class="navbar-toggler" aria-expanded="false"></button><div id="ftco-nav"><ul><li class="nav-item">Home</li><li class="nav-item">About</li></ul></div>' });
    expect([...document.querySelectorAll('.nav-item')].map(item => item.textContent)).toEqual(['Home', 'Word menu', 'About']);
    expect(byId('word-of-day-link').getAttribute('href')).toBe('#word-of-day');
    const toggler = document.querySelector('.navbar-toggler');
    const folded = jest.fn();
    toggler.addEventListener('click', folded);
    byId('word-of-day-link').click();
    expect(folded).not.toHaveBeenCalled();
    toggler.setAttribute('aria-expanded', 'true');
    byId('word-of-day-link').click();
    expect(folded).toHaveBeenCalledTimes(1);
    await load();
    expect(byId('word-of-day-link')).toBeNull();
});

test('once turned on, sets one inexact notification a day for 30 days from today, then moves them with the time and removes them once turned off', async () => {
    const { wordOfDay } = await load();
    byId('word-of-day-toggle').click();
    await flush();
    expect(pending).toHaveLength(30);
    expect(pending[0].schedule).toEqual({ at: new Date(2026, 0, 10, 9, 0), allowWhileIdle: true });
    expect(pending[29].schedule.at).toEqual(new Date(2026, 1, 8, 9, 0));
    expect(new Set(pending.map(({ id }) => id)).size).toBe(30);
    expect(pending.every(({ isExactNotification }) => isExactNotification === false)).toBe(true);
    const word = wordOfDay(words, new Date());
    expect(pending[0]).toMatchObject({ title: `Word: ${word.term}`, body: word.text, extra: { id: word.id, lang: 'en' } });
    expect(saved()).toMatchObject({ time: '09:00', lang: 'en' });
    expect(byId('word-of-day-toggle').textContent).toBe('Turn off');
    expect(statusText()).toBe('On at 09:00');
    // An earlier time is already past today: from tomorrow
    byId('word-of-day-time').value = '07:30';
    byId('word-of-day-time').dispatchEvent(new Event('change'));
    await flush();
    expect(plugin.cancel).toHaveBeenCalledTimes(1);
    expect(pending[0].schedule.at).toEqual(new Date(2026, 0, 11, 7, 30));
    // An emptied time changes nothing
    byId('word-of-day-time').value = '';
    byId('word-of-day-time').dispatchEvent(new Event('change'));
    await flush();
    expect(plugin.schedule).toHaveBeenCalledTimes(2);
    byId('word-of-day-toggle').click();
    await flush();
    expect(pending).toEqual([]);
    expect(saved()).toBeNull();
    expect(statusText()).toBe('Off');
});

test('says how to allow the notifications when they are refused, and sets none', async () => {
    await load({ display: 'denied' });
    byId('word-of-day-toggle').click();
    await flush();
    expect(statusText()).toBe('Denied');
    expect(plugin.schedule).not.toHaveBeenCalled();
    expect(saved()).toBeNull();
});

test('says so when the words cannot be loaded, and leaves the button usable', async () => {
    await load({ ok: false });
    expect(byId('word-of-day-word').hidden).toBe(true);
    byId('word-of-day-toggle').click();
    await flush();
    expect(statusText()).toBe('Error');
    expect(byId('word-of-day-toggle').disabled).toBe(false);
    expect(saved()).toBeNull();
});

test('sets the next 30 days again on the first page of a day or in another language, not on the next pages', async () => {
    const { dayNumber } = await load();
    const day = dayNumber(new Date(2026, 0, 10));
    await load({ settings: { time: '18:15', lang: 'en', day } });
    expect(byId('word-of-day-time').value).toBe('18:15');
    expect(plugin.schedule).not.toHaveBeenCalled();
    await load({ settings: { time: '18:15', lang: 'en', day: day - 1 } });
    expect(pending[0].schedule.at).toEqual(new Date(2026, 0, 10, 18, 15));
    expect(saved().day).toBe(day);
    await load({ settings: { time: '18:15', lang: 'en', day }, lang: 'fr' });
    expect(global.fetch).toHaveBeenCalledWith('/api/glossary_fr.json');
    expect(saved().lang).toBe('fr');
});

test('takes settings that are not JSON as never turned on', async () => {
    await load({ settings: '{' });
    expect(byId('word-of-day-toggle').textContent).toBe('Turn on');
});

test('goes to the article of the blog from the word shown and from a notification, not from one without a word', async () => {
    // jsdom logs each navigation, which it doesn't do
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await load();
    byId('word-of-day-term').click();
    const [event, listener] = plugin.addListener.mock.calls[0];
    expect(event).toBe('localNotificationActionPerformed');
    expect(sessionStorage.getItem('wordOfDayTarget')).toMatch(/^q\d+$/);
    sessionStorage.clear();
    listener({ notification: {} });
    expect(sessionStorage.getItem('wordOfDayTarget')).toBeNull();
    // On the blog already, whose page loads again
    window.history.replaceState(null, '', '/fr/blog');
    listener({ notification: { extra: { id: 'q7', lang: 'fr' } } });
    expect(sessionStorage.getItem('wordOfDayTarget')).toBe('q7');
    expect(window.location.hash).toBe('#du-voc-de-dev');
    window.history.replaceState(null, '', '/');
});

test('opens the definition asked for, at once when it is in the page or once the article is', async () => {
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    const card = '<nav id="ftco-navbar"></nav><div class="card"><input type="checkbox" id="q3"></div>';
    sessionStorage.setItem('wordOfDayTarget', 'q3');
    await load({ extra: card });
    expect(byId('q3').checked).toBe(true);
    expect(sessionStorage.getItem('wordOfDayTarget')).toBeNull();
    // Kept in view for 3 seconds
    jest.advanceTimersByTime(5000);
    expect(scroll).toHaveBeenCalled();
    expect(scroll.mock.contexts[0]).toBe(byId('q3').closest('.card'));
    expect(scroll.mock.contexts[0].style.scrollMarginTop).toBe('16px');
    expect(scroll.mock.calls.length).toBeLessThanOrEqual(15);
    sessionStorage.setItem('wordOfDayTarget', 'q3');
    await load();
    document.body.append(document.createElement('p'));
    await flush();
    expect(sessionStorage.getItem('wordOfDayTarget')).toBe('q3');
    document.body.insertAdjacentHTML('beforeend', card);
    await flush();
    expect(byId('q3').checked).toBe(true);
    // The visitor scrolling ends it at once
    scroll.mockClear();
    window.dispatchEvent(new Event('wheel'));
    jest.advanceTimersByTime(1000);
    expect(scroll).not.toHaveBeenCalled();
    delete Element.prototype.scrollIntoView;
});
