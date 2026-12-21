import { beforeEach, describe, expect, it } from 'vitest';
import { decideOnboarding, markTourDone } from './flags';

describe('decideOnboarding', () => {
  beforeEach(() => localStorage.clear());

  it('starts the tour on a first visit', () => {
    expect(decideOnboarding(false, '0.0.2')).toBe('tour');
  });

  it('shows release notes to someone upgrading with a saved project', () => {
    expect(decideOnboarding(true, '0.0.2')).toBe('whatsNew');
    expect(decideOnboarding(true, '0.0.2')).toBeNull();
  });

  it('stays quiet once the tour is done and the version is unchanged', () => {
    markTourDone();
    expect(decideOnboarding(false, '0.0.2')).toBeNull();
    expect(decideOnboarding(false, '0.0.2')).toBeNull();
  });

  it('shows release notes after a version change', () => {
    markTourDone();
    decideOnboarding(false, '0.0.2');
    expect(decideOnboarding(false, '0.0.3')).toBe('whatsNew');
  });
});
