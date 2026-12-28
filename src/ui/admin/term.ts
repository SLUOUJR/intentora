export type Term = 'month' | 'year' | 'none';

// Ends on the same day of a later month, or on its last day when that month is shorter.
export function termEnd(term: Term, from = new Date()): string | null {
  if (term === 'none') return null;
  const months = term === 'year' ? 12 : 1;
  const end = new Date(from);
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return end.toISOString();
}
