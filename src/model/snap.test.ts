import { describe, expect, it } from 'vitest';
import { snapFrame, snapLine, snapMove } from './snap';

describe('snapping', () => {
  it('lands the grabbed element on the grid', () => {
    expect(snapMove({ x: 13, y: 20, width: 50, height: 50 }, 10, 2, 8)).toEqual({ dx: 11, dy: 4 });
  });

  it('snaps drawn frames and never collapses them', () => {
    expect(snapFrame({ x: 5, y: 3, width: 98, height: 2 }, 8)).toEqual({ x: 8, y: 0, width: 96, height: 8 });
  });

  it('leaves untouched edges alone when resizing', () => {
    const before = { x: 13, y: 21, width: 100, height: 40 };
    expect(snapFrame({ ...before, width: 109 }, 8, before)).toEqual({ x: 13, y: 21, width: 107, height: 40 });
  });

  it('keeps the thickness of a line', () => {
    expect(snapLine({ x: 3, y: 5, width: 101, height: 2 }, 8)).toEqual({ x: 0, y: 8, width: 104, height: 2 });
  });
});
