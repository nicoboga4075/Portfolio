import type { Config } from "@netlify/functions";
import { deletePastCounts } from "./shared/rate-limit.mjs";

// Run by Netlify only: a scheduled function has no public address, hence no isTrustedRequest
export default async function handlerRateLimitCleanup(): Promise<void> {
    await deletePastCounts();
}

// Every hour, the retention the privacy policy gives (policy_en.html, policy_fr.html)
export const config: Config = { schedule: "@hourly" };
