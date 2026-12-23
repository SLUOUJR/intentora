import { describe, expect, it } from 'vitest';
import { applyComponent, suggestComponent } from './components';
import { createElement, defaultTokens, deriveFrame } from './factory';

const tokens = defaultTokens();
const rect = (x: number, y: number, width: number, height: number) => createElement('rect', { x, y, width, height }, 'desktop', tokens);

describe('component suggestions', () => {
  it.each([
    [rect(0, 0, 1440, 72), 'navbar'],
    [rect(0, 80, 1440, 520), 'hero'],
    [rect(0, 1400, 1440, 200), 'footer'],
    [rect(0, 700, 1440, 400), 'section'],
    [rect(100, 400, 180, 52), 'button'],
    [rect(100, 400, 480, 48), 'input'],
    [rect(100, 400, 40, 40), 'icon'],
    [rect(100, 400, 320, 220), 'card'],
  ] as const)('suggests %#', (element, expected) => {
    expect(suggestComponent(element, 'desktop', 1600)).toBe(expected);
  });

  it('does not suggest for converted elements or non-rectangles', () => {
    const button = rect(100, 400, 180, 52);
    applyComponent(button, 'button', tokens);
    expect(suggestComponent(button, 'desktop', 1600)).toBeNull();
    expect(suggestComponent(createElement('text', { x: 0, y: 0, width: 300, height: 60 }, 'desktop', tokens), 'desktop', 1600)).toBeNull();
  });

  it('styles buttons with the primary token', () => {
    const element = rect(0, 0, 200, 50);
    applyComponent(element, 'button', tokens);
    expect(element.style.fill).toBe(tokens.colors.primary);
  });
});

describe('viewport frames', () => {
  it('fits a wide desktop frame inside the mobile gutter', () => {
    expect(deriveFrame({ x: 0, y: 100, width: 1440, height: 400 }, 'desktop', 'mobile')).toEqual({ x: 16, y: 100, width: 358, height: 400 });
  });

  it('keeps small elements at their size', () => {
    const frame = deriveFrame({ x: 1200, y: 10, width: 120, height: 40 }, 'desktop', 'mobile');
    expect(frame.width).toBe(120);
    expect(frame.x + frame.width).toBeLessThanOrEqual(390 - 16);
  });
});
