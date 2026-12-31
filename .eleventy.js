const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");
const { hideFolders } = require("./hide-folders");
const toml = require("toml");
const pkg = require("./package.json");
const experiencePeriod = require("./experience-period");
const glossaryWords = require("./articles/glossary-words");
const includesFolder = "_includes";
const allowedDirs = new Set([".", includesFolder, "articles", "projects"]);
// npm run dev serves the output folder; npm run build compiles html in place (article.mts reads it off disk).
const isPreview = Boolean(process.env.ELEVENTY_PREVIEW);
// ELEVENTY_OUTPUT moves a preview build to a folder of reports/ (the Cypress build, away from the .eleventy/ that npm run dev:watch rewrites); any other value is ignored, since every build starts by deleting its output folder
const outputFolder = isPreview && /^reports\/[\w/-]+$/.test(process.env.ELEVENTY_OUTPUT ?? "") ? process.env.ELEVENTY_OUTPUT : ".eleventy";
const passthroughDirs = ["images", "css", "js", "fonts", "docs/public", "videos"];
const passthroughFiles = [
    "_redirects",
    "_headers",
    "service-worker.js",
    "site.webmanifest",
    "robots.txt",
    // Search Console token - keep this exact path (else it compiles to /googled.../index.html).
    "googled72e0253bbe65a2f.html",
    "favicon.ico",
    "favicon-16x16.png",
    "favicon-32x32.png",
    "apple-touch-icon.png",
    "android-chrome-192x192.png",
    "android-chrome-512x512.png",
    "package.json"
];

// /sitemap.xml is built here from package.json "routes" (shared with
// gen-redirects.js; a plain require, not an Eleventy _data file - that would need
// "njk" back and the cascade only reaches templates).
//   locales    - language -> BCP-47 tag; its keys are the language list
//   defaultLang - "/" redirect + hreflang x-default
//   authorLang  - the author's own language (vs. the deployed default)
// Add a language: add its config.locales entry + create the *_<lang>.html files.
// The address of the deployed site, the homepage of package.json
const site = pkg.homepage;
const { locales, defaultLang, authorLang, cvLinks, appRoutes, authorCities, botpress, profile, analyticsId, calendly, contactAttachment, careerSlide, recentMonths, socials, qrCodes } = pkg.config;
// The sections, the pages of the root served at /<lang>/<name> from <name>_<lang>.html: the routes of config.appRoutes except the home and the 404 page
const sections = Object.keys(appRoutes).filter(name => !["index", "error404"].includes(name));
const langs = Object.keys(locales);
for (const lang of [defaultLang, authorLang]) {
    if (!locales[lang]) {
        throw new Error(`package.json config: "${lang}" is not a key of config.locales`);
    }
}

// <lastmod> per url = last commit date of the page's own source file (git log;
// today when unavailable). Netlify's clone is full history, so this resolves there.
const dateCache = new Map();
function gitDate(file) {
    if (dateCache.has(file)) {
        return dateCache.get(file);
    }
    let date = new Date().toISOString().slice(0, 10);
    try {
        const out = execSync(`git log -1 --format=%cs -- "${file}"`, {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"]
        }).trim();
        if (out) {
            date = out;
        }
    } catch {
        // keep the today fallback
    }
    dateCache.set(file, date);
    return date;
}

// The same page in every language. `neutralPath` (home only, "/") also becomes the
// x-default target and gets its own <url>. All entries share the full alternates set.
function localised(toPath, toFile, neutralPath) {
    const alternates = [
        ...langs.map(lang => ({ hreflang: lang, href: site + toPath(lang) })),
        { hreflang: "x-default", href: site + (neutralPath || toPath(defaultLang)) }
    ];
    const urls = langs.map(lang => ({
        loc: site + toPath(lang),
        lastmod: gitDate(toFile(lang)),
        alternates
    }));
    if (neutralPath) {
        urls.unshift({ loc: site + neutralPath, lastmod: urls[0].lastmod, alternates });
    }
    return urls;
}

function buildSitemap() {
    return [
        ...localised(lang => `/${lang}`, lang => `index_${lang}.html`, "/"),
        ...sections.flatMap(slug =>
            localised(lang => `/${lang}/${slug}`, lang => `${slug}_${lang}.html`)),
        ...projects.flatMap(slug =>
            localised(lang => `/${lang}/${slug}`, lang => `projects/${slug}_${lang}.html`)),
        ...articles.flatMap(slug =>
            localised(
                lang => `/.netlify/functions/article?filename=${slug}_${lang}.html`,
                lang => `articles/${slug}_${lang}.html`
            ))
        // /404 omitted: it's an error page, not content.
    ];
}

const xmlEscape = s => String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function sitemapXml(urls) {
    const body = urls.map(u => {
        const lines = [
            "    <url>",
            `        <loc>${xmlEscape(u.loc)}</loc>`,
            `        <lastmod>${u.lastmod}</lastmod>`
        ];
        for (const a of u.alternates) {
            lines.push(`        <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${xmlEscape(a.href)}"/>`);
        }
        lines.push("    </url>");
        return lines.join("\n");
    }).join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>
`;
}

// Read at each call rather than required, so npm run dev:watch picks up a change of _data.
const readData = name => JSON.parse(fs.readFileSync(path.join(__dirname, "_data", `${name}.json`), "utf8"));
// The pages of the articles and of the projects, from their data rather than a list of package.json: the slugs of _data/articles.json, and the projects whose card opens a page of its own
const articles = readData("articles").map(article => article.slug);
const projects = require("./projects/resolve-projects")(readData("projects").cards);
const inLang = (value, lang) => (value && typeof value === "object" && lang in value ? value[lang] : value);
// Strip tags until none is left: one pass would rebuild a tag split around another one ("<scr<b>ipt>" -> "<script>"), then drop any lone "<" or ">".
function plainText(html) {
    let text = String(html);
    let previous;
    do {
        previous = text;
        text = text.replaceAll(/<[^<>]*>/g, "");
    } while (text !== previous);
    return text.replaceAll(/[<>]/g, "").replaceAll("&quot;", '"').replaceAll("&amp;", "&").replaceAll(/\s+/g, " ").trim();
}
const tagName = (tag, lang) => {
    if (typeof tag === "string") return tag;
    if ("name" in tag) return inLang(tag.name, lang);
    return lang in tag ? tag[lang] : Object.keys(tag)[0];
};

function jsonLd({ page, lang, title, description, image, author }) {
    const parts = page.fileSlug.split("_");
    parts.pop();
    const slug = parts.join("_");
    const inLanguage = locales[lang].replace("_", "-");
    const person = { "@type": "Person", "@id": `${site}/#person`, name: author, url: `${site}/${lang}`, sameAs: socials.map(s => s.href) };
    let data = null;
    // Home: who the author is, and the site itself
    if (slug === "index") {
        const hero = readData("hero")[lang];
        let roles = [];
        // No hero texts in this language, or no roles: no job title
        if (hero?.roles) {
            try {
                roles = JSON.parse(plainText(hero.roles));
            } catch {
                // Roles that are not JSON: no job title either
            }
        }
        // Every school of the resume's education, with its link in the page's language; none when the resume has no education key
        const alumniOf = (readData("resume").education ?? []).map(school => ({ "@type": "EducationalOrganization", name: school.school, url: inLang(school.href, lang) }));
        data = {
            "@graph": [
                { ...person, jobTitle: roles[0]?.replace(/\.$/, ""), description: plainText(description), alumniOf },
                { "@type": "WebSite", "@id": `${site}/#website`, name: pkg.name, url: site, inLanguage: langs.map(code => locales[code].replace("_", "-")), author: { "@id": `${site}/#person` } }
            ]
        };
    }
    // Blog: the list of the articles
    else if (slug === "blog") {
        data = {
            "@type": "Blog",
            name: plainText(title),
            description: plainText(description),
            url: `${site}/${lang}/blog`,
            inLanguage,
            author: person,
            blogPost: readData("articles").map(article => ({ "@type": "BlogPosting", headline: inLang(article.title, lang), datePublished: article.date, url: `${site}/${lang}/blog#${article.slug}` }))
        };
    }
    // Article: its title, date, tags and excerpt from _data, at the URL of the sitemap
    else if (page.inputPath.includes("/articles/")) {
        const article = readData("articles").find(a => a.slug === slug);
        if (article) {
            data = {
                "@type": "BlogPosting",
                headline: inLang(article.title, lang),
                description: plainText(description),
                datePublished: article.date,
                inLanguage,
                keywords: article.tags.map(tag => tagName(tag, lang)).join(", "),
                image,
                url: `${site}/.netlify/functions/article?filename=${slug}_${lang}.html`,
                mainEntityOfPage: `${site}/${lang}/blog#${slug}`,
                author: person
            };
        }
    }
    // Project: its name and the page
    else if (page.inputPath.includes("/projects/")) {
        data = { "@type": "CreativeWork", name: plainText(title), description: plainText(description), url: `${site}/${lang}/${slug}`, inLanguage, image, author: person };
    }
    // Escape "<" so no value can close the <script> element
    return data ? JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", String.raw`\u003c`) : "";
}

// Width and height of a PNG of the site, read from its IHDR chunk, for og:image:width and og:image:height; null for any other image, and a share image of the site missing from the repository fails the build rather than publish a broken og:image
function pngSize(url) {
    if (!url.startsWith(`${site}/`) || !url.endsWith(".png")) return null;
    const header = fs.readFileSync(path.join(__dirname, url.slice(site.length + 1)));
    return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
}

// The Open Graph tags of a page, as [property, content] pairs: the page and its languages, its share image, and for an article its date, author and tags (ogp.me)
function openGraph({ page, lang, title, description, image, siteName }) {
    const parts = page.fileSlug.split("_");
    parts.pop();
    const slug = parts.join("_");
    const isArticle = page.inputPath.includes("/articles/");
    let url = `${site}/${lang}${slug === "index" ? "" : `/${slug}`}`;
    if (isArticle) url = `${site}/${lang}/blog#${slug}`;
    if (page.fileSlug === "404") url = `${site}/404`;
    const ogTitle = plainText(title || siteName);
    const article = isArticle && readData("articles").find(a => a.slug === slug);
    const tags = [
        ["og:site_name", siteName],
        ["og:title", ogTitle],
        ["og:image", image],
        ["og:type", isArticle ? "article" : "website"],
        ["og:url", url],
        ["og:description", plainText(description)],
        ["og:locale", locales[lang]],
        ...langs.filter(code => code !== lang).map(code => ["og:locale:alternate", locales[code]]),
        ["og:image:alt", ogTitle]
    ];
    const size = pngSize(image);
    if (size) tags.push(["og:image:type", "image/png"], ["og:image:width", String(size.width)], ["og:image:height", String(size.height)]);
    if (article) {
        tags.push(["article:published_time", article.date], ["article:author", `${site}/${lang}`]);
        for (const tag of article.tags) tags.push(["article:tag", tagName(tag, lang)]);
    }
    return tags;
}

// feed/<id>.jpg, the picture of each article card (images/blog/thumbnails/<id>.avif) as a JPEG of 1200 px wide at most for the Atom feeds, since not every feed reader decodes AVIF; a card without its picture fails the build
async function writeFeedPictures() {
    const sharp = require("sharp");
    const folder = path.join(__dirname, "feed");
    fs.mkdirSync(folder, { recursive: true });
    await Promise.all(readData("blog").entries.map(({ id }) => sharp(path.join(__dirname, "images", "blog", "thumbnails", `${id}.avif`))
        .resize({ width: 1200, withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toFile(path.join(folder, `${id}.jpg`))));
}

// The Atom feed of the blog in one language: each article's title, dates, excerpt and tags, linked to its place in the blog.
function feedXml(lang, author) {
    const blog = readData("blog");
    const atomDate = day => `${day}T00:00:00Z`;
    const entries = readData("articles").map((article, index) => {
        const link = `${site}/${lang}/blog#${article.slug}`;
        // The card at the same position (its id is the card image, not the slug)
        const excerpt = blog.entries[index]?.excerpt;
        // The card picture as a JPEG (writeFeedPictures), read as Media RSS by Feedly and as an enclosure by the others
        const picture = `feed/${blog.entries[index]?.id}.jpg`;
        const image = `${site}/${picture}`;
        const categories = article.tags.map(tag => `        <category term="${xmlEscape(tagName(tag, lang))}"/>`);
        const updated = gitDate(`articles/${article.slug}_${lang}.html`);
        return {
            updated,
            xml: [
                "    <entry>",
                `        <title>${xmlEscape(inLang(article.title, lang))}</title>`,
                `        <link rel="alternate" type="text/html" href="${xmlEscape(link)}"/>`,
                `        <link rel="enclosure" type="image/jpeg" href="${xmlEscape(image)}" length="${fs.statSync(path.join(__dirname, picture)).size}"/>`,
                `        <id>${xmlEscape(link)}</id>`,
                `        <published>${atomDate(article.date)}</published>`,
                `        <updated>${atomDate(updated)}</updated>`,
                ...(excerpt ? [`        <summary>${xmlEscape(plainText(inLang(excerpt, lang)))}</summary>`] : []),
                ...categories,
                `        <media:thumbnail url="${xmlEscape(image)}"/>`,
                `        <media:content url="${xmlEscape(image)}" medium="image" type="image/jpeg"/>`,
                "    </entry>"
            ].join("\n")
        };
    });
    const updated = entries.map(e => e.updated).sort().at(-1);
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xml:lang="${locales[lang].replace("_", "-")}">
    <title>${xmlEscape(pkg.name)} - Blog</title>
    <subtitle>${xmlEscape(blog.sectionText[lang].tagline)}</subtitle>
    <link rel="self" type="application/atom+xml" href="${site}/feed_${lang}.xml"/>
    <link rel="alternate" type="text/html" href="${site}/${lang}/blog"/>
    <id>${site}/${lang}/blog</id>
    <updated>${atomDate(updated)}</updated>
    <author>
        <name>${xmlEscape(author)}</name>
        <uri>${site}/${lang}</uri>
    </author>
${entries.map(e => e.xml).join("\n")}
</feed>
`;
}

// Public data for the Botpress chatbot (and anyone): the articles and the projects in every language, the same fields as list_articles and list_projects of the portfolio-dev MCP server, without anything read from git or a secret.
function apiData() {
    const both = value => Object.fromEntries(langs.map(lang => [lang, plainText(inLang(value, lang) ?? "")]));
    const cards = readData("blog").entries;
    const articleList = readData("articles").map((article, index) => ({
        slug: article.slug,
        date: article.date,
        readTime: cards[index]?.readTime ?? null,
        title: both(article.title),
        // The card at the same position (its id is the card image, not the slug)
        excerpt: both(cards[index]?.excerpt),
        tags: Object.fromEntries(langs.map(lang => [lang, article.tags.map(tag => tagName(tag, lang))])),
        url: Object.fromEntries(langs.map(lang => [lang, `${site}/${lang}/blog#${article.slug}`]))
    }));
    // What the Explore button of each card opens: its explore in _data/projects.json (checked by npm run check:content)
    const targetUrl = (target, lang) => {
        // An external page
        if (!target || /^https?:/.test(target)) return target ?? null;
        // A project page or an article of the blog
        return `${site}/${lang}/${target}`;
    };
    const projectData = readData("projects");
    const projectList = projectData.cards.map(card => ({
        id: card.id,
        title: plainText(inLang(card.title, defaultLang)),
        badge: plainText(card.badge ?? ""),
        // The kind of project in every language: school project, internship or permanent contract
        type: Object.fromEntries(langs.map(lang => [lang, projectData[lang].types[card.type] ?? null])),
        context: both(card.context),
        // Its period, or null for a card without a date
        date: card.date ? both(card.date) : null,
        description: both(card.description),
        // The stack as one line, the framework or version of a technology between brackets: C# (.NET Core), HTML, CSS
        technologies: (card.technologies ?? []).map(t => (t.detail ? `${t.label} (${t.detail})` : t.label)).join(", "),
        hasPage: projects.includes(card.explore),
        url: Object.fromEntries(langs.map(lang => [lang, targetUrl(card.explore, lang)]))
    }));
    const resume = readData("resume");
    const experienceList = resume.experiences.map(experience => {
        // Its first and last month, its length in months and whether it goes on at the build (experience-period.js), from the dates in the default language
        const period = experiencePeriod(inLang(experience.date, defaultLang), defaultLang);
        return {
            company: experience.company,
            title: both(experience.title),
            // Its contracts in order, an internship then a permanent position for instance
            type: Object.fromEntries(langs.map(lang => [lang, [experience.type].flat().map(type => resume[lang].types[type])])),
            mission: experience.mission ? Object.fromEntries(langs.map(lang => [lang, `${inLang(experience.mission, lang)} ${experience.missionCompany}`])) : null,
            city: experience.city,
            sector: Object.fromEntries(langs.map(lang => [lang, (experience.sector ?? []).map(sector => plainText(inLang(sector, lang)))])),
            date: both(experience.date),
            ...period,
            // What the resume section shows of it when its card is opened: its mission or field, then its lists (responsibilities, projects, results...) as "label: text" lines, with the space French puts before the colon
            details: Object.fromEntries(langs.map(lang => [lang, Object.fromEntries(Object.entries(experience.details?.[lang] ?? {}).map(([key, value]) => [key, Array.isArray(value) ? value.map(item => plainText(item?.label ? `${item.label}${lang === "fr" ? " : " : ": "}${item.text ?? ""}` : item)) : plainText(value)]))])),
            url: Object.fromEntries(langs.map(lang => [lang, `${site}/${lang}#resume-section`]))
        };
    });
    // The longest job, the "other" experiences (tutoring, student and sport roles) left out, so the chatbot names it without a hand-written instruction
    const jobs = experienceList.filter((_, index) => ![resume.experiences[index].type].flat().every(type => type === "other"));
    const longest = jobs.reduce((best, job) => (job.months > best.months ? job : best), jobs[0]);
    return {
        articles: { site, languages: langs, articles: articleList },
        projects: { site, languages: langs, projects: projectList },
        experiences: {
            site,
            languages: langs,
            builtOn: new Date().toISOString().slice(0, 10),
            // The companies of the experiences going on at the build, empty while Nicolas is looking for a job
            current: experienceList.filter(experience => experience.ongoing).map(experience => experience.company),
            longest: { company: longest.company, months: longest.months },
            experiences: experienceList
        }
    };
}

// The names of the companies, schools and other organizations of config.companies, config.schools and config.organizations in italics in a plain text of _data (skills tooltips and experiences), escaped first: the longest name first, so Bassetti Group is not cut into Bassetti; a name inside a word (CGI in CGIs) is left alone
// The CV of every language: its own page on CVDesignR and the date of its last change there (config.cvLinks of package.json), those of the default language when the CV does not exist in it
function cvLinksByLang(links, languages, fallback) {
    return Object.fromEntries(languages.map(lang => [lang, links[lang] ?? links[fallback]]));
}

function longDate(date, lang) {
    return new Date(date).toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" });
}

function italicNames(text, names = [...pkg.config.companies, ...pkg.config.schools, ...pkg.config.organizations]) {
    const escaped = String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const pattern = [...names].sort((a, b) => b.length - a.length).map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return escaped.replace(new RegExp(String.raw`(?<![\p{L}\p{N}])(${pattern.join("|")})(?![\p{L}\p{N}])`, "gu"), "<i>$1</i>");
}

// Whether this Node runs html-minifier, by the engines field of its package.json (>=22.13): the Node 20 job of the CI build doesn't
function minifierRuns(version = process.versions.node, engines = require("html-minifier/package.json").engines.node) {
    const [needMajor, needMinor] = engines.match(/>=\s*(\d+)\.(\d+)/).slice(1).map(Number);
    const [major, minor] = version.split(".").map(Number);
    return major > needMajor || (major === needMajor && minor >= needMinor);
}

// The Eleventy transform of every rendered page, never of the Nunjucks partials of _includes/ (a {% if %} between two attributes is not HTML): minified on every build, so npm run dev, the tests, the CI, the deploy previews and production read the same HTML; another file goes through untouched, a page the minifier cannot parse fails the build
async function formatHtml(content, outputPath, canMinify = minifierRuns()) {
    // Eleventy passes false for a template with permalink: false
    if (typeof outputPath !== "string" || !outputPath.endsWith(".html")) return content;
    // A Node the minifier doesn't run on (the Node 20 job of the CI build, which only checks that the build runs): the page as rendered
    if (!canMinify) return content;
    try {
        // Comments dropped and whitespace kept, so the pages stay readable, as the netlify-plugin-minify-html settings this replaces (its collapseInlineTagWhitespace did nothing without collapseWhitespace); imported here since html-minifier is an ES module only (no require)
        return await (await import("html-minifier")).minify(content, { removeComments: true, collapseWhitespace: false, minifyCSS: false, minifyJS: false });
    } catch (e) {
        // Fail the build fast rather than ship or test a page unlike the others
        throw new Error(`Minify failed on ${outputPath}: ${e.message}`, { cause: e });
    }
}

// Under --watch, Eleventy 3.1.8 reloads its config when .eleventy.js or a file it requires changes, but on Windows it looks those files up in require.cache by a path with forward slashes, where Node keys them with backslashes: nothing is deleted, the old module comes back, and the rebuild keeps the old config (a changed option of the prettify transform, a changed helper of this file). So before each watch build that changed a loaded project module, every project module of require.cache (none of node_modules) is deleted by its real key, and the config reset loads them again. Reported upstream as https://github.com/11ty/buildawesome/issues/4460: remove this once a fixed release is installed.
function forgetChangedModules(changedFiles, cache = require.cache, root = __dirname) {
    if (!changedFiles.some(file => path.resolve(root, file) in cache)) return;
    const project = root + path.sep;
    const nodeModules = path.join(root, "node_modules") + path.sep;
    for (const key of Object.keys(cache)) {
        if (key.startsWith(project) && !key.startsWith(nodeModules)) delete cache[key];
    }
}

// The in-place build moves the compiled pages over their sources (eleventy.after): only on Netlify (CONTEXT) or in a CI job (CI), whose clone is thrown away, never on a working copy, where npx eleventy or npm run build stop before writing anything
function assertSafeBuild(env) {
    if (!env.ELEVENTY_PREVIEW && !env.CONTEXT && !env.CI) {
        throw new Error("npx eleventy builds in place over the sources: use ELEVENTY_PREVIEW=1 npx eleventy or npm run dev");
    }
}

// The build the site gets, from the preset of the Lighthouse plugin of netlify.toml, which is only ever "desktop": with it, a desktop build that keeps every section; without it (the plugin then audits on mobile, its default), a mobile build that leaves out the counter, the carousel, the contact section and the chatbot (viewport of the templates); the tests read it too, to skip what a mobile build leaves out
function buildViewport(tomlText = fs.readFileSync(path.join(__dirname, "netlify.toml"), "utf-8")) {
    const lighthousePlugin = toml.parse(tomlText).context?.production?.plugins?.find(p => p.package === "@netlify/plugin-lighthouse");
    return lighthousePlugin?.inputs?.settings?.preset ?? "mobile";
}

// The logo of a skill by its key, for the skills carousel and the chips of the projects and experiences: its image of images/skills/pictures/, whatever its format, a PNG when it has none so that the missing file shows in the checks
function skillLogo(key) {
    const logos = [`images/skills/pictures/${key}.avif`, `images/skills/pictures/${key}.png`, `images/skills/pictures/${key}.svg`];
    return logos.find(logo => fs.existsSync(path.join(__dirname, logo))) ?? `images/skills/pictures/${key}.png`;
}

// The flag of a locale of config.locales ("en_US" -> images/flags/us.svg) as an inline SVG for the language switcher, decorative since the code next to it names the language; its ids get the name of the flag, so that two flags on a page never share one. A locale without its flag file stops the build
function localeFlag(locale) {
    const country = locale.split("_").pop().toLowerCase();
    return fs.readFileSync(path.join(__dirname, "images", "flags", `${country}.svg`), "utf8").trim()
        .replaceAll(/(\bid="|url\(#)/g, `$1flag-${country}-`)
        .replace("<svg ", '<svg class="lang-flag" width="18" height="12" aria-hidden="true" focusable="false" ');
}

// The addresses of the modules a script imports, those they import included, so the browser asks for them all at once rather than one level after the other; an import() is left out, since it is loaded on demand
function pageModules(entry = "js/app.js", found = new Set()) {
    for (const [, target] of fs.readFileSync(path.join(__dirname, entry), "utf8").matchAll(/^import .* from '(\.[^']+)';$/gm)) {
        const file = path.posix.join(path.posix.dirname(entry), target);
        if (!found.has(file)) {
            found.add(file);
            pageModules(file, found);
        }
    }
    return [...found].sort();
}

module.exports = async function configureEleventy(eleventyConfig) {
    assertSafeBuild(process.env);
    // -> repo root (the publish dir); passthrough-copied for the preview server.
    fs.writeFileSync(path.join(__dirname, "sitemap.xml"), sitemapXml(buildSitemap()));
    eleventyConfig.addPassthroughCopy("sitemap.xml");

    for (const name of fs.readdirSync(".")) {
        const fullPath = path.join(".", name);
        if (fs.statSync(fullPath).isDirectory() && !allowedDirs.has(name)) {
            eleventyConfig.ignores.add(name);
        }
    }
    eleventyConfig.addGlobalData("viewport", buildViewport());
    // The author of package.json, its name on every page; its e-mail never written in clear, see emailCode below
    const { name: author, email } = pkg.author;
    eleventyConfig.addGlobalData("author", author);
    eleventyConfig.addGlobalData("version", pkg.version);
    // The name of the site, the og:site_name of every page, from the name of package.json
    eleventyConfig.addGlobalData("siteName", pkg.name);
    // The address of the deployed site, the homepage of package.json, for links that need it whole (the Feedly subscription to the Atom feed)
    eleventyConfig.addGlobalData("siteUrl", site);
    // The address of the Azure Static Web Apps copy of the site, config.azure.url of package.json, named by the legal notice of the terms pages
    eleventyConfig.addGlobalData("azureUrl", pkg.config.azure.url);
    // The publisher details of the legal notice and the consumer mediator of the coaching terms of sale, config.publisher of package.json: the terms pages leave out each one still empty
    eleventyConfig.addGlobalData("publisher", pkg.config.publisher);
    // Whether every detail of config.publisher is filled in, the mediator included: the coaching terms of sale and their links only show then, since they name the business and its mediator
    eleventyConfig.addGlobalData("coachingTerms", [pkg.config.publisher, pkg.config.publisher.mediator].every(details => Object.values(details).every(Boolean)));
    // The cities of the author, config.authorCities of package.json, which the article search suggests, in the author-cities meta of the home and blog pages where js/modules/blog.js reads them
    eleventyConfig.addGlobalData("authorCities", authorCities);
    // The ES modules js/app.js imports at start-up, preloaded by _includes/head-scripts.html
    eleventyConfig.addGlobalData("pageModules", () => pageModules());
    // The client-side routes of package.json (config.appRoutes), in the routes meta of every page where js/common.js reads them
    eleventyConfig.addGlobalData("appRoutes", appRoutes);
    // The Botpress scripts of config.botpress in package.json (the pinned inject.js and its hash, the bot script with the bot's own settings, "bot"), handed to js/botpress.js through the botpress meta
    eleventyConfig.addGlobalData("botpressScripts", botpress);
    // Profile and CV facts of config.profile in package.json, written into the pages at build time (about, counters, contact, skills chart, presentation article); the age is the one on the build day
    const { birthDate, ...facts } = profile;
    const birth = new Date(birthDate);
    const today = new Date();
    const age = today.getFullYear() - birth.getFullYear() - (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0);
    // The e-mail of the author encoded (base64 of the reversed address), so that address harvesters reading the HTML don't find it: in the email meta, read by sendEmail of js/modules/contact.js, and in each {% email %}, a span that revealEmails of js/common.js fills in the browser
    const emailCode = Buffer.from([...email].reverse().join("")).toString("base64");
    eleventyConfig.addGlobalData("profile", { ...facts, emailCode, age });
    // Until then the span holds the characters of the address in alphabetical order, hidden by .email-space of css/common.css: as wide as the address, they keep its place, or the line it wraps to pushes the text below once it shows (layout shift of the policy page)
    const emailSpace = [...email].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join("");
    eleventyConfig.addShortcode("email", () => `<span class="email-address" data-email="${emailCode}"><span class="email-space">${emailSpace}</span></span>`);
    // Google Analytics only on the Netlify production build: not in npm run dev, the preview build, deploy previews or branch deploys
    eleventyConfig.addGlobalData("analytics", { id: analyticsId, enabled: process.env.CONTEXT === "production" && !isPreview });
    // The LinkedIn profile of config.socials, linked from the tools section and the availability badge, and its projects page, the See more projects button
    const linkedinUrl = socials.find(s => s.icon === "linkedin").href;
    eleventyConfig.addGlobalData("linkedin", { url: linkedinUrl, projects: `${linkedinUrl}/details/projects` });
    // The Calendly booking page of config.calendly, opened by the contact section
    eleventyConfig.addGlobalData("calendly", calendly);
    // The files the contact form may attach (config.contactAttachment: their size in MB in all, their number and their extensions), null without that key, which hides the field
    eleventyConfig.addGlobalData("contactAttachment", contactAttachment ?? null);
    // The one-slide web version of my path (config.careerSlide, hosted on here.now), in the language of the page at /<lang>, linked under the book of the About section
    eleventyConfig.addGlobalData("careerSlide", careerSlide);
    // How many months back an article counts as recent in the Recent Publications box of the blog (config.recentMonths), read by initBlogPage of js/modules/blog.js from the box
    eleventyConfig.addGlobalData("recentMonths", recentMonths);
    // The social links of config.socials, in the nav, the footer and the sameAs of the JSON-LD
    eleventyConfig.addGlobalData("socials", socials);
    // The link pages of config.qrCodes, each with its logo and QR code (images/profile/logo-<id>.png, images/profile/qrcode-<id>.png) in the author card of the blog
    eleventyConfig.addGlobalData("qrCodes", qrCodes);
    // The schema.org JSON-LD of a page (Person + WebSite for home, Blog, BlogPosting for an article, CreativeWork for a project), or "" for the other pages.
    eleventyConfig.addFilter("openGraph", (page, lang, title, description, image) => openGraph({ page, lang, title, description, image, siteName: pkg.name }));
    eleventyConfig.addFilter("jsonLd", (page, lang, title, description, image) => jsonLd({ page, lang, title, description, image, author }));
    // -> api/ at the repo root, like the feeds: /api/articles.json, /api/projects.json and /api/experiences.json for the chatbot.
    const api = apiData();
    fs.mkdirSync(path.join(__dirname, "api"), { recursive: true });
    for (const [name, data] of Object.entries(api)) {
        fs.writeFileSync(path.join(__dirname, "api", `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
    }
    // -> /api/glossary_<lang>.json, the words of the "Du voc de dev" glossary for the word of the day of the Android app (js/word-of-day.js)
    for (const lang of langs) {
        fs.writeFileSync(path.join(__dirname, "api", `glossary_${lang}.json`), JSON.stringify(glossaryWords(fs.readFileSync(path.join(__dirname, "articles", `du-voc-de-dev_${lang}.html`), "utf8"))));
    }
    eleventyConfig.addPassthroughCopy("api");
    // -> feed/ at the repo root, the pictures of the feeds; not in api/, whose files _headers serves as JSON
    await writeFeedPictures();
    eleventyConfig.addPassthroughCopy("feed");
    // -> repo root next to sitemap.xml, one Atom feed per language (/feed_en.xml, /feed_fr.xml).
    for (const lang of langs) {
        fs.writeFileSync(path.join(__dirname, `feed_${lang}.xml`), feedXml(lang, author));
        eleventyConfig.addPassthroughCopy(`feed_${lang}.xml`);
    }
    // The CV buttons (navbar, about section, coaching page)
    eleventyConfig.addGlobalData("cvLinks", cvLinksByLang(cvLinks, langs, defaultLang));
    eleventyConfig.addGlobalData("siteLanguages", {
        default: defaultLang,
        author: authorLang,
        locales
    });
    // Crawlable path to the same page in `lang`, matching buildSitemap()'s scheme:
    // "/<lang>" for home, "/<lang>/<slug>" for every section and project (the page
    // types the language switcher renders on). initTranslator() adds the
    // remembered #hash on top of this client-side.
    eleventyConfig.addFilter("localisedHref", (page, lang) => {
        const parts = page.fileSlug.split("_");
        parts.pop();
        const slug = parts.join("_");
        return slug === "index" ? `/${lang}` : `/${lang}/${slug}`;
    });
    // The href of the Explore button of a project card, from its explore in _data/projects.json: an https address as it is, a project page or an article of the blog in the page's language, and an http address to the 404 page, never followed
    eleventyConfig.addFilter("exploreHref", (target, lang) => {
        if (target.startsWith("https://")) return target;
        if (target.startsWith("http://")) return appRoutes.error404;
        return `/${lang}/${target}`;
    });
    // Resolves each article's bilingual title/tags to `lang` (falling back to `defaultLang`), leaving already single-language tags untouched; in articles/resolve-articles.js, which the tests of js/app.js use too
    eleventyConfig.addFilter("resolveArticles", require("./articles/resolve-articles"));
    // The years of a job on the back of the work experiences counter (work-years.js)
    eleventyConfig.addFilter("workYears", require("./work-years"));
    // "2026-12-11" written in the language of the page ("December 11, 2026", "11 décembre 2026"), the same day in every time zone
    eleventyConfig.addFilter("longDate", longDate);
    eleventyConfig.addFilter("skillLogo", skillLogo);
    eleventyConfig.addFilter("localeFlag", localeFlag);
    eleventyConfig.addFilter("italicNames", text => italicNames(text));
    for (const dir of passthroughDirs) {
        if (fs.existsSync(dir)) {
            eleventyConfig.addPassthroughCopy(dir);
        }
    }
    for (const file of passthroughFiles) {
        if (fs.existsSync(file)) {
            eleventyConfig.addPassthroughCopy(file);
        }
    }
    eleventyConfig.addTransform("minify-html", (content, outputPath) => formatHtml(content, outputPath));
    eleventyConfig.on("eleventy.beforeWatch", changedFiles => forgetChangedModules(changedFiles));
    let cleaned = false;
    eleventyConfig.on("eleventy.before", ({ runMode }) => {
        // Always start from a clean output folder so a stale preview build
        // can never leak into a production (in-place) compile, or vice versa.
        // Under --watch only the first build cleans: a rebuild re-copies just
        // the changed passthrough files, so wiping would delete the rest.
        if (runMode === "watch" && cleaned) return;
        cleaned = true;
        fs.rmSync(path.join(__dirname, outputFolder), {
            recursive: true,
            force: true
        });
    });
    eleventyConfig.on("eleventy.after", () => {
        // The output folder (kept by the preview, recreated by every clean build) and api/ get back their Windows hidden attribute, with the other generated folders
        hideFolders();
        if (isPreview) return;
        const publicDir = path.join(__dirname, outputFolder);
        if (!fs.existsSync(publicDir)) return;
        for (const dir of allowedDirs) {
            const srcDir = path.join(publicDir, dir);
            const destDir = path.join(__dirname, dir);
            if (!fs.existsSync(srcDir)) continue;
            for (const file of fs.readdirSync(srcDir)) {
                if (file.endsWith(".html")) {
                    fs.renameSync(path.join(srcDir, file), path.join(destDir, file));
                }
            }
        }
        fs.rmSync(publicDir, {
            recursive: true,
            force: true
        });
    });
    return {
        dir: { input: ".", includes: includesFolder, output: outputFolder },
        // .html only; input is "." so this skips the repo-root markdown docs.
        templateFormats: ["html"],
        // Render .html with Nunjucks (Eleventy defaults to Liquid, which lacks `| safe` and the {%- -%} / {% include %} syntax base.njk uses).
        htmlTemplateEngine: "njk"
    };
};
// The HTML transform, for its tests (tests/playwright/eleventy-html.spec.js)
module.exports.pageModules = pageModules;
module.exports.italicNames = italicNames;
module.exports.cvLinksByLang = cvLinksByLang;
module.exports.longDate = longDate;
module.exports.skillLogo = skillLogo;
module.exports.localeFlag = localeFlag;
module.exports.minifierRuns = minifierRuns;
module.exports.assertSafeBuild = assertSafeBuild;
module.exports.formatHtml = formatHtml;
module.exports.buildViewport = buildViewport;
// The module cache fix of the watch builds, for its test (tests/playwright/eleventy-watch.spec.js)
module.exports.forgetChangedModules = forgetChangedModules;
