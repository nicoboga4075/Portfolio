import { getStore } from "@netlify/blobs";
import type { Store } from "@netlify/blobs";
import { createHash } from "node:crypto";
import pkg from "../../../package.json" with { type: "json" };

// A CV of config.cvLinks: its public CVDesignR page and the date of its last change known in package.json
type CvLink = { href: string; updated: string };
// What Blobs keeps of a CV: the hash of its text (never the text itself) and the date that text was first seen
type CvState = { hash: string; updated: string };

const FETCH_TIMEOUT_MS = 10_000;
// The text of a CV is over 3000 characters: below this, the page is an error or a maintenance page, not a CV
const MIN_TEXT_LENGTH = 1000;

const cvLinks: [string, CvLink][] = Object.entries(pkg.config.cvLinks);

function cvStore(): Store {
    return getStore("cv-dates");
}

// The later of two YYYY-MM-DD dates
function latest(a: string, b: string): string {
    return a > b ? a : b;
}

// The text of a CV in its public page, without the markup (whose ids can change on their own) nor the age, which changes on each birthday without any change of the CV
export function cvText(html: string): string {
    const start = html.indexOf('id="public-cv"');
    if (start === -1) {
        throw new Error("No CV in the page");
    }
    const end = html.indexOf("<script", start);
    const text = html.slice(html.indexOf(">", start) + 1, end === -1 ? undefined : end)
        // Each tag with the text after it, in one pass: no part of the expression can match what the next one does, so it never goes back
        .replace(/<([^<>]*)>([^<]*)/g, (_match, tag: string, content: string) => tag.includes('BIRTH_DATE"') ? " " : ` ${content}`)
        .replace(/\s+/g, " ")
        .trim();
    if (text.length < MIN_TEXT_LENGTH) {
        throw new Error(`CV of ${text.length} characters only`);
    }
    return text;
}

// Reads the public page of a CV and dates it of today when its text is not the one last seen
async function checkCv(lang: string, { href, updated }: CvLink): Promise<void> {
    const response = await fetch(href, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) {
        throw new Error(`CVDesignR answered ${response.status}`);
    }
    const hash = createHash("sha256").update(cvText(await response.text())).digest("hex");
    const store = cvStore();
    const known = await store.get(lang, { type: "json" }) as CvState | null;
    if (known?.hash === hash) {
        return;
    }
    // The first check has nothing to compare with: the date of package.json
    const state: CvState = { hash, updated: known ? new Date().toISOString().slice(0, 10) : updated };
    await store.setJSON(lang, state);
}

// Checks every CV, each on its own: one that cannot be read keeps its last date, and is logged
export async function checkCvs(): Promise<void> {
    const results = await Promise.allSettled(cvLinks.map(([lang, link]) => checkCv(lang, link)));
    results.forEach((result, index) => {
        if (result.status === "rejected") {
            console.error(`CV ${cvLinks[index][0]} not checked`, result.reason);
        }
    });
}

// The date of the last change of each CV, by the address of its page: the one seen by the daily check, or the one of package.json when it is later or the CV was never checked
export async function cvDates(): Promise<Record<string, string>> {
    const store = cvStore();
    return Object.fromEntries(await Promise.all(cvLinks.map(async ([lang, { href, updated }]) => {
        const known = await store.get(lang, { type: "json" }) as CvState | null;
        return [href, latest(known?.updated ?? updated, updated)];
    })));
}
