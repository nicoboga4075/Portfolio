import type { Context } from "@netlify/functions";
import { internalError, isTrustedRequest, jsonResponse, redirectTo404 } from "./shared/http.mjs";
import { isRateLimited, tooManyRequests } from "./shared/rate-limit.mjs";

const PUBLIC_ENV_VARS = [
    "ENV_CLIENT_ID",
    "SITE_RECAPTCHA_KEY"
];

// Google's public reCAPTCHA v2 test key (always passes, no domain allowlist): https://developers.google.com/recaptcha/docs/faq
const RECAPTCHA_TEST_KEY = "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI";

export default async function handlerEnv(req: Request, context: Context): Promise<Response> {
    try {
        // Fail fast: the origin, before the rate limit writes to Blobs
        if (!isTrustedRequest(req)) {
            return redirectTo404();
        }

        // a few calls per page (the contact scripts, the captcha): past 60 a minute, a loop
        if (await isRateLimited("env", 60, context)) {
            return tooManyRequests();
        }

        const filteredEnvVars: Record<string, string | undefined> = Object.fromEntries(
            PUBLIC_ENV_VARS
                .filter(key => key in process.env)
                .map(key => [key, process.env[key]])
        );

        // Under `netlify dev` the real key's domain allowlist excludes localhost, so the widget can't render; hand back Google's test key instead so the contact form's captcha is usable locally.
        if (process.env.CONTEXT === "dev") {
            filteredEnvVars.SITE_RECAPTCHA_KEY = RECAPTCHA_TEST_KEY;
        }

        return jsonResponse(filteredEnvVars);
    } catch (error) {
        return internalError(context, error);
    }
};
