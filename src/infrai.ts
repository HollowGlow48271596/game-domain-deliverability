type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string; hint?: string };
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  status: number;
  code: string;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const baseUrl = "https://api.infrai.cc";
const apiKey = process.env.INFRAI_API_KEY;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!apiKey) throw new Error("INFRAI_API_KEY is required");
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const envelope = (await response.json()) as Envelope<T>;
    if (!envelope.ok) {
      const detail = envelope.error ?? {};
      if (response.status === 429 && attempt < 3) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        const waitMs = Number.isFinite(retryAfter) ? retryAfter * 1000 : 250 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      throw new InfraiError(detail.code ?? "REQUEST_REJECTED", detail.message ?? detail.hint ?? "Request rejected", response.status);
    }
    return envelope.data as T;
  }
  throw new Error("Request retry budget exhausted");
}

export const infrai = {
  dns: {
    domain: {
      add: (domain: string) => request<{ zone_id: string }>("POST", "/v1/dns/domain/add", { domain }),
      verify: (domain: string) => request<{ verification: { status: string } }>("POST", "/v1/dns/domain/verify", { domain })
    },
    record: {
      upsert: (record: { zone_id: string; record_type: string; name: string; content: string; ttl?: number; priority?: number }) =>
        request("PUT", "/v1/dns/record/upsert", record)
    }
  },
  email: {
    domain: {
      verify: (domain: string) => request<{ verification: { status: string } }>("POST", "/v1/email/domain/verify", { domain }),
      rotate_dkim: (domain: string) => request("POST", `/v1/email/domain/rotate_dkim/${domain}`)
    }
  }
};
