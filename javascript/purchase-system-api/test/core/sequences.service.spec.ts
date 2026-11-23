import type { Sql } from '@shared/types/sql.types.js';
import { SequencesService } from '@modules/core/services/sequences.service.js';
import type { SequencesRepository } from '@modules/core/repositories/sequences.repository.js';

describe('SequencesService (formatting)', () => {
  let counter = 0;
  const repo = {
    increment: async () => ++counter,
  } as unknown as SequencesRepository;
  const service = new SequencesService(repo);
  const tx = { query: async () => [] } as unknown as Sql;

  beforeEach(() => (counter = 0));

  it('formats yearly numbers', async () => {
    expect(await service.next(tx, 'XR', 2026, 6)).toBe('XR-2026-000001');
    expect(await service.next(tx, 'RJ', 2027, 5)).toBe('RJ-2027-00002');
  });

  it('formats numbers without a year', async () => {
    expect(await service.next(tx, 'XT', 0, 5)).toBe('XT-00001');
  });

  it('rejects a bad prefix', async () => {
    await expect(service.next(tx, 'x1', 2026, 6)).rejects.toThrow(
      /invalid sequence prefix/,
    );
  });
});
