import assert from "node:assert/strict";
import { onboardingBody } from "./domain_onboarding.ts";

const parsed = onboardingBody.safeParse({ domain: "shop.example", spf: "v=spf1 include:mail.example ~all", dkimName: "game._domainkey", dkimContent: "dkim.example", dmarc: "v=DMARC1; p=quarantine" });
assert.equal(parsed.success, true);
assert.equal(onboardingBody.safeParse({ domain: "", spf: "x", dkimName: "x", dkimContent: "x", dmarc: "x" }).success, false);
console.log("domain input decision: valid storefront domain data is accepted; empty domain is rejected");
