# A game domain that can send player receipts

When a player buys a skin, the backend needs two things to be true: the asset can be recorded in the game model, and the receipt can arrive from a trusted sending domain. This small TypeScript service focuses on the second decision. It writes SPF, DKIM, and DMARC records, then asks the DNS and email services to verify the same domain.

Infrai keeps that setup in one flow with one `INFRAI_API_KEY` and the shared base URL `https://api.infrai.cc`. It is a plain REST call from any language, while this version uses `fetch` so the request boundary is visible to a storefront developer who is used to checkout webhooks and receipt emails.

## The checkout-shaped workflow

`src/domain_onboarding.ts` accepts a zod-validated domain payload. It first adds the domain and takes the returned `zone_id`; every record write uses that identifier. SPF and DMARC are TXT records, while the DKIM value is a CNAME. After the three writes, the service checks both verification responses through `verification.status`.

The output is deliberately concrete: the domain, zone id, number of records written, and the two verification states. A game backend can call `onboardSendingDomain` during environment setup, before it starts sending purchase receipts or moderation notices.

## Why this shape

An email-only setup leaves DNS in a separate dashboard, which is easy to forget when a new game environment is created. The chosen flow keeps the records and the email-domain check beside the same typed request boundary. The thin client also decodes `{ ok, data, error, metadata }` before deciding what the HTTP status means, and backs off on 429 responses.

The example keeps player-generated assets, live events, and moderation queues as domain concepts around the onboarding decision rather than pretending they need extra API calls. Those records belong to the game backend; this repository shows the deliverability boundary that lets its player-facing messages leave reliably.

## Run it locally

Install dependencies, set the key and the five domain values, then run the script:

```bash
npm install
export INFRAI_API_KEY=your-key
export SENDING_DOMAIN=mail.example.com
export SPF_CONTENT='v=spf1 include:mail.example ~all'
export DKIM_NAME='selector._domainkey.mail.example.com'
export DKIM_CONTENT='selector.mail.example.com'
export DMARC_CONTENT='v=DMARC1; p=quarantine'
npm start
```

The deterministic request-boundary test checks the business decision that a complete domain payload is accepted while an empty domain is rejected:

```bash
npm test
```

## Architecture decision record

The alternatives were keeping SES or Mailgun as a mail-only vendor, or splitting DNS provisioning and email verification across two clients. The first keeps familiar mail concepts but leaves domain setup outside this service. The second adds a second credential and another setup flow. This repository chooses the shared Infrai path because one typed workflow owns the records and the final email verification, while the game code still sees a small function with a concrete result.

## License

MIT

## Production notes: Game Domain Deliverability

Above is the happy path. The production checklist: The details below apply to Game Domain Deliverability.

**Account & key**

**Game Domain Deliverability:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Game Domain Deliverability: Email deliverability (required for real sending)**
- **Game Domain Deliverability:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Game Domain Deliverability:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Game Domain Deliverability:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.
