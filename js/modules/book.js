// The book of my path

// The pixels a finger or a pen must slide across the book for a swipe that turns a page
const BOOK_SWIPE = 40;

// The pixels a two-finger slide across a touchpad must scroll sideways over the book to turn a page
const BOOK_WHEEL = 30;

// The milliseconds without a sideways scroll that end a touchpad slide, so one slide and its momentum turn one page only
const BOOK_WHEEL_PAUSE = 250;

// The pixels of one line of a wheel event counted in lines (deltaMode 1, Firefox with Shift and a mouse wheel)
const WHEEL_LINE = 16;

// The book of the About section (_includes/index-about.html): its leaves turn on the spine, the visible faces being the front of the leaf after the turned ones (right page) and the back of the last turned one (left page); closed shows the cover, end the back cover
export function initBook() {
    const book = document.getElementById('book');
    if (!book) {
        return;
    }
    const leaves = [...book.querySelectorAll('.book-leaf')];
    const wrap = book.closest('.book-wrap');
    const first = wrap.querySelector('.book-first');
    const prev = wrap.querySelector('.book-prev');
    const next = wrap.querySelector('.book-next');
    const status = wrap.querySelector('.book-status');
    let turned = 0;

    function show(count) {
        turned = Math.max(0, Math.min(leaves.length, count));
        leaves.forEach((leaf, index) => {
            const isTurned = index < turned;
            leaf.classList.toggle('turned', isTurned);
            // The turned leaves pile up on the left in turning order, the others on the right in reading order
            leaf.style.zIndex = isTurned ? index + 1 : leaves.length - index;
            setFaceVisible(leaf.querySelector('.book-front'), index === turned);
            setFaceVisible(leaf.querySelector('.book-back'), index === turned - 1);
        });
        book.dataset.state = bookState(turned, leaves.length);
        first.disabled = prev.disabled = turned === 0;
        next.disabled = turned === leaves.length;
        status.textContent = bookStatus(status.dataset, turned, leaves.length);
    }

    // Back to the cover from any page, the focus kept on the controls since this button gets disabled
    first.addEventListener('click', () => {
        show(0);
        next.focus();
    });
    prev.addEventListener('click', () => show(turned - 1));
    next.addEventListener('click', () => show(turned + 1));
    book.querySelector('.book-open').addEventListener('click', () => {
        show(1);
        next.focus();
    });
    // A swipe of a finger or a pen across the book turns the pages, to the left forward and to the right back, as in a paper book; the CSS (touch-action: pan-y) leaves the up and down scroll of the page to the browser
    let swipeStart = null;
    let swiped = false;
    book.addEventListener('pointerdown', event => {
        swiped = false;
        swipeStart = event.pointerType === 'mouse' ? null : [event.clientX, event.clientY];
    });
    book.addEventListener('pointerup', event => {
        if (!swipeStart) {
            return;
        }
        const dx = event.clientX - swipeStart[0];
        const dy = event.clientY - swipeStart[1];
        swipeStart = null;
        // Too short, or more up and down than across: a tap or a scroll, not a swipe
        if (Math.abs(dx) < BOOK_SWIPE || Math.abs(dx) < Math.abs(dy)) {
            return;
        }
        swiped = true;
        show(turned + (dx < 0 ? 1 : -1));
    });
    book.addEventListener('pointercancel', () => {
        swipeStart = null;
    });
    // A sideways slide of two fingers on a touchpad over the book turns one page, to the left forward and to the right back, as a finger does; an up and down one still scrolls the page
    let wheelSum = 0;
    let wheelTurned = false;
    let wheelEnd = null;
    book.addEventListener('wheel', event => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) {
            return;
        }
        // Not the browser's back or forward swipe nor a sideways scroll of the page
        event.preventDefault();
        clearTimeout(wheelEnd);
        wheelEnd = setTimeout(() => {
            wheelSum = 0;
            wheelTurned = false;
        }, BOOK_WHEEL_PAUSE);
        if (wheelTurned) {
            return;
        }
        wheelSum += event.deltaX * (event.deltaMode === 1 ? WHEEL_LINE : 1);
        if (Math.abs(wheelSum) >= BOOK_WHEEL) {
            wheelTurned = true;
            show(turned + (wheelSum > 0 ? 1 : -1));
        }
    }, { passive: false });
    // A click on a page turns it: the right one forward, the left one back; not the click that may follow a swipe, which has already turned it
    book.addEventListener('click', event => {
        if (swiped || event.target.closest('button, a')) {
            swiped = false;
            return;
        }
        const face = event.target.closest('.book-face');
        if (face?.classList.contains('book-front')) {
            show(turned + 1);
        } else if (face) {
            show(turned - 1);
        }
    });
    // The arrow keys turn the pages while the focus is in the book or on its buttons, Home goes back to the cover
    wrap.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight') {
            show(turned + 1);
        } else if (event.key === 'ArrowLeft') {
            show(turned - 1);
        } else if (event.key === 'Home') {
            show(0);
        }
    });
    show(0);
}

// A face out of sight is hidden from screen readers and from the keyboard
function setFaceVisible(face, visible) {
    face.inert = !visible;
    face.setAttribute('aria-hidden', String(!visible));
}

// closed on the cover, end on the back cover, open in between: the CSS centres the book on the one visible page of the first two
function bookState(turned, leafCount) {
    if (turned === 0) {
        return 'closed';
    }
    return turned === leafCount ? 'end' : 'open';
}

// The text under the book, read by screen readers on each turn: the cover, the back cover or the two pages shown
function bookStatus({ cover, back, pages, total }, turned, leafCount) {
    if (turned === 0) {
        return cover;
    }
    if (turned === leafCount) {
        return back;
    }
    return pages.replace('{from}', 2 * turned - 1).replace('{to}', 2 * turned).replace('{total}', total);
}
