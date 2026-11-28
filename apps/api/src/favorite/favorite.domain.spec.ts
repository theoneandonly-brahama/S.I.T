import { describe, expect, it } from 'vitest';
import { normalizeFavoriteTarget } from './favorite.domain.js';

describe('favorite domain', () => {
  it('normalizes valid target', () => {
    expect(normalizeFavoriteTarget('PROGRAM', '  id-1  ')).toEqual({
      targetType: 'PROGRAM',
      targetId: 'id-1',
    });
  });
  it('rejects invalid type', () => {
    expect(() => normalizeFavoriteTarget('BAD', 'id')).toThrow(/targetType/);
  });
});
