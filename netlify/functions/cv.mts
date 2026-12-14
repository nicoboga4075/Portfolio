import type { Context } from "@netlify/functions";
import { cvDates } from "./shared/cv-dates.mjs";
import { internalError, isTrustedRequest, jsonResponse, redirectTo404 } from "./shared/http.mjs";
import { isRateLimited, tooManyRequests } from "./shared/rate-limit.mjs";

export default async function handlerCv(req: Request, context: Context): Promise<Response> {
    try {
        if (!isTrustedRequest(req)) {
            return redirectTo404();
        }

        // one call per load of the live home page: past 30 a minute, a loop
        if (await isRateLimited("cv", 30, context)) {
            return tooManyRequests();
        }

        return jsonResponse(await cvDates());
    } catch (error) {
        return internalError(context, error);
    }
};
