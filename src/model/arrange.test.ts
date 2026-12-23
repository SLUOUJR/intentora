import { describe, expect, it } from 'vitest';
import { alignFrames, distributeFrames } from './arrange';
import { alignToOthers } from './guides';

const site = { x: 0, y: 0, width: 1440, height: 900 };
const box = (x: number, y: number, width = 100, height = 50) => ({ x, y, width, height });

describe('arranging', () => {
  it('aligns one element to the site and several to each other', () => {
    expect(alignFrames([box(10, 10)], 'centerX', site)).toEqual([box(670, 10)]);
    expect(alignFrames([box(10, 10), box(300, 80, 200)], 'right', site).map((frame) => frame.x)).toEqual([400, 300]);
  });

  it('spreads elements evenly whatever order they were drawn in', () => {
    expect(distributeFrames([box(500, 0), box(0, 0), box(110, 0)], 'x').map((frame) => frame.x)).toEqual([500, 0, 250]);
  });

  it('pulls a dragged edge onto a near one and leaves far ones alone', () => {
    const near = alignToOthers(box(103, 300), [box(100, 0)], 6);
    expect(near).toMatchObject({ dx: -3, dy: 0 });
    expect(near.guides).toEqual([{ axis: 'x', at: 100, from: 0, to: 350 }]);
    expect(alignToOthers(box(130, 300), [box(100, 0, 300)], 6).guides).toEqual([]);
  });
});
