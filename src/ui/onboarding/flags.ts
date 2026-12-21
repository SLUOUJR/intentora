const TOUR_DONE_KEY = 'intentora.tourDone';
const SEEN_VERSION_KEY = 'intentora.seenVersion';

// Storage can be unavailable (private browsing, blocked cookies); onboarding
// then simply shows again, which is harmless.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // See read().
  }
}

export function markTourDone(): void {
  write(TOUR_DONE_KEY, '1');
}

export type Onboarding = 'tour' | 'whatsNew' | null;

// A first visit gets the tour. Someone who already had a project from an
// earlier version gets the release notes once instead.
export function decideOnboarding(hadProject: boolean, version: string): Onboarding {
  const seen = read(SEEN_VERSION_KEY);
  write(SEEN_VERSION_KEY, version);
  if (!hadProject && read(TOUR_DONE_KEY) === null) return 'tour';
  if (seen !== version && (hadProject || seen !== null)) return 'whatsNew';
  return null;
}
