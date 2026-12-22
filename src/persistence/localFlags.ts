// Storage can be unavailable (private browsing, blocked cookies). Flags are only
// conveniences, so callers fall back to their default.
export function readFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeFlag(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // See readFlag().
  }
}
