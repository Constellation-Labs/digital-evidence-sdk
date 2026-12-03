import { DedHttpClient } from './http-client';
import type { DataResponse, BatchDetail, BatchFingerprint } from './types';

/**
 * API client for batch endpoints (all public, no API key required).
 */
export class BatchesApi {
  constructor(private readonly http: DedHttpClient) {}

  /**
   * Get batch details by ID.
   *
   * @param batchId - UUID of the batch
   * @returns Batch detail including status, MPT root and snapshot references
   */
  async get(batchId: string): Promise<DataResponse<BatchDetail>> {
    return this.http.getPublic<DataResponse<BatchDetail>>(`/v1/batches/${batchId}`);
  }

  /**
   * Get all fingerprints in a batch.
   *
   * @param batchId - UUID of the batch
   * @returns Summaries of the fingerprints in this batch
   */
  async getFingerprints(batchId: string): Promise<DataResponse<BatchFingerprint[]>> {
    return this.http.getPublic<DataResponse<BatchFingerprint[]>>(
      `/v1/batches/${batchId}/fingerprints`
    );
  }
}
