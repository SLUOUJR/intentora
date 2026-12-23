import { describe, expect, it } from 'vitest';
import { containFrame, limitMove, settlePage } from './bounds';
import { createElement, createPage, defaultTokens } from './factory';
import type { Frame } from './schema';

const rect = (frame: Frame) => createElement('rect', frame, 'desktop', defaultTokens());

describe('containFrame', () => {
  it('pulls a frame back inside the sides and the top', () => {
    expect(containFrame({ x: 1400, y: -30, width: 200, height: 50 }, 'desktop')).toEqual({ x: 1240, y: 0, width: 200, height: 50 });
    expect(containFrame({ x: -20, y: 10, width: 100, height: 50 }, 'mobile')).toEqual({ x: 0, y: 10, width: 100, height: 50 });
  });

  it('narrows a frame wider than the site', () => {
    expect(containFrame({ x: 40, y: 0, width: 900, height: 50 }, 'mobile')).toEqual({ x: 0, y: 0, width: 390, height: 50 });
  });
});

describe('limitMove', () => {
  it('stops a selection at the edge without changing its spacing', () => {
    const frames = [
      { x: 100, y: 40, width: 100, height: 40 },
      { x: 300, y: 80, width: 100, height: 40 },
    ];
    expect(limitMove(frames, -500, -500, 'desktop')).toEqual({ dx: -100, dy: -40 });
    expect(limitMove(frames, 5000, 10, 'desktop')).toEqual({ dx: 1040, dy: 10 });
  });
});

describe('settlePage', () => {
  it('grows the page when an element is dropped below its end', () => {
    const page = createPage('Home', '/');
    page.elements.push(rect({ x: 0, y: 1500, width: 200, height: 400 }));
    settlePage(page, 'ltr');
    expect(page.canvasHeight.desktop).toBe(1900);
  });
});
