// Unit tests of netlify/functions/env.mts: the public environment variables and Google's test reCAPTCHA key under netlify dev.
// The rate limit of shared/rate-limit.mts (tested on its own), letting every call through unless a test says otherwise; above the imports, which the TypeScript transform does not hoist it over
jest.mock("../../../netlify/functions/shared/rate-limit.mjs", () => ({ ...jest.requireActual("../../../netlify/functions/shared/rate-limit.mjs"), isRateLimited: jest.fn(async () => false) }));
import handlerEnv from "../../../netlify/functions/env.mjs";
import { isRateLimited } from "../../../netlify/functions/shared/rate-limit.mjs";
import { expectInternalError } from "./internal-error.mjs";

import pkg from "../../../package.json";

const context = { requestId: "req-1" } as any;
const SITE = pkg.homepage;
const RECAPTCHA_TEST_KEY = "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI";

// A call of the function from the site, with the given query string
function request(query = "", referer = `${SITE}/en/`): Request {
    return new Request(`${SITE}/.netlify/functions/env${query}`, { headers: { referer } });
}

beforeEach(() => {
    process.env.ENV_CLIENT_ID = "client-id";
    process.env.SITE_RECAPTCHA_KEY = "real-key";
    process.env.SECRET_THAT_MUST_NOT_LEAK = "secret";
});

afterEach(() => {
    for (const key of ["ENV_CLIENT_ID", "SITE_RECAPTCHA_KEY", "SECRET_THAT_MUST_NOT_LEAK", "CONTEXT"]) delete process.env[key];
    jest.restoreAllMocks();
});

test("redirects to /404 a request that does not come from the site", async () => {
    const response = await handlerEnv(request("", "https://evil.example/"), context);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/404");
});

test("returns only the public variables", async () => {
    const response = await handlerEnv(request(), context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ENV_CLIENT_ID: "client-id", SITE_RECAPTCHA_KEY: "real-key" });
});

test("leaves out a public variable that is not set", async () => {
    delete process.env.ENV_CLIENT_ID;
    expect(await (await handlerEnv(request(), context)).json()).toEqual({ SITE_RECAPTCHA_KEY: "real-key" });
});

test("hands back Google's test reCAPTCHA key under netlify dev", async () => {
    process.env.CONTEXT = "dev";
    expect((await (await handlerEnv(request(), context)).json()).SITE_RECAPTCHA_KEY).toBe(RECAPTCHA_TEST_KEY);
});

test("answers a 500 when the rate limit fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.mocked(isRateLimited).mockRejectedValueOnce(new Error("no Blobs"));
    await expectInternalError(await handlerEnv(request(), context));
});

test("answers a 429 past 60 calls a minute of the same visitor", async () => {
    jest.mocked(isRateLimited).mockResolvedValueOnce(true);
    const response = await handlerEnv(request(), context);
    expect(response.status).toBe(429);
    expect(isRateLimited).toHaveBeenCalledWith("env", 60, context);
});
