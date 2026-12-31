/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/blog.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { articlesIn, loadApp, cleanUp, flush, scriptFor, routeFetch } = require('../../tests/jest/fixture.cjs');

// The real articles of the English pages, and the one the sidebar offers next to the article of a slug: the first other one
const articles = articlesIn('en');
// The recent articles the blog lists today: those of the last 6 months (config.recentMonths), or else the newest one, the open one left out
const recentTo = slug => {
    const since = new Date();
    since.setMonth(since.getMonth() - 6);
    const recent = articles.filter(article => new Date(article.date) >= since);
    return (recent.length ? recent : articles.slice(0, 1)).filter(article => article.slug !== slug);
};

afterEach(cleanUp);

describe('the blog page', () => {
    const navLinks = ['Home', 'About', 'Resume', 'Services', 'Projects', 'Blog'].map(label => `<a class="nav-link">${label}</a>`).join('');
    const blogBody = `<nav id="ftco-navbar">${navLinks}</nav>
        <form class="search-form"><input name="search-input"><span class="icon-search"></span><span class="icon-times"></span></form>
        <ul id="search-suggestions"></ul><p id="search-info"></p>
        <div class="recent-articles" data-recent-months="6"><div class="recent-article"><a class="blog-img" aria-labelledby="recent-article-heading-1"></a><h4 id="recent-article-heading-1">Recent</h4><div class="meta"></div></div></div>
        <div class="tagcloud"><a>old</a></div>
        <div class="sidebar" data-diploma-alt="My diploma"></div>
        <div id="article-shape"><div class="kept">kept</div></div>
        <div class="about-author d-none"></div>`;
    // A whole article page, as the article function serves it: its own skip link, navbar, loader, counter, scroll button, main and footer, and markup the sanitizer must strip
    const articleHtml = `<html><head><meta charset="utf-8"><link rel="stylesheet" href="x.css"><style>p {}</style></head><body>
        <a id="skip-link" href="#ftco-main">Skip</a><nav id="ftco-navbar"></nav><div id="ftco-loader" class="show"></div><span id="ftco-visitor">9</span><button id="back-to-top"></button><section id="consent-banner" hidden></section>
        <main id="ftco-main" tabindex="-1"><article class="article-container"><!-- a comment the search skips --><p>I write HTML and CSS. html!</p>
            <div class="card"><input type="checkbox"><p>More HTML here</p></div>
            <a href="http://evil.example">bad</a><a href="https://ok.example">ok</a><a article-link="mcs">next</a>
            <img id="bad-img" src="java script:alert(1)" onclick="x()"><img id="good-img" src="images/a.png" srcdoc="x">
            <script>window.injected = true;</script><iframe src="x"></iframe><object></object><embed>
        </article></main>
        <footer id="ftco-footer"></footer></body></html>`;

    // Opens the blog page on a URL and lets the article load; standalone runs the onload of js/standalone.js, as the browser would
    async function openBlog({ url = '/en/blog', body = blogBody, article = articleHtml, articles: blogArticles, session, before } = {}) {
        if (session) sessionStorage.setItem('currentHash', session);
        const app = loadApp({ body, url, route: 'blog', articles: blogArticles, before: () => {
            routeFetch({ 'functions/article': article });
            before?.();
        } });
        app.initBlogPage('en');
        scriptFor('js/standalone.js')?.onload?.();
        await flush(20);
        return app;
    }

    test('opens the presentation on a bare /blog, injects the sanitized article, and fills the sidebar', async () => {
        await openBlog();
        expect([...document.querySelectorAll('.nav-link')].map(link => link.getAttribute('href'))).toEqual(['/en#home-section', '/en#about-section', '/en#resume-section', '/en#services-section', '/en#projects-section', '/en#blog-section']);
        expect($('.nav-link').eq(5).hasClass('active')).toBe(true);
        expect(window.fetch).toHaveBeenCalledWith('https://nicoboga.netlify.app/.netlify/functions/article?filename=presentation_en.html');
        expect(sessionStorage.getItem('currentHash')).toBe('presentation');
        expect(window.location.hash).toBe('');
        expect(document.querySelectorAll('link[href="css/standalone.css"]')).toHaveLength(1);
        const shape = $('#article-shape');
        for (const selector of ['#ftco-navbar', '#ftco-footer', '#ftco-loader', '#ftco-visitor', '#skip-link', '#back-to-top', '#consent-banner', 'main', 'script', 'iframe', 'object', 'embed', 'style', 'link', 'meta']) {
            expect(shape.find(selector)).toHaveLength(0);
        }
        expect($('#bad-img').attr('src')).toBeUndefined();
        expect($('#bad-img').attr('onclick')).toBeUndefined();
        expect($('#good-img').attr('src')).toBe('images/a.png');
        expect($('#good-img').attr('srcdoc')).toBeUndefined();
        expect(shape.find('a').map((index, link) => link.getAttribute('href')).get()).toEqual(['/404', 'https://ok.example', '/en/blog#mcs']);
        // The <main> of the article page became a plain div, its article kept
        expect(shape.children('.article-main').children('.article-container')).toHaveLength(1);
        expect(shape.children().last().hasClass('kept')).toBe(true);
        expect(window.injected).toBeUndefined();
        expect(window.initArticle).toHaveBeenCalledWith(false);
        expect($('.about-author').hasClass('d-flex')).toBe(true);
        // One row per recent article, the newest first, each with the picture of its blog card, its title, its date and its own heading id
        const recent = recentTo('presentation');
        const rows = $('.recent-article');
        expect(rows).toHaveLength(recent.length);
        rows.each((index, row) => {
            expect($(row).find('.blog-img').attr('href')).toBe(`/en/blog#${recent[index].slug}`);
            expect($(row).find('.blog-img').attr('aria-labelledby')).toBe(`recent-article-heading-${index + 1}`);
            expect($(row).find('h4').attr('id')).toBe(`recent-article-heading-${index + 1}`);
            expect($(row).find('.blog-img')[0].style.backgroundImage).toBe(`url("images/blog/thumbnails/${recent[index].image}.avif")`);
            expect($(row).find('h4').text()).toBe(recent[index].title);
            expect($(row).find('.meta').text()).toBe(` date ${recent[index].date}`);
            expect($(row).find('.meta i').hasClass('icon-calendar')).toBe(true);
        });
        expect(recent.every(article => article.image)).toBe(true);
        // A plain tag links nowhere, a tag with an address links to it
        const tags = articles.find(article => article.slug === 'presentation').tags.map(tag => (typeof tag === 'string' ? [tag, '#'] : Object.entries(tag)[0]));
        expect($('.tagcloud a').map((index, link) => [[link.textContent, link.getAttribute('href')]]).get()).toEqual(tags);
        const diploma = $('.sidebar img');
        expect(diploma.attr('alt')).toBe('My diploma');
        expect(diploma.attr('width')).toBe('267');
        $('.nav-link').eq(1)[0].click();
        expect(sessionStorage.getItem('currentHash')).toBe('about-section');
    });

    test('loads the stylesheet of the articles when the page only preloads it', async () => {
        await openBlog({ body: `${blogBody}<link rel="preload" href="css/standalone.css" as="style">` });
        expect(document.querySelectorAll('link[rel="stylesheet"][href="css/standalone.css"]')).toHaveLength(1);
    });

    test('opens the article of the remembered slug, keeping the stylesheet and the script already on the page', async () => {
        // A bare article, without the navbar, loader, counter and footer of a whole page
        await openBlog({ session: 'mcs', article: '<article class="article-container"><p>MCS</p></article>', body: `${blogBody}<link rel="stylesheet" href="css/standalone.css"><script src="js/standalone.js"></script>` });
        expect(window.fetch).toHaveBeenCalledWith(expect.stringContaining('filename=mcs_en.html'));
        expect(document.querySelectorAll('link[href="css/standalone.css"]')).toHaveLength(1);
        expect(document.querySelectorAll('script[src="js/standalone.js"]')).toHaveLength(1);
        expect($('#article-shape .article-container').text()).toBe('MCS');
        expect($('.sidebar img')).toHaveLength(0);
        expect($('.recent-article .blog-img').map((index, link) => link.getAttribute('href')).get()).toEqual(recentTo('mcs').map(article => `/en/blog#${article.slug}`));
    });

    test('ignores a remembered section that is not an article, and opens the presentation', async () => {
        await openBlog({ session: 'blog-section' });
        expect(window.fetch).toHaveBeenCalledWith(expect.stringContaining('filename=presentation_en.html'));
    });

    test('drops the Recent Publications box when the open article is the only one or the only recent one, and shows the newest one when none is recent', async () => {
        await openBlog({ articles: articles.filter(article => article.slug === 'presentation') });
        expect($('.recent-articles')).toHaveLength(0);
        cleanUp();
        // The open presentation published today, the other article older than six months: not that older one
        const today = new Date().toISOString().slice(0, 10);
        await openBlog({ articles: articles.filter(article => ['presentation', 'mcs'].includes(article.slug)).map(article => (article.slug === 'presentation' ? { ...article, date: today } : article)) });
        expect($('.recent-articles')).toHaveLength(0);
        cleanUp();
        // Both older than six months: the newest one, mcs
        await openBlog({ articles: articles.filter(article => ['presentation', 'mcs'].includes(article.slug)) });
        expect($('.recent-article')).toHaveLength(1);
        expect($('.recent-article .blog-img').attr('href')).toBe('/en/blog#mcs');
    });

    test('shows the error, centered, for a broken link, an error answer, a missing script or an unknown slug', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const expectError = () => {
            expect($('#article-shape').hasClass('error-message')).toBe(true);
            expect($('#article-shape').text()).toBe(window.i18next.t('error-generic'));
            expect(document.body.classList.contains('article-error')).toBe(true);
            expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
            expect($('.about-author').hasClass('d-flex')).toBe(true);
        };
        await openBlog({ article: "<p>It seems you've hit a broken link or the page has moved</p>" });
        expectError();
        await openBlog({ article: '{"error":"Internal error"}' });
        expectError();
        const app = loadApp({ body: blogBody, url: '/en/blog#mcs', route: 'blog', before: () => routeFetch({ 'functions/article': articleHtml }) });
        app.initBlogPage('en');
        scriptFor('js/standalone.js').onerror();
        await flush(20);
        expectError();
        await openBlog({ url: '/en/blog#unknown', before: () => routeFetch({ 'functions/article': new Error('404') }) });
        expectError();
        expect($('.sidebar')).toHaveLength(0);
        expect(log).toHaveBeenCalled();
    });

    test('shows the error without a fetch when no slug is left at all', async () => {
        await openBlog({ before: () => jest.spyOn(history, 'replaceState').mockImplementation(() => {}) });
        expect(window.fetch).not.toHaveBeenCalled();
        expect($('#article-shape').hasClass('error-message')).toBe(true);
        expect($('.sidebar')).toHaveLength(0);
    });

    test('suggests keywords while typing, and highlights the one picked', async () => {
        jest.useFakeTimers();
        const app = await openBlog();
        const input = $('input[name="search-input"]');
        const suggestions = $('#search-suggestions');
        expect($('.icon-times').css('display')).toBe('none');
        input.val('htm').trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.find('li').map((index, item) => item.textContent).get()).toEqual(['HTML']);
        expect(suggestions.css('display')).not.toBe('none');
        expect($('.icon-times').css('display')).not.toBe('none');
        suggestions.find('li').trigger('mousedown');
        expect(input.val()).toBe('HTML');
        expect($('.article-container mark.highlight')).toHaveLength(3);
        // The cities of config.authorCities in package.json are keywords too
        const [city] = require('../../package.json').config.authorCities;
        input.val(city.toLowerCase()).trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.find('li').map((index, item) => item.textContent).get()).toContain(city);
        input.val('zzzz').trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.css('display')).toBe('none');
        input.val('').trigger('input');
        jest.advanceTimersByTime(300);
        expect(suggestions.css('display')).toBe('none');
        expect($('.icon-times').css('display')).toBe('none');
        input.val('css').trigger('input');
        jest.advanceTimersByTime(300);
        input.trigger('blur');
        expect(suggestions.css('display')).toBe('none');
        expect(app.getMessage('search-no-result')).toBeTruthy();
    });

    test('keeps the focus in the search field when the search icon is pressed, so Enter then goes on to the next occurrence', async () => {
        await openBlog();
        const input = $('input[name="search-input"]');
        const marks = () => $('.article-container mark.highlight');
        input.val('html');
        $('.search-form').trigger('submit');
        // The press on the icon doesn't take the focus out of the field
        const press = $.Event('mousedown');
        $('.icon-search').trigger(press);
        expect(press.isDefaultPrevented()).toBe(true);
        input[0].blur();
        $('.icon-search').trigger('click');
        expect(document.activeElement).toBe(input[0]);
        expect(marks().eq(0).hasClass('current-match')).toBe(true);
        input.trigger($.Event('keydown', { key: 'Enter' }));
        expect(marks().eq(1).hasClass('current-match')).toBe(true);
        input.trigger($.Event('keydown', { key: 'Enter' }));
        expect(marks().eq(2).hasClass('current-match')).toBe(true);
    });

    test('counts the occurrences on submit, goes from one to the next with the search icon, and resets', async () => {
        jest.useFakeTimers();
        await openBlog();
        const input = $('input[name="search-input"]');
        const info = $('#search-info');
        const marks = () => $('.article-container mark.highlight');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe('');
        input.val('html');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe('3 occurrences');
        expect($('.icon-search').hasClass('search-help')).toBe(true);
        jest.advanceTimersByTime(2500);
        expect($('.icon-search').hasClass('search-help')).toBe(false);
        $('.icon-search').trigger('click');
        expect(marks().eq(0).hasClass('current-match')).toBe(true);
        $('.icon-search').trigger('click');
        $('.icon-search').trigger('click');
        expect(marks().eq(2).hasClass('current-match')).toBe(true);
        expect($('.card input').prop('checked')).toBe(true);
        expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
        // Enter goes on to the next one, back to the first after the last
        input.trigger($.Event('keydown', { key: 'Enter' }));
        expect(marks().eq(0).hasClass('current-match')).toBe(true);
        input.val('css');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe('1 occurrence');
        input.val('nothing');
        $('.search-form').trigger('submit');
        expect(info.text()).toBe(window.i18next.t('search-no-result'));
        expect(info.hasClass('no-result')).toBe(true);
        // Without occurrences, the search icon submits the form again
        input.val('html');
        $('.icon-search').trigger('click');
        expect(info.text()).toBe('3 occurrences');
        // Every search puts the article back first, its glossary filters built again with none on
        expect(window.initGlossaryFilters).toHaveBeenCalledTimes(4);
        // Any other key puts the article back as it was
        input.trigger($.Event('keydown', { key: 'a' }));
        expect(marks()).toHaveLength(0);
        expect(window.initGlossaryFilters).toHaveBeenCalledTimes(5);
        expect(info.css('display')).toBe('none');
        input.val('html');
        $('.search-form').trigger('submit');
        $('.icon-times').trigger('click');
        expect(input.val()).toBe('');
        expect(marks()).toHaveLength(0);
        expect(info.text()).toBe('');
        expect($('.icon-times').css('display')).toBe('none');
        expect(window.initGlossaryFilters).toHaveBeenCalledTimes(7);
    });

    test('leaves the page alone when the search is reset or run before an article is loaded', async () => {
        const app = loadApp({ body: blogBody, url: '/en/blog', route: 'blog' });
        app.initBlogPage('en');
        app.highlightKeywords(['html']);
        app.scrollToNextHighlight();
        $('.icon-times').trigger('click');
        expect($('#article-shape .kept')).toHaveLength(1);
    });

    test('opens the recent article on a plain click, reloading the page for its hash', async () => {
        jest.useFakeTimers();
        await openBlog();
        jest.spyOn(console, 'error').mockImplementation(() => {});
        const event = $.Event('click');
        $('.recent-article .blog-img').first().trigger(event);
        expect(event.isDefaultPrevented()).toBe(true);
        expect(window.location.hash).toBe(`#${recentTo('presentation')[0].slug}`);
        jest.advanceTimersByTime(150);
    });
});
