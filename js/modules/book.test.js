/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/book.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { loadApp, cleanUp } = require('../../tests/jest/fixture.cjs');

afterEach(cleanUp);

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
