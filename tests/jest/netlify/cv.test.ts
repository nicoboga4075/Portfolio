// Unit tests of netlify/functions/cv.mts, cv-check.mts and shared/cv-dates.mts: the daily check that dates a CV when the text of its CVDesignR page changes, and the function that gives these dates to the home page; fetch mocked, Netlify Blobs an in-memory store.
const blobs = new Map<string, unknown>();
const store = {
    get: jest.fn(async (key: string) => blobs.get(key) ?? null),
    setJSON: jest.fn(async (key: string, data: unknown) => { blobs.set(key, data); })
};
// Above the imports, which the TypeScript transform does not hoist them over; the rate limit is tested on its own
jest.mock("@netlify/blobs", () => ({ getStore: jest.fn(() => store) }));
jest.mock("../../../netlify/functions/shared/rate-limit.mjs", () => ({ ...jest.requireActual("../../../netlify/functions/shared/rate-limit.mjs"), isRateLimited: jest.fn(async () => false) }));
import handlerCv from "../../../netlify/functions/cv.mjs";
import handlerCvCheck, { config } from "../../../netlify/functions/cv-check.mjs";
import { cvText } from "../../../netlify/functions/shared/cv-dates.mjs";
import { isRateLimited } from "../../../netlify/functions/shared/rate-limit.mjs";
import { expectInternalError } from "./internal-error.mjs";
import pkg from "../../../package.json";

const context = { requestId: "req-1" } as any;
const { en, fr } = pkg.config.cvLinks;
const EXPERIENCE = "Built a web application. ".repeat(60);

// The public page of a CV as CVDesignR writes it: ids of its own, the age, then its scripts
function page({ id = "u1", age = "29 ans", text = EXPERIENCE, script = "<script>let a = 1;</script>" } = {}): string {
    return `<html><body>Menu<div id="public-cv"> <div id="${id}"><span class="info-line BIRTH_DATE" information-id="1">\n ${age} </span><p>${text}</p></div></div>${script}</body></html>`;
}

// Answers the page of each CV, by its address
function servePages(pages: Record<string, () => Response>): jest.SpyInstance {
    return jest.spyOn(global, "fetch").mockImplementation(async url => pages[String(url)]());
}

// A call of the function, from the site unless another Referer is given
function request(referer = `${pkg.homepage}/en/`): Request {
    return new Request(`${pkg.homepage}/.netlify/functions/cv`, { headers: { referer } });
}

const dates = async (): Promise<unknown> => (await handlerCv(request(), context)).json();

beforeEach(() => {
    blobs.clear();
    jest.useFakeTimers({ now: new Date("2099-03-04T21:00:00Z") });
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe("the text of a CV", () => {
    test("leaves out the markup, the rest of the page and the age", () => {
        expect(cvText(page())).toBe(EXPERIENCE.trim());
        expect(cvText(page({ id: "u2", age: "30 ans", script: "<script>let a = 2;</script>" }))).toBe(cvText(page()));
        expect(cvText(page({ script: "" }))).toBe(EXPERIENCE.trim());
    });

    test("refuses a page without a CV, or with an almost empty one", () => {
        expect(() => cvText("<html><body>Maintenance</body></html>")).toThrow("No CV in the page");
        expect(() => cvText(page({ text: "Soon" }))).toThrow("CV of 4 characters only");
    });
});

describe("the daily check", () => {
    test("runs once a day", () => {
        expect(config.schedule).toBe("0 21 * * *");
    });

    test("keeps the dates of package.json at first, then dates of the day the only CV whose text changed", async () => {
        servePages({ [en.href]: () => new Response(page()), [fr.href]: () => new Response(page()) });
        await handlerCvCheck();
        expect(await dates()).toEqual({ [en.href]: en.updated, [fr.href]: fr.updated });

        servePages({ [en.href]: () => new Response(page({ id: "u2", age: "30 ans" })), [fr.href]: () => new Response(page({ text: `${EXPERIENCE} And tests.` })) });
        await handlerCvCheck();
        expect(await dates()).toEqual({ [en.href]: en.updated, [fr.href]: "2099-03-04" });
        // Two first reads, then the one change
        expect(store.setJSON).toHaveBeenCalledTimes(3);
        expect(JSON.stringify([...blobs.values()])).not.toContain("Built");
    });

    test("keeps the last date of a CV that cannot be read, logs it and still checks the other", async () => {
        const log = jest.spyOn(console, "error").mockImplementation(() => {});
        blobs.set("en", { hash: "old", updated: "2098-01-01" });
        blobs.set("fr", { hash: "old", updated: "2098-01-01" });
        servePages({ [en.href]: () => new Response("", { status: 503 }), [fr.href]: () => new Response(page()) });
        await handlerCvCheck();
        expect(await dates()).toEqual({ [en.href]: "2098-01-01", [fr.href]: "2099-03-04" });
        expect(log).toHaveBeenCalledWith("CV en not checked", new Error("CVDesignR answered 503"));
    });
});

describe("the cv function", () => {
    test("gives the dates of package.json before any check, or when they are later than the one seen", async () => {
        blobs.set("en", { hash: "old", updated: "2020-01-01" });
        expect(await dates()).toEqual({ [en.href]: en.updated, [fr.href]: fr.updated });
    });

    test("redirects to /404 a request that does not come from the site", async () => {
        const response = await handlerCv(request("https://evil.example/"), context);
        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/404");
    });

    test("answers a 429 past 30 calls a minute of the same visitor", async () => {
        jest.mocked(isRateLimited).mockResolvedValueOnce(true);
        expect((await handlerCv(request(), context)).status).toBe(429);
        expect(isRateLimited).toHaveBeenCalledWith("cv", 30, context);
    });

    test("answers a 500 when Blobs fails", async () => {
        jest.spyOn(console, "error").mockImplementation(() => {});
        store.get.mockRejectedValueOnce(new Error("blobs down"));
        await expectInternalError(await handlerCv(request(), context));
    });
});
