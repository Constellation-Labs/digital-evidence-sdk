import { DedClient } from '../../src/network/index';
import type { BatchDetail, BatchFingerprint } from '../../src/network/index';

const mockFetch = jest.fn();
global.fetch = mockFetch;

const client = new DedClient({
  baseUrl: 'http://localhost:8081',
  apiKey: 'test-api-key',
});

// Response shapes captured from the mainnet API (org and tenant ids replaced).
const batch: BatchDetail = {
  id: '256d8a37-d324-4153-8ddd-e4d0fde0f148',
  orgId: '550e8400-e29b-41d4-a716-446655440000',
  status: 'FINALIZED_COMMITMENT',
  globalSnapshotHash: '023cc8549125751ce9a5c258cfbc14187ea6c08a03617eb33299c13b411e8eb7',
  globalSnapshotOrdinal: 7475925,
  snapshotHash: '22d738574bf887e831a0b182203752686b01024c94261fdbb5615941514b722d',
  currencySnapshotOrdinal: 3457957,
  mptRoot: '976c698166b8139202c809decb59ffa0d67867d2716ced2afd564c0724793980',
  updateHash: 'a673d01d1799c9bc1084de14781a05e1df05dfeb4617c462efeecfebc273d618',
  retryCount: 0,
  lastAttemptAt: '2026-12-03T18:43:05.548454Z',
  createdAt: '2026-12-03T18:43:05.53791Z',
  updatedAt: '2026-12-03T18:43:34.467496Z',
};

const batchFingerprint: BatchFingerprint = {
  id: '2d4cd7a7-fe74-4205-aab9-d45273eccea2',
  hash: '7f8ac69ef0e4a1c5398fd564e7229fb149c43c641298327896fed30894b4644b',
  timestamp: '2026-12-03T19:02:00.681Z',
  orgId: '550e8400-e29b-41d4-a716-446655440000',
  orgName: 'Example Org',
  tenantId: '123e4567-e89b-12d3-a456-426614174000',
  tenantName: 'example-tenant',
  status: 'FINALIZED_COMMITMENT',
  createdAt: '2026-12-03T19:02:00.820423Z',
};

beforeEach(() => {
  mockFetch.mockReset();
});

describe('BatchesApi', () => {
  it('get returns the batch with its committed MPT root', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ data: batch }) });

    const result = await client.batches.get(batch.id);

    expect(result.data.mptRoot).toBe(batch.mptRoot);
    expect(result.data.id).toBe(batch.id);
    expect(mockFetch.mock.calls[0][0]).toBe(`http://localhost:8081/v1/batches/${batch.id}`);
  });

  it('getFingerprints returns fingerprint summaries', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: [batchFingerprint] }),
    });

    const result = await client.batches.getFingerprints(batch.id);

    expect(result.data[0].hash).toBe(batchFingerprint.hash);
    expect(mockFetch.mock.calls[0][0]).toBe(
      `http://localhost:8081/v1/batches/${batch.id}/fingerprints`
    );
  });
});
