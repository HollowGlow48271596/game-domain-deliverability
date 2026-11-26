import { z } from "zod";
import { infrai } from "./infrai.ts";

export const onboardingBody = z.object({
  domain: z.string().min(3),
  spf: z.string().min(1),
  dkimName: z.string().min(1),
  dkimContent: z.string().min(1),
  dmarc: z.string().min(1)
});
export type OnboardingBody = z.infer<typeof onboardingBody>;

export async function onboardSendingDomain(input: OnboardingBody) {
  const body = onboardingBody.parse(input);
  const zone = await infrai.dns.domain.add(body.domain);
  const records = [
    { zone_id: zone.zone_id, record_type: "TXT", name: body.domain, content: body.spf, ttl: 300 },
    { zone_id: zone.zone_id, record_type: "CNAME", name: body.dkimName, content: body.dkimContent, ttl: 300 },
    { zone_id: zone.zone_id, record_type: "TXT", name: `_dmarc.${body.domain}`, content: body.dmarc, ttl: 300 }
  ];
  for (const record of records) await infrai.dns.record.upsert(record);
  const dns = await infrai.dns.domain.verify(body.domain);
  const email = await infrai.email.domain.verify(body.domain);
  return { domain: body.domain, zone_id: zone.zone_id, recordsWritten: records.length, dnsStatus: dns.verification.status, emailStatus: email.verification.status };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const domain = process.env.SENDING_DOMAIN;
  const spf = process.env.SPF_CONTENT;
  const dkimName = process.env.DKIM_NAME;
  const dkimContent = process.env.DKIM_CONTENT;
  const dmarc = process.env.DMARC_CONTENT;
  if (!domain || !spf || !dkimName || !dkimContent || !dmarc) throw new Error("Set SENDING_DOMAIN, SPF_CONTENT, DKIM_NAME, DKIM_CONTENT, and DMARC_CONTENT");
  console.log(await onboardSendingDomain({ domain, spf, dkimName, dkimContent, dmarc }));
}
