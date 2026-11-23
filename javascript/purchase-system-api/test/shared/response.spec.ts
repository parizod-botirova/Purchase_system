import { nonSnakeCaseKeys } from '@shared/utils/snake-case.js';
import { ok, paginated } from '@shared/utils/response.js';

describe('response helpers', () => {
  it('wraps data in the success envelope', () => {
    expect(ok({ a: 1 })).toEqual({ success: true, data: { a: 1 } });
  });

  it('computes total_pages', () => {
    expect(paginated([1, 2], 2, 20, 41).meta).toEqual({
      page: 2,
      limit: 20,
      total: 41,
      total_pages: 3,
    });
    expect(paginated([], 1, 20, 0).meta?.total_pages).toBe(0);
  });

  it('finds camelCase keys anywhere in a payload', () => {
    expect(nonSnakeCaseKeys({ ok_key: 1, nested: [{ badKey: 2 }] })).toEqual([
      '.nested[0].badKey',
    ]);
    expect(nonSnakeCaseKeys(paginated([{ file_name: 'a' }], 1, 10, 1))).toEqual(
      [],
    );
  });
});
