// The blog page: the search in the article, the article injected and its sidebar
import { appAllSections, appArticles, appBlogSection, appMetaJson, clearUrlPath, debounce, getMessage, getSlugFromUrl, saveHashToSession } from './helpers.js';

/* The search in the article of the blog page */

const appKeywords = [
    // Frontend
    "HTML",
    "CSS",
    "JavaScript",
    "TypeScript",
    "Next.js",
    "Vue.js",
    "Nuxt.js",
    "React",
    "Angular",
    "Bootstrap",
    // Backend
    "C",
    "C#",
    "C++",
    ".NET",
    ".NET Core",
    ".NET Framework",
    "Node",
    "Express.js",
    "PHP",
    "Laravel",
    "Symfony",
    "Python",
    "Django",
    "FastAPI",
    "Flask",
    "Delphi",
    "Pascal",
    "Ruby",
    "Ruby on Rails",
    "Java",
    "Spring",
    "Spring Boot",
    "Hibernate",
    // Database
    "MySQL",
    "Entity Framework",
    "PostgreSQL",
    "MongoDB",
    "SQLite",
    "SQL",
    "NoSQL",
    "Oracle",
    "Cassandra",
    "Neo4j",
    "Firebase",
    "Elasticsearch",
    "Supabase",
    "SQL Server",
    // Tools & Deployment
    "Git",
    "GitHub",
    "GitLab",
    "Git Bash",
    "Bitbucket",
    "SVN",
    "Gitea",
    "Source Tree",
    "Kibana",
    "Fork",
    "CI/CD",
    "CI",
    "CD",
    "VM",
    "Artifactory",
    "JFrog",
    "Docker",
    "Vercel",
    "Netlify",
    "AWS",
    "Heroku",
    "DigitalOcean",
    "Cloudflare",
    "Google Analytics",
    // Big Data & Visualization
    "Spark",
    "Hadoop",
    "HDFS",
    "DataViz",
    "Cycle en V",
    "V Model",
    "CRM",
    "Warehouse",
    "Grafana",
    "Tensorflow",
    "Snowflake",
    "Power BI",
    // Mobile & API
    "React Native",
    "Xamarin",
    "Expo",
    "Android",
    "Samsung",
    "Play Store",
    "Apple Store",
    "Apple",
    "IOS",
    "Flutter",
    "REST",
    "API",
    "REST API",
    "API REST",
    "GraphQL",
    // UI/UX & Design
    "Figma",
    "Adobe",
    "Canva",
    "UI/UX",
    "UI",
    "UX",
    "Design",
    "Responsive Design",
    // Concepts & Good pratices
    "SEO",
    "Docstring",
    "Framework",
    "ORM",
    "MVC",
    "MTV",
    "Template",
    "Model",
    "View",
    "Controller",
    "Pattern",
    "Microservice",
    "Monolitique",
    "Monolithic",
    "Package",
    "Module",
    "Performance",
    "Clean Code",
    "Design Patterns",
    "Agile",
    "Scrum",
    "Singleton",
    "TDD",
    // Tests
    "Jest",
    "Pytest",
    "Unittest ",
    "Cypress",
    "Playwright",
    "Robot Framework",
    "Selenium",
    "Postman",
    "PowerShell",
    // OS
    "Windows",
    "Linux",
    "Unix",
    "Mac",
    "Debian",
    "Ubuntu",
    "Mac OS",
    "Kernel",
    // Cyber
    "OWASP",
    "JWT",
    "OAuth2",
    "HTTP",
    "HTTPS",
    "CSP",
    "VPN",
    "Fortinet",
    "Helmet.js",
    "CSRF",
    "XSS",
    "SQL Injection",
    "Injection SQL",
    "SQLi",
    "Nginx",
    "Apache",
    "Kerberos",
    "XAMPP",
    "SSL",
    "TLS",
    "SNMP",
    "SFTP",
    "Burp Suite",
    "Bash",
    "Kali",
    "CMD",
    "Avast",
    "Metasploit",
    "Nmap",
    "Wireshark",
    "HSM",
    "Snyk",
    // Social Media & Recruitment
    "Welcome to the Jungle",
    "Indeed",
    "LinkedIn",
    "YouTube",
    "Instagram",
    "Red Hat",
    "Facebook",
    "Whatsapp",
    "Messenger",
    "Twitter",
    "X",
    "Snapchat",
    "Tik Tok",
    "Le Wagon",
    "Medium",
    "Survey Magazine",
    "OpenClassrooms",
    // Main Cities, from config.authorCities of package.json (the author-cities meta of base.njk)
    ...appMetaJson('author-cities', []),
    // Editor Softwares
    "Ethnos",
    "Web Reports",
    "Net-Survey",
    "Mobi-Survey",
    "Teexma",
    // Browsers
    "Google Chrome",
    "Chrome",
    "Chromium",
    "Brave",
    "Opera",
    "Google",
    "Mozilla",
    "Firefox",
    "Mozilla Firefox",
    "Safari",
    "Ecosia",
    "Edge",
    "Microsoft",
    "Microsoft Edge",
    "Internet Explorer",
    "IE",
    "Internet"
];

let originalArticleContent = '';
let indexSearchOccurence = -1;

export function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

// Keeps the injected article as it is before any highlight
function rememberArticle() {
    originalArticleContent = $('.article-container').html();
}

// Puts the injected article back as it was before any highlight; the chips of its glossary filters (initGlossaryFilters of js/standalone.js) come back without their listeners, so they are built again, every filter off: a search always runs on every definition
function restoreArticleContent() {
    $('.article-container').html(originalArticleContent);
    initGlossaryFilters();
}

export function highlightKeywords(keywords) {
    if (!originalArticleContent) return;
    restoreArticleContent();
    $('.article-container').contents().each(function recurse() {
        if (this.nodeType === 3) {
            let text = this.nodeValue;
            keywords.forEach(keyword => {
                const regex = new RegExp(String.raw`(^|\s|[.,!?;:"'()\[\]{}<>])(${escapeRegExp(keyword)})(?=\s|[.,!?;:"'()\[\]{}<>]|$)`, 'gi');
                text = text.replace(regex, (match, p1, p2) => `${p1}<mark class="highlight">${p2}</mark>`);
            });
            if (text !== this.nodeValue) {
                const $frag = $('<span>').html(text);
                $(this).replaceWith($frag);
            }
        } else if (this.nodeType === 1) {
            $(this).contents().each(recurse);
        }
    });
}

// The FAQ accordion (css/standalone.css) hides a closed card's body with display: none, so a mark inside it has no box to scroll to: open its card first.
function scrollToHighlight($mark) {
    $mark.closest('.card').children('input[type="checkbox"]').prop('checked', true);
    $mark.addClass('current-match')[0].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
}

export function scrollToNextHighlight() {
    const $marks = $('.article-container mark.highlight');
    if ($marks.length === 0) return;
    indexSearchOccurence++;
    if (indexSearchOccurence >= $marks.length) {
        indexSearchOccurence = 0;
    }
    $marks.removeClass('current-match');
    scrollToHighlight($marks.eq(indexSearchOccurence));
}

// The search box of the blog sidebar: suggestions while typing, the matches highlighted in the article, then gone through one by one
function initArticleSearch() {
    const $searchForm = $('.search-form');
    const $searchInput = $('input[name="search-input"]');
    const $suggestions = $('#search-suggestions');
    const $resetSpan = $('.icon-times');
    const $searchSpan = $('.icon-search');
    const $searchInfo = $('#search-info');

    // Points the visitor at the search icon: clicking it again (or pressing Enter) jumps to the next occurrence.
    function pulseSearchButton() {
        $searchSpan.addClass('search-help');
        setTimeout(() => {
            $searchSpan.removeClass('search-help');
        }, 2500);
    }

    $resetSpan.hide();
    $suggestions.hide();

    const searchHandler = debounce(function () {
        if ($searchInput.val().length > 0) {
            $resetSpan.show();
        } else {
            $resetSpan.hide();
        }

        const query = $searchInput.val().toLowerCase().trim();
        $suggestions.empty();

        if (!query) {
            $suggestions.hide();
            return;
        }

        const matches = appKeywords.filter(item =>
            item.toLowerCase().includes(query)
        );

        if (matches.length === 0) {
            $suggestions.hide();
            return;
        }

        matches.forEach(item => {
            $('<li>')
                .text(item)
                .on('mousedown', function () {
                    $searchInput.val(item);
                    $suggestions.empty().hide();
                    highlightKeywords([item]);
                })
                .appendTo($suggestions);
        });

        $suggestions.stop(true, true).fadeIn(150);
    }, 300);

    $searchInput.on('input', searchHandler);

    $searchInput.on('blur', function () {
        $suggestions.fadeOut(150);
    });

    $searchInput.on('keydown', function (event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            $searchSpan.trigger('click');
        } else {
            restoreArticleContent();
            $searchInfo.hide().removeClass('no-result').text('');
        }
    });

    $searchForm.on('submit', function (event) {
        event.preventDefault();
        const query = $searchInput.val().trim();
        if (!query) return;
        $suggestions.empty().hide();
        highlightKeywords([query]);
        $searchInfo.show().removeClass('no-result');
        indexSearchOccurence = -1;
        const countHighLight = $('.article-container mark.highlight').length;
        if (countHighLight > 0) {
            // Only report the count here: the next click on the search icon goes to the first occurrence (indexSearchOccurence is -1).
            $searchInfo.text(getMessage('search-count', { count: countHighLight }));
            pulseSearchButton();
        } else {
            $searchInfo.text(getMessage('search-no-result')).addClass('no-result');
        }
    });

    $resetSpan.on('click', function () {
        indexSearchOccurence = -1;
        $searchInput.val('').trigger('focus');
        $suggestions.empty().hide();
        if (originalArticleContent) {
            restoreArticleContent();
        }
        $(this).hide();
        $searchInfo.text('').removeClass('search-no-result');
    });

    // The icon is no focusable control: a press on it would move the focus out of the field, where Enter no longer goes on to the next occurrence; keep it in the field
    $searchSpan.on('mousedown', function (event) {
        event.preventDefault();
    });

    $searchSpan.on('click', function () {
        $searchInput.trigger('focus');
        // No count shown yet: nothing searched, or nothing found
        if (!$searchInfo.text() || $searchInfo.hasClass('no-result')) {
            $searchForm.trigger('submit');
        } else {
            scrollToNextHighlight();
        }
    });
}

/* The blog page: the article injected and its sidebar */

// The articles of the last months months, the newest first as _data/articles.json lists them, or the newest article alone when none is that recent; the open one left out, so none at all when it is the only recent one
export function getRecentArticles(months, today = new Date()) {
    const currentSlug = getSlugFromUrl() || getHashFromSession();
    const since = new Date(today);
    since.setMonth(since.getMonth() - months);
    const recent = appArticles.filter(article => new Date(article.date) >= since);
    return (recent.length ? recent : appArticles.slice(0, 1)).filter(article => article.slug !== currentSlug);
}

export function getCurrentArticle() {
    const currentSlug = getSlugFromUrl() || getHashFromSession();
    return appArticles.find(article => article.slug === currentSlug);
}

export function initBlogPage(langPage) {
    $('.nav-link:not(.mouse-icon, #word-of-day-link)').each(function (index, navLink) {
        navLink.href = `/${langPage}#${appAllSections[index]}`;
        navLink.addEventListener('click', function () {
            saveHashToSession(appAllSections[index]);
        });
    });

    $(`.nav-link[href*="${appBlogSection}"]`).addClass('active');

    // A bare /blog (direct link, bookmark, Lighthouse) shows the presentation article, which _includes/head-links.html preloads, instead of the error; an unknown #slug still errors.
    if (!window.location.hash && !getCurrentArticle()) {
        history.replaceState(null, null, `${window.location.pathname}#presentation`);
    }

    const currentArticle = getCurrentArticle();

    if (currentArticle) {
        initArticleSearch();

        // One copy of the model row of the Recent Publications box per recent article, with the picture of its blog card, then the model goes; the whole box goes when the blog holds no other article
        const $recentModel = $('.recent-article').first();
        const recentArticles = getRecentArticles(Number($('.recent-articles').data('recent-months')));
        recentArticles.forEach((article, index) => {
            const $row = $recentModel.clone();
            const headingId = `recent-article-heading-${index + 1}`;
            const articleUrl = `/${langPage}/blog#${article.slug}`;
            // Real href for middle-click / new tab; a plain click only changes the hash on this same page, hence the reload.
            $row.find('.blog-img').attr({ href: articleUrl, 'aria-labelledby': headingId }).css('background-image', `url(images/blog/thumbnails/${article.image}.avif)`).on('click', function (event) {
                event.preventDefault();
                window.location.href = articleUrl;
                setTimeout(() => location.reload(), 150);
            });
            $row.find('h4').attr('id', headingId).text(article.title);
            $row.find('.meta')
                .text(convertDate(article.date, langPage))
                .prepend($('<i>', { 'class': 'icon-calendar' }), ' ');
            $row.insertBefore($recentModel);
        });
        $recentModel.remove();
        if (!recentArticles.length) {
            $('.recent-articles').remove();
        }

        const $tagCloud = $('.tagcloud');
        $tagCloud.empty();
        const tags = currentArticle.tags;
        $.each(tags, function (index, tag) {
            const tagName = typeof tag === 'string' ? tag : Object.keys(tag)[0];
            const tagLink = typeof tag === 'string' ? '#' : tag[tagName];
            const $a = $('<a></a>')
                .attr('href', tagLink)
                .addClass('tag-cloud-link')
                .text(tagName);
            $tagCloud.append($a);
        });
    } else {
        $('.sidebar').remove();
    }

    const articleShape = $('#article-shape');
    const hashLink = window.location.hash ? getSlugFromUrl() : '';
    const errorArticle = getMessage('error-generic');
    // Centered (body.article-error, css/app.css) and red (.error-message) instead of the normal top-left, sidebar-flanked article layout. The fetched article's real height is gone, so the page collapses to a couple lines - without the scroll reset the visitor stays scrolled where they were, with the (now much higher up) footer and blank space below it.
    const showArticleError = () => {
        articleShape.addClass('error-message').text(errorArticle);
        document.body.classList.add('article-error');
        window.scrollTo(0, 0);
    };
    const host = window.location.origin;
    // getHashFromSession() is shared with the nav links' section hash
    // (e.g. "blog-section"), so a stale value from browsing the main nav
    // must not be mistaken for a remembered article slug.
    const sessionHash = getHashFromSession();
    const isSessionArticle = appArticles.some(article => article.slug === sessionHash);
    const currentHash = hashLink || (isSessionArticle ? sessionHash : '');

    if (currentHash) {
        saveHashToSession(currentHash);
        clearUrlPath();

        // The blog page's <head> never loads standalone.css/js, needed by injected articles (career timeline, cards, accordion...).
        // The blog page only preloads them (_includes/head-links.html): a preload link applies nothing, so only a stylesheet link counts as already there
        if (!document.querySelector('link[rel="stylesheet"][href="css/standalone.css"]')) {
            const standaloneCss = document.createElement('link');
            standaloneCss.rel = 'stylesheet';
            standaloneCss.href = 'css/standalone.css';
            document.head.appendChild(standaloneCss);
        }

        const standaloneJsReady = document.querySelector('script[src="js/standalone.js"]')
            ? Promise.resolve()
            : new Promise((resolve, reject) => {
                const standaloneJs = document.createElement('script');
                standaloneJs.src = 'js/standalone.js';
                standaloneJs.onload = resolve;
                standaloneJs.onerror = () => reject(new Error('Failed to load js/standalone.js'));
                document.head.appendChild(standaloneJs);
            });

        const urlArticle = `${host}/.netlify/functions/article?filename=${currentHash}_${langPage}.html`;

        // Fetched directly (no hidden trigger <iframe>): article responses
        // carry frame-ancestors 'none', so framing them only logged a CSP
        // violation and a second request for the URL fetch() already loads.
        Promise.all([fetch(urlArticle).then(response => response.text()), standaloneJsReady])
            .then(([html]) => {
                if (html.includes("It seems you've hit a broken link or the page has moved") || html.toLowerCase().includes('"error"')) {
                    throw new Error("Resource not found"); // Catch directly to show error message when fetch redirects to 404 page
                }

                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');

                // Stable ids, not the guessed .header/.footer classes those
                // elements never actually carry (#ftco-navbar / #ftco-footer)
                // - the old selectors silently matched nothing, so the fetched
                // article's own nav and footer (with its copyright) stayed in.
                const header = doc.querySelector('#ftco-navbar');
                if (header) header.remove();

                const footer = doc.querySelector('#ftco-footer');
                if (footer) footer.remove();

                // The fetched article is a full standalone page: its own
                // #ftco-loader ships "shown" (only ever dismissed once, by
                // the *current* page's copy, right after initial load) and
                // its #ftco-visitor is a duplicate counter. Left in, the
                // injected loader sits fixed/fullscreen over the article
                // forever, hiding the content behind a blank overlay.
                const injectedLoader = doc.querySelector('#ftco-loader');
                if (injectedLoader) injectedLoader.remove();

                const injectedVisitor = doc.querySelector('#ftco-visitor');
                if (injectedVisitor) injectedVisitor.remove();

                // Its skip link, scroll button and consent banner too: the blog page has its own, and a second #back-to-top or #consent-banner would sit fixed over the first without any listener
                doc.querySelectorAll('#skip-link, #back-to-top, #consent-banner').forEach(el => el.remove());

                // Its <main> turned into a plain .article-main (css/app.css keeps its layout): inside the main of the blog page, it made a second #ftco-main and a nested main landmark
                const injectedMain = doc.querySelector('#ftco-main');
                if (injectedMain) {
                    const wrapper = doc.createElement('div');
                    wrapper.className = 'article-main';
                    wrapper.append(...injectedMain.childNodes);
                    injectedMain.replaceWith(wrapper);
                }

                // Strip elements and attributes that could execute script.
                // Article HTML is first-party - the function validates the
                // filename against a strict allowlist - so this is defense in depth.
                doc.querySelectorAll('script, iframe, object, embed, link, style, meta').forEach(el => el.remove());

                doc.querySelectorAll('*').forEach(el => {
                    [...el.attributes].forEach(attr => {
                        const name = attr.name.toLowerCase();
                        const value = attr.value.replace(/\s+/g, '').toLowerCase();
                        const isUrlAttr = ['src', 'xlink:href', 'action', 'formaction'].includes(name);
                        const isDangerousUrl = /^(javascript|data|vbscript):/.test(value);
                        if (name.startsWith('on') || name === 'srcdoc' || (isUrlAttr && isDangerousUrl)) {
                            el.removeAttribute(attr.name);
                        }
                    });
                });

                // Sanitize anchor hrefs to prevent open redirects
                const links = doc.querySelectorAll('a[href]');
                links.forEach(link => {
                    const href = link.getAttribute('href');
                    if (!href.startsWith('https')) {
                        link.setAttribute('href', appRoutes.error404);
                    }
                });

                // Insert the already-parsed and sanitized nodes directly, keeping
                // whatever markup #article-shape already held after them. Avoids
                // re-serializing to an HTML string and re-parsing it at a .html() sink.
                const sanitizedNodes = Array.from(doc.body.childNodes);
                const existingShapeContent = articleShape.contents().detach();
                articleShape.empty();
                sanitizedNodes.forEach(node => articleShape[0].appendChild(node));
                articleShape.append(existingShapeContent);

                initArticle(false);
                $('a[article-link]').each(function () {
                    const articleId = $(this).attr('article-link');
                    $(this).attr('href', `/${langPage}/blog#${articleId}`);
                });
                rememberArticle();
            })
            .catch(error => {
                console.error(error);
                showArticleError();
            })
            .finally(() => {
                $('.about-author').removeClass('d-none').addClass('d-flex');
            });
    } else {
        showArticleError();
    }

    if (currentHash === "presentation") {
        const $sidebarBox = $('<div>', {
            class: 'sidebar-box'
        });
        const $imgDiploma = $('<img>', {
            src: 'images/profile/diploma.avif',
            // The alt text is translated in _data/blog.json and passed on by the sidebar.
            alt: $('.sidebar').data('diplomaAlt'),
            class: 'img-fluid',
            css: {
                display: 'none'
            }
        // Its displayed size, which reserves the space before it loads (the file is twice as large for high-density screens); set with attr because width and height in the props object would become inline styles.
        }).attr({ width: 267, height: 400 });
        $sidebarBox.append($imgDiploma);
        $('.sidebar').append($sidebarBox);
        $imgDiploma.fadeIn(600);
    }
}
