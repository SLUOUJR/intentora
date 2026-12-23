import { readFlag, writeFlag } from '../../persistence/localFlags';

const TOUR_DONE_KEY = 'intentora.tourDone';
const SEEN_VERSION_KEY = 'intentora.seenVersion';

export function markTourDone(): void {
  writeFlag(TOUR_DONE_KEY, '1');
}

export type Onboarding = 'tour' | 'whatsNew' | null;

// A first visit gets the tour. Someone who already had a project from an
// earlier version gets the release notes once instead.
export function decideOnboarding(hadProject: boolean, version: string): Onboarding {
  const seen = readFlag(SEEN_VERSION_KEY);
  writeFlag(SEEN_VERSION_KEY, version);
  if (!hadProject && readFlag(TOUR_DONE_KEY) === null) return 'tour';
  if (seen !== version && (hadProject || seen !== null)) return 'whatsNew';
  return null;
}
