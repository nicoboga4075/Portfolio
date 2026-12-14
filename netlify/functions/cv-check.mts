import type { Config } from "@netlify/functions";
import { checkCvs } from "./shared/cv-dates.mjs";

// Run by Netlify only: a scheduled function has no public address, hence no isTrustedRequest
export default async function handlerCvCheck(): Promise<void> {
    await checkCvs();
}

// Every day at 21:00 UTC, the late evening in Paris all year round: a change of the day gets the date of that day
export const config: Config = { schedule: "0 21 * * *" };
