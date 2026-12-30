// azure-stage.js: the staticwebapp.config.json it writes from _redirects and _headers, the videos it points at the Blob Storage container and the public files alone it copies into the Azure deploy folder
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseRedirects, parseHeaders, allowVideos, buildConfig, pointVideos, stage } = require("../../azure-stage");

const VIDEOS = "https://example.blob.core.windows.net/videos";
const REDIRECTS = `# Home
/ /en 301!

/en /index_en.html 200
/fr/panel_mnt /projects/panel_mnt_fr.html 200

/index_* /404.html 404!
/docs/public/* /docs/public/:splat 200
/articles/* /404.html 404!
`;
const HEADERS = `/*
  Content-Security-Policy: default-src 'self'; media-src 'self' data:; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
/service-worker.js
  Cache-Control: no-cache
/.netlify/functions/*
  Cache-Control: no-cache
# A comment
/api/*
  Content-Type: application/json; charset=utf-8
`;

describe("parseRedirects", () => {
    test("keeps the 301 redirects and the 200 rewrites of pages, never the 404! rules nor the splat of /docs/public", () => {
        expect(parseRedirects(REDIRECTS)).toEqual({
            redirects: [{ route: "/", redirect: "/en", statusCode: 301 }],
            rewrites: [
                { route: "/en", rewrite: "/index_en.html" },
                { route: "/fr/panel_mnt", rewrite: "/projects/panel_mnt_fr.html" }
            ]
        });
    });
});

describe("parseHeaders", () => {
    test("reads each path with the headers indented under it, comments and blank lines skipped", () => {
        const blocks = parseHeaders(HEADERS);
        expect(blocks.map(block => block.path)).toEqual(["/*", "/service-worker.js", "/.netlify/functions/*", "/api/*"]);
        expect(blocks[0].headers["X-Content-Type-Options"]).toBe("nosniff");
        expect(blocks[3].headers["Content-Type"]).toBe("application/json; charset=utf-8");
    });
});

describe("allowVideos", () => {
    test("adds the origin of the container to media-src and leaves the other directives alone", () => {
        expect(allowVideos("default-src 'self'; media-src 'self' data:; base-uri 'self'", VIDEOS)).toBe("default-src 'self'; media-src 'self' data: https://example.blob.core.windows.net; base-uri 'self'");
    });
});

describe("buildConfig", () => {
    const config = buildConfig(REDIRECTS, HEADERS, VIDEOS);

    test("serves the pretty addresses and hides the page files behind them with a 404", () => {
        expect(config.routes).toEqual(expect.arrayContaining([
            { route: "/", redirect: "/en", statusCode: 301 },
            { route: "/index.html", redirect: "/en", statusCode: 301 },
            { route: "/en", rewrite: "/index_en.html" },
            { route: "/index_en.html", statusCode: 404 },
            { route: "/projects/panel_mnt_fr.html", statusCode: 404 }
        ]));
        // A pretty address comes before the 404 of its file, since the first matching route wins
        const at = route => config.routes.findIndex(rule => rule.route === route);
        expect(at("/en")).toBeLessThan(at("/index_en.html"));
    });

    test("sends the headers of /* with every response, the videos allowed by the CSP, and the others on their own path, the Netlify functions left out", () => {
        expect(config.globalHeaders["X-Content-Type-Options"]).toBe("nosniff");
        expect(config.globalHeaders["Content-Security-Policy"]).toContain("media-src 'self' data: https://example.blob.core.windows.net");
        expect(config.routes).toContainEqual({ route: "/service-worker.js", headers: { "Cache-Control": "no-cache" } });
        expect(config.routes.some(rule => rule.route.startsWith("/.netlify/"))).toBe(false);
    });

    test("answers the 404 page for any unknown address, and builds without a CSP", () => {
        expect(config.responseOverrides).toEqual({ 404: { rewrite: "/404.html", statusCode: 404 } });
        expect(buildConfig("", "/*\n  X-Frame-Options: DENY\n", VIDEOS).globalHeaders).toEqual({ "X-Frame-Options": "DENY" });
        expect(buildConfig("", "", VIDEOS).globalHeaders).toEqual({});
        // No redirect of /, no redirect of the default file either
        expect(buildConfig("/en /index_en.html 200\n", "", VIDEOS).routes.some(rule => rule.route === "/index.html")).toBe(false);
    });
});

describe("route order", () => {
    // A wildcard route that covers a later route, which the deploy action refuses ("A route is covered up by a wildcard route")
    const coveredBy = (routes, index) => routes.slice(0, index).find(earlier => earlier.route.endsWith("*") && routes[index].route.startsWith(earlier.route.slice(0, -1)));

    test("puts the longer header path first, as Netlify gives it the header, so no wildcard covers a later route", () => {
        const config = buildConfig("", ["/docs/*", "  X-Robots-Tag: noindex", "/docs/public/*", "  X-Robots-Tag: all"].join("\n"), VIDEOS);
        expect(config.routes.map(rule => rule.route)).toEqual(["/docs/public/*", "/docs/*"]);
    });

    test("leaves no route of the real _redirects and _headers covered by a wildcard above it", () => {
        const root = path.join(__dirname, "..", "..");
        const { routes } = buildConfig(fs.readFileSync(path.join(root, "_redirects"), "utf8"), fs.readFileSync(path.join(root, "_headers"), "utf8"), VIDEOS);
        expect(routes.map((rule, index) => coveredBy(routes, index) && `${rule.route} under ${coveredBy(routes, index).route}`).filter(Boolean)).toEqual([]);
    });
});

describe("pointVideos", () => {
    test("reads the videos of docs/public from the container, other sources untouched", () => {
        const html = '<source src="docs/public/Panel_MNT.mp4" type="video/mp4"><video src="/docs/public/snowy_mountain.mp4"></video><a href="docs/public/CV.pdf">CV</a>';
        expect(pointVideos(html, VIDEOS)).toBe(`<source src="${VIDEOS}/Panel_MNT.mp4" type="video/mp4"><video src="${VIDEOS}/snowy_mountain.mp4"></video><a href="docs/public/CV.pdf">CV</a>`);
    });
});

describe("stage", () => {
    let root;
    const write = (file, text = file) => {
        fs.mkdirSync(path.dirname(path.join(root, "site", file)), { recursive: true });
        fs.writeFileSync(path.join(root, "site", file), text);
    };
    const FILES = ["404.html", "service-worker.js", "site.webmanifest", "robots.txt", "googled72e0253bbe65a2f.html", "favicon.ico", "favicon-16x16.png", "favicon-32x32.png", "apple-touch-icon.png", "android-chrome-192x192.png", "android-chrome-512x512.png", "sitemap.xml", "feed_en.xml", "feed_fr.xml"];

    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), "azure-stage-"));
        write("_redirects", REDIRECTS);
        write("_headers", HEADERS);
        write("package.json");
        write("index_en.html", "<h1>Home</h1>");
        write("projects/panel_mnt_fr.html", '<source src="docs/public/Panel_MNT.mp4">');
        write("articles/mcs_en.html");
        for (const file of FILES) write(file);
        for (const dir of ["images", "css", "fonts", "api", "feed"]) write(`${dir}/a.txt`);
        write("js/app.js");
        write("js/app.test.js");
        write("docs/public/CV.pdf");
        write("docs/public/Panel_MNT.mp4");
        write("docs/private/id.pdf");
    });

    afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

    test("copies the pages, the public folders and files and writes staticwebapp.config.json, without the tests, the videos, the sources or the private folders", () => {
        const out = path.join(root, "out");
        fs.mkdirSync(out);
        fs.writeFileSync(path.join(out, "stale.html"), "old");
        const result = stage({ from: path.join(root, "site"), out, videoBase: VIDEOS });
        const has = file => fs.existsSync(path.join(out, file));
        expect(["index_en.html", "projects/panel_mnt_fr.html", "js/app.js", "docs/public/CV.pdf", "api/a.txt", "feed/a.txt", "sitemap.xml", "staticwebapp.config.json"].every(has)).toBe(true);
        // The default file the deploy action asks for, which sends to the home page as / does
        expect(fs.readFileSync(path.join(out, "index.html"), "utf8")).toContain('<meta http-equiv="refresh" content="0; url=/en">');
        expect(["stale.html", "js/app.test.js", "docs/public/Panel_MNT.mp4", "docs/private/id.pdf", "articles/mcs_en.html", "package.json", "_redirects", "_headers"].some(has)).toBe(false);
        expect(fs.readFileSync(path.join(out, "projects/panel_mnt_fr.html"), "utf8")).toBe(`<source src="${VIDEOS}/Panel_MNT.mp4">`);
        expect(JSON.parse(fs.readFileSync(path.join(out, "staticwebapp.config.json"), "utf8")).routes).toContainEqual({ route: "/en", rewrite: "/index_en.html" });
        // The two pages, the root files and the seven files of the public folders
        expect(result).toEqual({ count: 2 + FILES.length + 7, routes: 8 });
    });

    test("writes a default file sending to / when _redirects has no redirect of the home page", () => {
        write("_redirects", "/en /index_en.html 200\n");
        const out = path.join(root, "out");
        stage({ from: path.join(root, "site"), out, videoBase: VIDEOS });
        expect(fs.readFileSync(path.join(out, "index.html"), "utf8")).toContain('url=/"');
    });

    test("fails when the build did not write a page or a public folder, so half a site never deploys", () => {
        fs.rmSync(path.join(root, "site", "index_en.html"));
        expect(() => stage({ from: path.join(root, "site"), out: path.join(root, "out") })).toThrow(/index_en\.html is missing/);
        write("index_en.html");
        fs.rmSync(path.join(root, "site", "fonts"), { recursive: true });
        expect(() => stage({ from: path.join(root, "site"), out: path.join(root, "out") })).toThrow(/fonts is missing/);
    });
});
