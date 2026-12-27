import { expect, it } from 'vitest';
import { termEnd } from './term';

it('ends a term on the same day, or the last day of a shorter month', () => {
  expect(termEnd('month', new Date('2027-01-31T10:00:00Z'))).toBe('2027-02-28T10:00:00.000Z');
  expect(termEnd('year', new Date('2028-02-29T10:00:00Z'))).toBe('2029-02-28T10:00:00.000Z');
  expect(termEnd('month', new Date('2026-12-27T10:00:00Z'))).toBe('2027-01-27T10:00:00.000Z');
  expect(termEnd('none')).toBeNull();
});
