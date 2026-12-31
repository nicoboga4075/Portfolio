// Writes _redirects: rules derived from package.json "routes" (the "/" redirect,
// the pretty-url rewrites, the hidden-source-page 404s), then the fixed STATIC
// block. Runs via `npm run gen:redirects`, chained ahead of eleventy in build/dev
// (must exist before Eleventy; also re-runnable on its own).
//
// _redirects, not netlify.toml [[redirects]]: netlify.toml is parsed once at build
// start (a regen would land a deploy late), and literal from/to strings dodge
// Netlify placeholders not matching the _en / _fr suffix.

const fs = require("node:fs");
const path = require("node:path");
const { locales, defaultLang, appRoutes, cvLinks } = require("./package.json").config;
// The sections, the pages of the root served at /<lang>/<name> from <name>_<lang>.html: the routes of config.appRoutes except the home and the 404 page
const sections = Object.keys(appRoutes).filter(name => !["index", "error404"].includes(name));
// The projects with a page of their own, from the explore of their _data/projects.json card; none when the file has no cards key
const projects = require("./projects/resolve-projects")(JSON.parse(fs.readFileSync(path.join(__dirname, "_data", "projects.json"), "utf8")).cards ?? []);
const langs = Object.keys(locales);
// The old addresses of the CV PDFs, still in links shared before: they go to the CV of the same language on CVDesignR (config.cvLinks)
const cvRedirects = Object.entries(cvLinks).map(([lang, { href }]) => `/docs/public/CV_${lang}.pdf ${href} 301!`);
// The old addresses of the pictures once in docs/public/, which may still be shown outside the site (an email signature, a profile): each one goes to its new folder
const movedPictures = {
    "images/icons": ["Leoply_EN", "Leoply_FR", "Leoply_official", "Neoply_EN", "Neoply_FR", "Neoply_official"],
    "images/profile": ["Photo_Linkedin_1", "Photo_Linkedin_2", "Photo_Linkedin_3", "Photo_Linkedin_4", "Photo_Linkedin_5", "Signature_Hubspot_EN", "Signature_Hubspot_FR"]
};
const pictureRedirects = Object.entries(movedPictures).flatMap(([folder, names]) => names.map(name => `/docs/public/${name}.png /${folder}/${name}.png 301!`));
// The old addresses of the videos, once at the root of docs/public/
const movedVideos = ["Bien_PasBien", "CRM_Elphicom", "EBatiSoft", "JCA_SushiRobots", "OPALE_SNITEM", "Panel_MNT", "Pragma_Surveys", "REF230_AFNOR", "snowy_mountain"];
const videoRedirects = movedVideos.map(name => `/docs/public/${name}.mp4 /videos/${name}.mp4 301!`);

// pretty url -> real file (rewrite, 200). No source file exists at these paths, so no force flag.
const rewrites = [
    ...langs.map(lang => [`/${lang}`, `/index_${lang}.html`]),
    ...sections.flatMap(slug =>
        langs.map(lang => [`/${lang}/${slug}`, `/${slug}_${lang}.html`])),
    ...projects.flatMap(slug =>
        langs.map(lang => [`/${lang}/${slug}`, `/projects/${slug}_${lang}.html`]))
];

// Real deploy-root files to block directly (/index_en.html, /blog_fr.html, ...).
const hiddenPrefixes = ["index", ...sections];

const STATIC = `# The 404 page itself must not be reachable directly with a 200
/404.html /404 404!
/404 /404.html 404!

# Public assets nested under an otherwise-blocked directory (first match wins)
/docs/public/* /docs/public/:splat 200

# --- Un-rendered source directories --------------------------------------
/articles/* /404.html 404!
/projects/* /404.html 404!

# --- Markdown docs (static serving is case-insensitive, block both cases) -
/changelog.md /404.html 404!
/CHANGELOG.md /404.html 404!
/contributing.md /404.html 404!
/CONTRIBUTING.md /404.html 404!
/readme.md /404.html 404!
/README.md /404.html 404!
/security.md /404.html 404!
/SECURITY.md /404.html 404!
/robot_framework.md /404.html 404!
/ROBOT_FRAMEWORK.md /404.html 404!
/claude.md /404.html 404!
/CLAUDE.md /404.html 404!
/license /404.html 404!
/LICENSE /404.html 404!

# --- Build / tooling config and scripts at the deploy root ---------------
/.eleventy.js /404.html 404!
/.gitattributes /404.html 404!
/.gitignore /404.html 404!
/.htmlvalidate.json /404.html 404!
/.stylelintrc.json /404.html 404!
/netlify.toml /404.html 404!
/package.json /404.html 404!
/package-lock.json /404.html 404!
/tsconfig.json /404.html 404!
/eslint.config.mjs /404.html 404!
/jest.config.js /404.html 404!
/playwright.config.js /404.html 404!
/capacitor.config.js /404.html 404!
/sonar-project.properties /404.html 404!
/changelog.hbs /404.html 404!
/gen-redirects.js /404.html 404!
/uglify-code.js /404.html 404!
/inline-critical.mjs /404.html 404!
/minify-css.mjs /404.html 404!
/compress-articles.mjs /404.html 404!
/subset-icons.mjs /404.html 404!
/azure-stage.js /404.html 404!
/dev-watch.js /404.html 404!
/html-validate-nunjucks.js /404.html 404!
/update-version.js /404.html 404!
/hide-folders.js /404.html 404!
/adb-reverse.js /404.html 404!
/android-version.js /404.html 404!
/lighthouse-report.js /404.html 404!
/lint-scripts.js /404.html 404!
/work-years.js /404.html 404!
/experience-period.js /404.html 404!
/.hidden /404.html 404!
/_redirects /404.html 404!
/_headers /404.html 404!

# --- Directories that must never be public ------------------------------
/node_modules/* /404.html 404!
/netlify/* /404.html 404!
/_includes/* /404.html 404!
/_data/* /404.html 404!
/tests/* /404.html 404!
/scripts/* /404.html 404!
/reports/* /404.html 404!
/logs/* /404.html 404!
/docs/* /404.html 404!
/.github/* /404.html 404!
/.gitlab/* /404.html 404!
/.claude/* /404.html 404!
/assets/* /404.html 404!`;

// The Jest tests of js/ sit next to the scripts and production publishes the repository root: each one gets its own 404, since a _redirects splat only ends a path (no /js/*.test.js)
const jsDir = path.join(__dirname, "js");
const jsTests = fs.existsSync(jsDir) ? fs.readdirSync(jsDir, { recursive: true }).map(file => file.replaceAll("\\", "/")).filter(file => file.endsWith(".test.js")).sort((a, b) => a.localeCompare(b)) : [];

const out = [
    "# ---------------------------------------------------------------------------",
    "# Generated by gen-redirects.js from package.json - do not edit by hand.",
    "# Run `npm run gen:redirects` after editing package.json config (also on build).",
    "# ---------------------------------------------------------------------------",
    "",
    "# Home",
    `/ /${defaultLang} 301!`,
    "",
    "# Pretty urls -> the real *_<lang>.html file (rewrite)",
    ...rewrites.map(([from, to]) => `${from} ${to} 200`),
    "",
    "# The CV, on CVDesignR (before the /docs/public/* rule: first match wins)",
    ...cvRedirects,
    "",
    "# The pictures moved from docs/public/ to images/ (before the /docs/public/* rule too)",
    ...pictureRedirects,
    "",
    "# The videos moved from docs/public/ to videos/ (before the /docs/public/* rule too)",
    ...videoRedirects,
    "",
    "# --- Un-rendered source pages (real files live in the deploy root) --------",
    ...hiddenPrefixes.map(prefix => `/${prefix}_* /404.html 404!`),
    "",
    "# --- Jest tests next to the site scripts (js/ is published as is) --------",
    ...jsTests.map(file => `/js/${file} /404.html 404!`),
    "",
    STATIC
];

fs.writeFileSync(path.join(__dirname, "_redirects"), `${out.join("\n").trimEnd()}\n`, "utf-8");
console.warn(`_redirects regenerated: ${rewrites.length} rewrites + static block`);
