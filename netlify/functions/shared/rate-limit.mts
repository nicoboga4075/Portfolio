import type { Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import type { Store } from "@netlify/blobs";
import { createHmac, randomBytes } from "node:crypto";
import { jsonResponse } from "./http.mjs";

// The calls of one visitor in the current window, kept in Netlify Blobs so they count across the instances of a function
type WindowCount = { count: number };

const WINDOW_MS = 60_000;
// The reads and writes one call may try before it gives up, each lost to another call of the same visitor written in between
const MAX_TRIES = 5;
// The entries deleted at the same time by the cleanup
const DELETE_BATCH = 50;

let instanceSalt = "";

// The 429 a visitor gets past the limit of a function, with the seconds to wait before the next window
export function tooManyRequests(): Response {
    const retryAfter = Math.ceil((WINDOW_MS - (Date.now() % WINDOW_MS)) / 1000);
    return jsonResponse({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
}

// The calls already counted in the current window from the entry Blobs holds, which may be missing or without its count
function storedCount(data: Partial<WindowCount> | null | undefined): number {
    // No entry yet, or a value that is not an object
    if (typeof data !== "object" || data === null) {
        return 0;
    }
    // No count key, or a count that is not a whole number of calls
    if (typeof data.count !== "number" || !Number.isInteger(data.count) || data.count < 0) {
        return 0;
    }
    return data.count;
}

// The number of the current window, the first part of the key of each entry
function currentWindow(): number {
    return Math.floor(Date.now() / WINDOW_MS);
}

function rateLimitStore(): Store {
    return getStore({ name: "rate-limits", consistency: "strong" });
}

// The secret that salts the hash of the IPs, a Netlify environment variable; without it, a random one of this instance, so an IP is never hashed without a salt: the calls are then counted per instance only
function rateLimitSalt(): string {
    const salt = process.env.RATE_LIMIT_SALT;
    if (salt) {
        return salt;
    }
    if (!instanceSalt) {
        instanceSalt = randomBytes(32).toString("hex");
        console.warn("RATE_LIMIT_SALT is not set: the calls are counted per instance only");
    }
    return instanceSalt;
}

// The condition of the write of a count: only over the entry read (its ETag), or only if there is still none; an entry read without its ETag, as the local Blobs server of netlify dev returns (its GET sends no ETag header, so an onlyIfNew write would always fail and limit every call), is written without a condition, a burst then able to lose a count
function writeCondition(entry: { etag?: string } | null): { onlyIfMatch: string } | { onlyIfNew: true } | Record<string, never> {
    // No entry yet
    if (!entry) {
        return { onlyIfNew: true };
    }
    // An entry with its ETag, as Netlify Blobs returns in production
    if (entry.etag) {
        return { onlyIfMatch: entry.etag };
    }
    return {};
}

// Whether the visitor of this request has already made `limit` calls to the function `name` in the current minute, counting this call otherwise: a function keeps its default address /.netlify/functions/<name>, which the rate limit of a Netlify config cannot (it needs a path of its own); the IP is stored as an HMAC with a secret salt, never in clear nor as a plain hash, which trying every IPv4 address would reverse, and Blobs failing lets the call through rather than blocking every visitor
export async function isRateLimited(name: string, limit: number, context: Context): Promise<boolean> {
    try {
        const store = rateLimitStore();
        // The window first: an entry of a past window is never read nor written again, so deletePastCounts can delete it without a race
        const key = `${currentWindow()}/${name}/${createHmac("sha256", rateLimitSalt()).update(context.ip).digest("hex")}`;
        // Calls at the same time read the same count: each write only goes through if the entry is still the one it read (its ETag, or no entry yet), else the call reads again, so a burst cannot overwrite its own counts
        for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
            const entry = await store.getWithMetadata(key, { type: "json" });
            const count = storedCount(entry?.data);
            if (count >= limit) {
                return true;
            }
            const condition = writeCondition(entry);
            const { modified } = await store.setJSON(key, { count: count + 1 } satisfies WindowCount, condition);
            if (modified) {
                return false;
            }
        }
        // Still beaten by other calls of the same visitor after every try: a burst that busy is past the limit anyway
        return true;
    } catch (error) {
        console.warn(`[${context.requestId}] Rate limit of ${name} not checked`, error);
        return false;
    }
}

// Deletes the entries of the past windows, since Blobs has no expiration: every key that does not start with the current window or a later one, those of the former <function>/<unsalted hash> keys included; an entry that fails to be deleted is left to the next run
export async function deletePastCounts(): Promise<void> {
    const store = rateLimitStore();
    const window = currentWindow();
    const { blobs } = await store.list();
    const past = blobs.map(({ key }) => key).filter(key => {
        const keyWindow = Number(key.split("/")[0]);
        // NaN for a former key, which starts with the name of the function: < alone would keep it forever
        return Number.isNaN(keyWindow) || keyWindow < window;
    });
    let failed = 0;
    for (let start = 0; start < past.length; start += DELETE_BATCH) {
        const results = await Promise.allSettled(past.slice(start, start + DELETE_BATCH).map(key => store.delete(key)));
        failed += results.filter(({ status }) => status === "rejected").length;
    }
    if (failed) {
        console.warn(`Rate limit: ${failed} of ${past.length} past entries not deleted`);
    }
}
