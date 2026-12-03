/**
 * Network module types — API configuration, response shapes, and search parameters.
 */

/** Configuration for the DED API client */
export interface DedClientConfig {
  /** Base URL of the DED Ingestion API (e.g. "http://localhost:8081") */
  baseUrl: string;
  /** API key for authenticated endpoints (sent via X-Api-Key header) */
  apiKey: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
}

/** Standard wrapped response from the API */
export interface DataResponse<T> {
  data: T;
}

/** Paginated response with cursor-based navigation */
export interface PaginatedResponse<T> {
  data: T;
  pagination: {
    cursor?: string;
    hasMore: boolean;
  };
}

/** Detailed fingerprint info returned from search/lookup endpoints */
export interface FingerprintDetail {
  eventId: string;
  documentId: string;
  documentRef: string;
  hash: string;
  createdAt: string;
  batchId?: string;
  tags?: Record<string, string>;
}

/** Merkle proof for a finalized fingerprint */
export interface FingerprintProof {
  hash: string;
  proof: {
    batchId: string;
    batchRoot: string;
    signature: string;
    proofPath: string[];
    proofIndices: number[];
    treeHeight: number;
  };
}

/** Batch detail, as returned by GET /v1/batches/{batchId} */
export interface BatchDetail {
  /** Batch UUID */
  id: string;
  orgId: string;
  /** NEW, QUEUED, PROCESSING, PENDING_COMMITMENT, FINALIZED_COMMITMENT or ERRORED_COMMITMENT */
  status: string;
  globalSnapshotHash?: string;
  globalSnapshotOrdinal?: number;
  /** Metagraph (currency) snapshot hash the batch was committed in */
  snapshotHash?: string;
  currencySnapshotOrdinal?: number;
  /** Merkle Patricia Trie root committed on chain for this batch */
  mptRoot?: string;
  /** Hash of the metagraph update message that carried the batch */
  updateHash?: string;
  retryCount: number;
  lastAttemptAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Fingerprint summary, as returned by GET /v1/batches/{batchId}/fingerprints */
export interface BatchFingerprint {
  id: string;
  hash: string;
  /** Fingerprint timestamp from the signed submission */
  timestamp: string;
  orgId: string;
  orgName?: string;
  tenantId?: string;
  tenantName?: string;
  status: string;
  createdAt: string;
}

/** Platform-wide statistics */
export interface PlatformStats {
  totalFingerprints: number;
  totalBatches: number;
  totalFinalized: number;
}

/** Fingerprint status for filtering */
export type FingerprintStatus =
  | 'UNASSIGNED'
  | 'ASSIGNED'
  | 'FINALIZED_COMMITMENT'
  | 'ERRORED_COMMITMENT';

/** Search query parameters for GET /v1/fingerprints */
export interface FingerprintSearchParams {
  documentId?: string;
  eventId?: string;
  documentRef?: string;
  datetimeStart?: string;
  datetimeEnd?: string;
  cursor?: string;
  limit?: number;
  tags?: Record<string, string>;
  forward?: boolean;
}

/** Result item from document upload */
export interface DocumentUploadResultItem {
  eventId: string;
  hash: string;
  accepted: boolean;
  document?: {
    s3Key: string;
    contentType: string;
    fileSize: number;
    uploadedAt: string;
  };
  errors: string[];
}

/** API error response shape */
export interface ApiErrorResponse {
  errors?: Array<{ message: string }>;
  message?: string;
}
