import { describe, expect, it } from 'vitest';
import { placeCallout } from './placement';

const screen = { width: 1280, height: 800 };
const size = { width: 320, height: 180 };

describe('placeCallout', () => {
  it('centres the callout when there is no target', () => {
    expect(placeCallout(null, size, screen)).toMatchObject({ side: 'center', arrow: null, callout: { top: 310, left: 480 } });
  });

  it('goes below a target near the top and points at its centre', () => {
    const placement = placeCallout({ top: 10, left: 1100, width: 120, height: 40 }, size, screen);
    expect(placement.side).toBe('bottom');
    expect(placement.callout.left).toBe(screen.width - size.width - 12);
    expect(placement.arrow).toEqual({ left: 1160 - (screen.width - size.width - 12) });
  });

  it('goes beside a tall side panel', () => {
    expect(placeCallout({ top: 56, left: 0, width: 256, height: 744 }, size, screen).side).toBe('right');
    expect(placeCallout({ top: 56, left: 960, width: 320, height: 744 }, size, screen).side).toBe('left');
  });

  it('overlays a target that fills the screen', () => {
    expect(placeCallout({ top: 0, left: 0, width: 1280, height: 800 }, size, screen).side).toBe('center');
  });
});
