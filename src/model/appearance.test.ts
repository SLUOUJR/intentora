import { describe, expect, it } from 'vitest';
import { gradientLine, textAlignOf, textDirectionOf, withOpacity } from './appearance';
import { createElement, createProject } from './factory';

const { tokens } = createProject('Test');
const frame = { x: 0, y: 0, width: 100, height: 40 };

describe('appearance', () => {
  it('adds transparency to a color only when it is needed', () => {
    expect(withOpacity('#112233', 100)).toBe('#112233');
    expect(withOpacity('#112233', 50)).toBe('#11223380');
    expect(withOpacity('#112233', 0)).toBe('#11223300');
  });

  it('matches the end points of a CSS gradient', () => {
    const across = gradientLine(90, 200, 100);
    expect([across.start.x, across.start.y, across.end.x, across.end.y].map(Math.round)).toEqual([0, 50, 200, 50]);
    const down = gradientLine(180, 200, 100);
    expect(down.start.y).toBeCloseTo(0);
    expect(down.end.y).toBeCloseTo(100);
  });

  it('aligns text by the site direction and shapes to the center', () => {
    const text = createElement('text', frame, 'desktop', tokens);
    const box = createElement('rect', frame, 'desktop', tokens);
    expect(textAlignOf(text, 'rtl')).toBe('right');
    expect(textAlignOf(box, 'rtl')).toBe('center');
    text.style.textAlign = 'end';
    expect(textAlignOf(text, 'rtl')).toBe('left');
    expect(textAlignOf(text, 'ltr')).toBe('right');
  });

  it('reads the direction from the first letter', () => {
    expect(textDirectionOf('1. Draw', 'rtl')).toBe('ltr');
    expect(textDirectionOf('«ارسم» in Intentora', 'ltr')).toBe('rtl');
    expect(textDirectionOf('48', 'rtl')).toBe('rtl');
  });
});
