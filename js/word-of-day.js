// The word of the day of the Android app: a definition of the glossary of the "Du voc de dev" article shown under the presentation of the home page, in the footer of the others and, once the visitor turns it on, sent every day as a notification of the phone. js/common.js loads this script in the app only, where Capacitor hands its Local Notifications plugin to the page; the phone keeps the notifications itself, so no server is called and nothing leaves it.
const WORD_STORAGE = 'wordOfDay';
const WORD_TARGET = 'wordOfDayTarget';
const WORD_CHANNEL = 'word-of-day';
// How many days ahead the notifications are set, topped up at each day the app is opened
const WORD_DAYS = 30;

const wordNotifications = window.Capacitor.Plugins.LocalNotifications;

// The number of a day of the phone's calendar, the same all day long and one more the next day
function dayNumber(date) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

// The word of a day: jumps of about 0.6 of the list, a step sharing no divisor with its length, go through every word once before any comes back, far from the alphabetical order
function wordOfDay(words, date) {
    const divisor = (a, b) => (b ? divisor(b, a % b) : a);
    let step = Math.ceil(words.length * 0.6);
    while (divisor(step, words.length) !== 1) {
        step++;
    }
    return words[(dayNumber(date) * step) % words.length];
}

// The next days at this time ("09:00"), from today when it is still to come
function nextDates(time, now) {
    const [hours, minutes] = time.split(':').map(Number);
    const on = offset => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minutes);
    const first = on(0) > now ? 0 : 1;
    return Array.from({ length: WORD_DAYS }, (_, index) => on(first + index));
}

function readWordSettings() {
    try {
        return JSON.parse(localStorage.getItem(WORD_STORAGE));
    } catch {
        // Not JSON: as if it had never been turned on
        return null;
    }
}

async function fetchWords(lang) {
    const response = await fetch(`/api/glossary_${lang}.json`);
    if (!response.ok) {
        throw new Error(`glossary_${lang}.json: ${response.status}`);
    }
    return response.json();
}

async function cancelWords() {
    const { notifications } = await wordNotifications.getPending();
    if (notifications.length) {
        await wordNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
    }
}

// Sets the notifications of the next days in place of those already set, and remembers the time, the language and the day it was done
async function scheduleWords(words, time, lang, { title, notification }) {
    const now = new Date();
    await cancelWords();
    await wordNotifications.createChannel({ id: WORD_CHANNEL, name: title, importance: 3 });
    await wordNotifications.schedule({
        notifications: nextDates(time, now).map(at => {
            const { id, term, text } = wordOfDay(words, at);
            return {
                id: dayNumber(at),
                title: notification.replace('{term}', () => term),
                body: text,
                largeBody: text,
                channelId: WORD_CHANNEL,
                // The avatar in colour at the right of the text, a drawable of the app (android-version.js)
                largeIcon: 'notification_avatar',
                // Around the time rather than on the minute: an exact alarm, the default of the plugin, sends the visitor to a settings screen of Android
                isExactNotification: false,
                schedule: { at, allowWhileIdle: true },
                extra: { id, lang }
            };
        })
    });
    localStorage.setItem(WORD_STORAGE, JSON.stringify({ time, lang, day: dayNumber(now) }));
}

// Goes to a definition: the article opens in the blog, which drops the #hash of its address, so the card to open waits in the session storage
function goToWord({ id, lang }) {
    sessionStorage.setItem(WORD_TARGET, id);
    // The blog reads its article on load only: from the blog itself, the page has to load again
    const same = window.location.pathname === `/${lang}/blog`;
    window.location.href = `/${lang}/blog#du-voc-de-dev`;
    if (same) {
        window.location.reload();
    }
}

// Keeps the top of a card under the navbar for 3 seconds, while the article above it is still taking its place (its stylesheet, its pictures, the other cards folding); the visitor scrolling ends it at once
function keepInView(card) {
    const events = ['wheel', 'touchstart', 'keydown'];
    const timer = setInterval(() => {
        card.style.scrollMarginTop = `${document.getElementById('ftco-navbar').offsetHeight + 16}px`;
        card.scrollIntoView();
    }, 200);
    const stop = () => {
        clearInterval(timer);
        events.forEach(name => window.removeEventListener(name, stop));
    };
    events.forEach(name => window.addEventListener(name, stop, { passive: true }));
    setTimeout(stop, 3000);
}

// Opens the definition goToWord asked for, once the blog has put the article in the page
function openTargetWord() {
    const id = sessionStorage.getItem(WORD_TARGET);
    if (!id) {
        return;
    }
    const open = () => {
        const input = document.getElementById(id);
        if (!input) {
            return false;
        }
        sessionStorage.removeItem(WORD_TARGET);
        input.checked = true;
        keepInView(input.closest('.card'));
        return true;
    };
    if (open()) {
        return;
    }
    const observer = new MutationObserver(() => {
        if (open()) {
            observer.disconnect();
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

// Adds the menu that leads to the panel, after Home; js/app.js scrolls to it as to a section. The light pages have no menu
function addWordMenu(label) {
    const home = document.querySelector('#ftco-nav .nav-item');
    if (!home) {
        return;
    }
    const item = document.createElement('li');
    item.className = 'nav-item';
    const link = document.createElement('a');
    link.id = 'word-of-day-link';
    link.className = 'nav-link';
    link.setAttribute('href', '#word-of-day');
    const text = document.createElement('span');
    text.textContent = label;
    link.append(text);
    // The open menu of a phone folds first: the panel is so near the top of the home page that, under a menu that tall, the navbar would go back and forth between its two places and the page would shake
    link.addEventListener('click', () => document.querySelector('.navbar-toggler[aria-expanded="true"]')?.click());
    item.append(link);
    home.after(item);
}

async function initWordOfDay() {
    const lang = document.documentElement.lang;
    const panel = document.getElementById('word-of-day');
    wordNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
        if (notification.extra?.id) {
            goToWord(notification.extra);
        }
    });
    openTargetWord();
    const time = document.getElementById('word-of-day-time');
    const toggle = document.getElementById('word-of-day-toggle');
    const status = document.getElementById('word-of-day-status');
    const { on, off, denied, error: failed } = panel.dataset;
    let words = null;
    const show = message => {
        const settings = readWordSettings();
        toggle.textContent = settings ? toggle.dataset.turnOff : toggle.dataset.turnOn;
        status.textContent = message ?? (settings ? on.replace('{time}', settings.time) : '');
    };
    // One change at a time, the button off meanwhile, a failure told to the visitor
    const run = async change => {
        toggle.disabled = true;
        try {
            show(await change());
        } catch (error) {
            console.warn('Word of the day', error);
            show(failed);
        }
        toggle.disabled = false;
    };
    const schedule = async () => {
        words ??= await fetchWords(lang);
        await scheduleWords(words, time.value, lang, panel.dataset);
    };
    const saved = readWordSettings();
    time.value = saved?.time ?? time.value;
    toggle.addEventListener('click', () => run(async () => {
        if (readWordSettings()) {
            await cancelWords();
            localStorage.removeItem(WORD_STORAGE);
            return off;
        }
        const { display } = await wordNotifications.requestPermissions();
        return display === 'granted' ? schedule() : denied;
    }));
    time.addEventListener('change', () => {
        if (time.value && readWordSettings()) {
            // run tells the visitor about a failure itself
            void run(schedule);
        }
    });
    show();
    panel.hidden = false;
    addWordMenu(panel.dataset.menu);
    try {
        words = await fetchWords(lang);
        const today = wordOfDay(words, new Date());
        const term = document.getElementById('word-of-day-term');
        term.textContent = today.term;
        term.addEventListener('click', () => goToWord({ id: today.id, lang }));
        document.getElementById('word-of-day-text').textContent = today.text;
        document.getElementById('word-of-day-word').hidden = false;
        // The first page of the day, or the first one in another language, sets the next 30 days again
        if (saved && (saved.day !== dayNumber(new Date()) || saved.lang !== lang)) {
            await run(schedule);
        }
    } catch (error) {
        // Offline with no copy of the words: the notifications already set stay
        console.warn('Word of the day', error);
    }
}

void initWordOfDay();
