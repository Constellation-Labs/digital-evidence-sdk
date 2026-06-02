import type { Config } from "./config.js";
import type {
  DataResponse,
  PaginatedDataResponse,
  FingerprintDetails,
  FingerprintSummary,
  FingerprintGlobalStats,
  BatchInfo,
  MerklePatriciaInclusionProof,
  FingerprintSubmissionResult,
  DocumentUploadResponse,
  DocumentDownloadResult,
  X402PaymentRequired,
  PaymentOr,
} from "./types/api.js";
import type { FingerprintSubmission, DocumentInput } from "./types/fingerprint.js";

async function parsePaymentRequired(response: Response): Promise<X402PaymentRequired | null> {
  // Primary: parse 402 response body as JSON
  try {
    const body = await response.clone().json();
    if (body && Array.isArray(body.accepts)) {
      return body as X402PaymentRequired;
    }
  } catch {
    // fall through to header
  }
  // Fallback: X-PAYMENT-REQUIRED header (base64 JSON)
  const raw = response.headers.get("X-PAYMENT-REQUIRED");
  if (!raw) return null;
  return JSON.parse(atob(raw)) as X402PaymentRequired;
}

export class DedApiClient {
  private baseUrl: string;
  private apiKey?: string;

  constructor(config: Config) {
    this.baseUrl = config.apiBaseUrl.replace(/\/+$/, "");
    this.apiKey = config.apiKey;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}/v1${path}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };

    if (this.apiKey) {
      headers["X-Api-Key"] = this.apiKey;
    }

    const response = await fetch(url, { ...options, headers });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `DED API error: ${response.status} ${response.statusText} - ${body}`
      );
    }

    return response.json() as Promise<T>;
  }

  private async requestWithPayment<T>(
    path: string,
    options: RequestInit = {},
    paymentSignature?: string
  ): Promise<PaymentOr<T>> {
    const url = `${this.baseUrl}/v1${path}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };

    if (this.apiKey) {
      headers["X-Api-Key"] = this.apiKey;
    } else if (paymentSignature) {
      headers["X-PAYMENT"] = paymentSignature;
    }

    const response = await fetch(url, { ...options, headers });

    if (response.status === 402 && !this.apiKey) {
      const payment = await parsePaymentRequired(response);
      if (payment) {
        return { kind: "payment_required", payment };
      }
    }

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `DED API error: ${response.status} ${response.statusText} - ${body}`
      );
    }

    return { kind: "result", data: (await response.json()) as T };
  }

  async getStats(): Promise<FingerprintGlobalStats> {
    const resp = await this.request<DataResponse<FingerprintGlobalStats>>(
      "/fingerprints/stats"
    );
    return resp.data;
  }

  async getLatest(
    limit: number = 10,
    status?: string[]
  ): Promise<FingerprintSummary[]> {
    const params = new URLSearchParams();
    params.set("limit", String(limit));
    if (status?.length) {
      for (const s of status) params.append("status", s);
    }
    const resp = await this.request<DataResponse<FingerprintSummary[]>>(
      `/fingerprints/latest?${params}`
    );
    return resp.data;
  }

  async getFingerprint(hash: string): Promise<FingerprintDetails | null> {
    try {
      const resp = await this.request<DataResponse<FingerprintDetails>>(
        `/fingerprints/${hash}`
      );
      return resp.data;
    } catch (err) {
      if (err instanceof Error && err.message.includes("404")) return null;
      throw err;
    }
  }

  async getFingerprintProof(
    hash: string
  ): Promise<MerklePatriciaInclusionProof> {
    const resp =
      await this.request<DataResponse<MerklePatriciaInclusionProof>>(
        `/fingerprints/${hash}/proof`
      );
    return resp.data;
  }

  async getBatch(batchId: string): Promise<BatchInfo | null> {
    try {
      const resp = await this.request<DataResponse<BatchInfo>>(
        `/batches/${batchId}`
      );
      return resp.data;
    } catch (err) {
      if (err instanceof Error && err.message.includes("404")) return null;
      throw err;
    }
  }

  async getBatchFingerprints(
    batchId: string
  ): Promise<FingerprintSummary[] | null> {
    try {
      const resp = await this.request<DataResponse<FingerprintSummary[]>>(
        `/batches/${batchId}/fingerprints`
      );
      return resp.data;
    } catch (err) {
      if (err instanceof Error && err.message.includes("404")) return null;
      throw err;
    }
  }

  async searchFingerprints(
    params: {
      documentId?: string;
      eventId?: string;
      orgId?: string;
      tenantId?: string;
      documentRef?: string;
      datetimeStart?: string;
      datetimeEnd?: string;
      tags?: Record<string, string>;
      limit?: number;
      cursor?: string;
      forward?: boolean;
    }
  ): Promise<PaginatedDataResponse<FingerprintSummary[]>> {
    const qs = new URLSearchParams();
    if (params.documentId) qs.set("document_id", params.documentId);
    if (params.eventId) qs.set("event_id", params.eventId);
    if (params.orgId) qs.set("org_id", params.orgId);
    if (params.tenantId) qs.set("tenant_id", params.tenantId);
    if (params.documentRef) qs.set("document_ref", params.documentRef);
    if (params.datetimeStart) qs.set("datetime_start", params.datetimeStart);
    if (params.datetimeEnd) qs.set("datetime_end", params.datetimeEnd);
    if (params.tags) qs.set("tags", JSON.stringify(params.tags));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.cursor) qs.set("cursor", params.cursor);
    if (params.forward !== undefined)
      qs.set("forward", String(params.forward));

    return this.request<PaginatedDataResponse<FingerprintSummary[]>>(
      `/fingerprints?${qs}`
    );
  }

  async submitFingerprints(
    submissions: FingerprintSubmission[],
    paymentSignature?: string
  ): Promise<PaymentOr<FingerprintSubmissionResult[]>> {
    return this.requestWithPayment<FingerprintSubmissionResult[]>(
      "/fingerprints",
      {
        method: "POST",
        body: JSON.stringify(submissions),
      },
      paymentSignature
    );
  }

  async validateFingerprints(
    submissions: FingerprintSubmission[],
    paymentSignature?: string
  ): Promise<PaymentOr<unknown>> {
    return this.requestWithPayment("/fingerprints/validate", {
      method: "POST",
      body: JSON.stringify(submissions),
    }, paymentSignature);
  }

  async downloadDocument(
    eventId: string
  ): Promise<DocumentDownloadResult | null> {
    const url = `${this.baseUrl}/v1/fingerprints/${eventId}/document`;
    const headers: Record<string, string> = {};
    if (this.apiKey) {
      headers["X-Api-Key"] = this.apiKey;
    }

    const response = await fetch(url, { headers, redirect: "manual" });

    if (response.status === 307) {
      const location = response.headers.get("Location");
      if (!location) {
        throw new Error("307 redirect missing Location header");
      }
      return { eventId, downloadUrl: location };
    }

    if (response.status === 404) {
      return null;
    }

    const body = await response.text().catch(() => "");
    throw new Error(
      `DED API error: ${response.status} ${response.statusText} - ${body}`
    );
  }

  async uploadDocuments(
    fingerprints: FingerprintSubmission[],
    documents: DocumentInput[],
    paymentSignature?: string
  ): Promise<PaymentOr<DocumentUploadResponse>> {
    // Build raw multipart body with per-part Content-Length headers
    // (required by the DED server for pre-validation before streaming)
    const boundary = `----DedMcp${crypto.randomUUID().replace(/-/g, "")}`;
    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [];

    // Fingerprints JSON part
    const fingerprintsJson = JSON.stringify(fingerprints);
    const fingerprintsBytes = encoder.encode(fingerprintsJson);
    parts.push(
      encoder.encode(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="fingerprints"\r\n` +
          `Content-Type: application/json\r\n` +
          `Content-Length: ${fingerprintsBytes.byteLength}\r\n` +
          `\r\n`
      ),
      fingerprintsBytes,
      encoder.encode("\r\n")
    );

    // Document parts
    for (const doc of documents) {
      const docBytes = Buffer.from(doc.contentBase64, "base64");
      parts.push(
        encoder.encode(
          `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="${doc.documentRef}"; filename="${doc.documentRef}"\r\n` +
            `Content-Type: ${doc.contentType}\r\n` +
            `Content-Length: ${docBytes.byteLength}\r\n` +
            `\r\n`
        ),
        docBytes,
        encoder.encode("\r\n")
      );
    }

    // Final boundary
    parts.push(encoder.encode(`--${boundary}--\r\n`));

    // Concatenate all parts
    const totalLength = parts.reduce((sum, p) => sum + p.byteLength, 0);
    const body = new Uint8Array(totalLength);
    let offset = 0;
    for (const part of parts) {
      body.set(part, offset);
      offset += part.byteLength;
    }

    const url = `${this.baseUrl}/v1/fingerprints/upload`;
    const headers: Record<string, string> = {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
    };

    if (this.apiKey) {
      headers["X-Api-Key"] = this.apiKey;
    } else if (paymentSignature) {
      headers["X-PAYMENT"] = paymentSignature;
    }

    const response = await fetch(url, {
      method: "POST",
      headers,
      body,
    });

    if (response.status === 402 && !this.apiKey) {
      const payment = await parsePaymentRequired(response);
      if (payment) {
        return { kind: "payment_required", payment };
      }
    }

    if (!response.ok) {
      const respBody = await response.text().catch(() => "");
      throw new Error(
        `DED API error: ${response.status} ${response.statusText} - ${respBody}`
      );
    }

    return { kind: "result", data: (await response.json()) as DocumentUploadResponse };
  }
}
