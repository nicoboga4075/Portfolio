import type { Context } from "@netlify/functions";
import fs from "node:fs/promises";
import path from "node:path";
import { internalError, isTrustedRequest, redirectTo404 } from "./shared/http.mjs";
import { isRateLimited, tooManyRequests } from "./shared/rate-limit.mjs";

// Tells whether the browser reads brotli: "br" listed in Accept-Encoding, without a weight of zero, which refuses it
function acceptsBrotli(req: Request): boolean {
    const encodings = (req.headers.get("accept-encoding") ?? "").toLowerCase().split(",").map(encoding => encoding.replace(/\s/g, ""));
    return encodings.some(encoding => encoding.split(";")[0] === "br" && !/;q=0(\.0*)?$/.test(encoding));
}

// The content of a file, null when it is missing; any other error (permissions, a folder in its place) is a fault of the deploy: a 500 through internalError, not a quiet 404
async function readIfExists(file: string): Promise<Buffer | null> {
    try {
        return await fs.readFile(file);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            throw error;
        }
        return null;
    }
}

export default async function handlerArticle(req: Request, context: Context): Promise<Response> {
    try {
        // Fail fast: the origin first, then the parameter, before any read of the request body or of Blobs
        if (!isTrustedRequest(req)) {
            return redirectTo404();
        }

        const filename = new URL(req.url).searchParams.get("filename");
        if (!filename || !/^[a-zA-Z0-9_-]+_[a-z]{2}\.html$/.test(filename)) {
            return redirectTo404();
        }

        // one call per article opened on the blog: past 60 a minute, a loop running up the invocations
        if (await isRateLimited("article", 60, context)) {
            return tooManyRequests();
        }

        // Local preview (npm run dev, dev:watch, dev:live, dev:live:watch) compiles to .eleventy/ instead of in-place,
        // so prefer that compiled copy when present; production builds compile
        // articles/*.html in place and never leave a .eleventy/ folder behind.
        const articleDirs = [
            path.join(process.cwd(), ".eleventy", "articles"),
            path.join(process.cwd(), "articles")
        ];

        for (const articleDir of articleDirs) {
            const candidatePath = path.resolve(articleDir, filename);

            // Second barrier behind the filename allowlist above: never read outside the articles folder, even if that regex is loosened later.
            if (!candidatePath.startsWith(articleDir + path.sep)) {
                continue;
            }

            const headers = {
                "Content-Type": "text/html",
                "X-Content-Type-Options": "nosniff",
                "Vary": "Accept-Encoding"
            };

            // The copy compress-articles.mjs writes on the production build, smaller than what Netlify compresses on the fly; the local preview has none
            const compressed = acceptsBrotli(req) ? await readIfExists(`${candidatePath}.br`) : null;
            if (compressed) {
                return new Response(new Uint8Array(compressed), { headers: { ...headers, "Content-Encoding": "br" } });
            }

            const article = await readIfExists(candidatePath);
            if (article) {
                return new Response(new Uint8Array(article), { headers });
            }
        }

        return redirectTo404();
    } catch (error) {
        return internalError(context, error);
    }
};
