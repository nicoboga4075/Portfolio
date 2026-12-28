// Unit tests of netlify/functions/article.mts: it serves an article's HTML from .eleventy/articles (local preview) or articles (production build), and redirects to /404 a missing, malformed or unknown file name, in a temporary working folder.
// The rate limit of shared/rate-limit.mts (tested on its own), letting every call through unless a test says otherwise; above the imports, which the TypeScript transform does not hoist it over
jest.mock("../../../netlify/functions/shared/rate-limit.mjs", () => ({ ...jest.requireActual("../../../netlify/functions/shared/rate-limit.mjs"), isRateLimited: jest.fn(async () => false) }));
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { brotliCompressSync, brotliDecompressSync } from "node:zlib";
import handlerArticle from "../../../netlify/functions/article.mjs";
import { isRateLimited } from "../../../netlify/functions/shared/rate-limit.mjs";
import { expectInternalError } from "./internal-error.mjs";


const context = { requestId: "req-1" } as any;
let cwd: string;

// A call of the function from the site, with the given filename parameter and Accept-Encoding when set
function request(filename?: string, referer = "https://nicoboga.netlify.app/en/blog", encoding?: string): Request {
    const query = filename === undefined ? "" : `?filename=${encodeURIComponent(filename)}`;
    return new Request(`https://nicoboga.netlify.app/.netlify/functions/article${query}`, { headers: { referer, ...(encoding && { "accept-encoding": encoding }) } });
}

// Writes an article into a folder of the temporary working folder
function writeArticle(folder: string, filename: string, html: string) {
    fs.mkdirSync(path.join(cwd, folder), { recursive: true });
    fs.writeFileSync(path.join(cwd, folder, filename), html);
}

beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), "article-"));
    jest.spyOn(process, "cwd").mockReturnValue(cwd);
});

afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(cwd, { recursive: true, force: true });
});

test("serves the article of the production build, as HTML that must not be sniffed", async () => {
    writeArticle("articles", "mcs_en.html", "<h1>MCS</h1>");
    const response = await handlerArticle(request("mcs_en.html"), context);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.text()).toBe("<h1>MCS</h1>");
});

test("sends the brotli copy of the production build to a browser that reads it, the plain article to the others", async () => {
    writeArticle("articles", "mcs_en.html", "<h1>MCS</h1>");
    fs.writeFileSync(path.join(cwd, "articles", "mcs_en.html.br"), brotliCompressSync("<h1>MCS</h1>"));
    for (const encoding of ["gzip, deflate, br, zstd", "BR;q=1.0", "gzip, br;q=0.5"]) {
        const response = await handlerArticle(request("mcs_en.html", undefined, encoding), context);
        expect(response.headers.get("content-encoding")).toBe("br");
        expect(response.headers.get("content-type")).toBe("text/html");
        expect(response.headers.get("vary")).toBe("Accept-Encoding");
        expect(brotliDecompressSync(Buffer.from(await response.arrayBuffer())).toString()).toBe("<h1>MCS</h1>");
    }
    for (const encoding of [undefined, "gzip", "br;q=0", "gzip, br; q=0.0"]) {
        const response = await handlerArticle(request("mcs_en.html", undefined, encoding), context);
        expect(response.headers.get("content-encoding")).toBeNull();
        expect(response.headers.get("vary")).toBe("Accept-Encoding");
        expect(await response.text()).toBe("<h1>MCS</h1>");
    }
});

test("sends the plain article when it has no brotli copy", async () => {
    writeArticle("articles", "mcs_en.html", "<h1>MCS</h1>");
    const response = await handlerArticle(request("mcs_en.html", undefined, "br"), context);
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(await response.text()).toBe("<h1>MCS</h1>");
});

test("prefers the compiled copy of the local preview", async () => {
    writeArticle("articles", "mcs_fr.html", "source");
    writeArticle(path.join(".eleventy", "articles"), "mcs_fr.html", "compiled");
    expect(await (await handlerArticle(request("mcs_fr.html"), context)).text()).toBe("compiled");
});

test("redirects to /404 without a filename or from outside the site", async () => {
    writeArticle("articles", "mcs_en.html", "<h1>MCS</h1>");
    expect((await handlerArticle(request(), context)).status).toBe(302);
    expect((await handlerArticle(request("mcs_en.html", "https://evil.example/"), context)).status).toBe(302);
});

test("redirects to /404 a filename outside the allowlist, path traversal included", async () => {
    fs.writeFileSync(path.join(cwd, "secret_en.html"), "secret");
    for (const filename of ["../secret_en.html", "..\\secret_en.html", "mcs.html", "mcs_EN.html", "mcs_en.htm", "mcs en.html"]) {
        const response = await handlerArticle(request(filename), context);
        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/404");
    }
});

test("redirects to /404 an article that exists in neither folder", async () => {
    expect((await handlerArticle(request("unknown_en.html"), context)).status).toBe(302);
});

test("never reads a path that resolves outside the articles folder, even with an allowed name", async () => {
    writeArticle("articles", "mcs_en.html", "<h1>MCS</h1>");
    // The second barrier, behind the filename allowlist: path.resolve made to land outside each folder, as a loosened regex would let it
    jest.spyOn(path, "resolve").mockReturnValue(path.join(os.tmpdir(), "outside", "mcs_en.html"));
    const read = jest.spyOn(fs.promises, "readFile");
    const response = await handlerArticle(request("mcs_en.html"), context);
    expect(response.status).toBe(302);
    expect(read).not.toHaveBeenCalled();
});

test("checks the origin before the filename and the rate limit", async () => {
    jest.mocked(isRateLimited).mockClear();
    expect((await handlerArticle(request("../x", "https://evil.example/"), context)).status).toBe(302);
    expect(isRateLimited).not.toHaveBeenCalled();
});

test("answers a 500 rather than a 404 when the article exists but cannot be read", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    writeArticle("articles", "mcs_en.html", "<h1>MCS</h1>");
    jest.spyOn(fs.promises, "readFile").mockRejectedValue(Object.assign(new Error("EACCES: permission denied"), { code: "EACCES" }));
    const response = await handlerArticle(request("mcs_en.html"), context);
    await expectInternalError(response);
});

test("answers a 500 with the request id when the request cannot be read", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const response = await handlerArticle({ url: "not a url" } as Request, context);
    await expectInternalError(response);
});

test("answers a 429 past 60 calls a minute of the same visitor, before any other work", async () => {
    jest.mocked(isRateLimited).mockResolvedValueOnce(true);
    const fetchSpy = jest.spyOn(global, "fetch");
    const response = await handlerArticle(request("x_en.html"), context);
    expect(response.status).toBe(429);
    expect(isRateLimited).toHaveBeenCalledWith("article", 60, context);
    expect(fetchSpy).not.toHaveBeenCalled();
});
