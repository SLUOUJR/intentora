import { describe, expect, it } from 'vitest';
import { createElement, createPage, defaultTokens } from './factory';
import { arrangeMobile } from './responsive';
import type { CanvasElement, Frame, ShapeKind } from './schema';

function element(name: string, frame: Frame, options: { shape?: ShapeKind; text?: string; fontSize?: number } = {}): CanvasElement {
  const created = createElement(options.shape ?? 'rect', frame, 'desktop', defaultTokens());
  created.name = name;
  created.text = options.text ?? '';
  if (options.fontSize) created.style.fontSize = options.fontSize;
  return created;
}

function arrange(elements: CanvasElement[], direction: 'ltr' | 'rtl' = 'ltr') {
  const page = createPage('Home', '/');
  page.elements = elements;
  arrangeMobile(page, direction);
  return { page, frame: (name: string) => page.elements.find((candidate) => candidate.name === name)!.frames.mobile! };
}

const threeCards = () => [0, 1, 2].map((index) => element(`Card ${index + 1}`, { x: 120 + index * 420, y: 200, width: 360, height: 240 }));

describe('arrangeMobile', () => {
  it('stacks a row of cards into one column in reading order', () => {
    const { frame } = arrange(threeCards());
    expect(frame('Card 1')).toMatchObject({ x: 16, width: 358 });
    expect(frame('Card 2').y).toBe(frame('Card 1').y + 240 + 16);
    expect(frame('Card 3').y).toBe(frame('Card 2').y + 240 + 16);
  });

  it('starts from the right in a right-to-left site', () => {
    const { frame } = arrange(threeCards(), 'rtl');
    expect(frame('Card 3').y).toBeLessThan(frame('Card 1').y);
  });

  it('keeps full-width bands edge to edge and their content inside them', () => {
    const { frame } = arrange([
      element('Hero', { x: 0, y: 0, width: 1440, height: 600 }),
      element('Title', { x: 120, y: 160, width: 700, height: 140 }, { shape: 'text', text: 'Coffee roasted the morning you order it.', fontSize: 56 }),
    ]);
    const hero = frame('Hero');
    const title = frame('Title');
    expect(hero).toMatchObject({ x: 0, width: 390 });
    expect(title.x).toBeGreaterThanOrEqual(16);
    expect(title.y + title.height).toBeLessThanOrEqual(hero.y + hero.height);
  });

  it('keeps small items side by side when they fit', () => {
    const { frame } = arrange([
      element('Bar', { x: 0, y: 0, width: 1440, height: 80 }),
      element('Logo', { x: 40, y: 20, width: 90, height: 40 }),
      element('Menu', { x: 1300, y: 20, width: 60, height: 40 }),
    ]);
    expect(frame('Logo').y).toBe(frame('Menu').y);
    expect(frame('Menu').x + 60).toBe(374);
  });

  it('shrinks large type and leaves body text alone', () => {
    const { page } = arrange([
      element('Title', { x: 120, y: 0, width: 700, height: 80 }, { shape: 'text', text: 'Hello', fontSize: 56 }),
      element('Body', { x: 120, y: 120, width: 700, height: 80 }, { shape: 'text', text: 'Hello', fontSize: 18 }),
    ]);
    expect(page.elements.map((candidate) => candidate.style.mobileFontSize)).toEqual([35, null]);
  });

  it('leaves elements hidden on mobile hidden', () => {
    const hidden = element('Aside', { x: 0, y: 0, width: 200, height: 100 });
    hidden.frames.mobile = null;
    arrange([hidden]);
    expect(hidden.frames.mobile).toBeNull();
  });

  it('reads a text column before the picture beside it', () => {
    const { frame } = arrange([
      element('Picture', { x: 120, y: 190, width: 440, height: 500 }),
      element('Title', { x: 700, y: 210, width: 620, height: 170 }, { shape: 'text', text: 'Title' }),
      element('Intro', { x: 760, y: 420, width: 560, height: 100 }, { shape: 'text', text: 'Intro' }),
      element('Action', { x: 1090, y: 570, width: 230, height: 60 }),
    ], 'rtl');
    const order = ['Title', 'Intro', 'Action', 'Picture'].map((name) => frame(name).y);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('keeps overlapping shapes together as one scaled picture', () => {
    const { frame } = arrange([
      element('Card', { x: 200, y: 100, width: 600, height: 400 }),
      element('Note', { x: 100, y: 300, width: 300, height: 100 }),
    ]);
    const scale = 358 / 700;
    expect(frame('Note').x).toBe(16);
    expect(frame('Card').x - frame('Note').x).toBeCloseTo(100 * scale, 0);
    expect(frame('Card').width).toBe(Math.round(600 * scale));
  });

  it('keeps each question with its answer', () => {
    const text = (name: string, x: number, y: number) => element(name, { x, y, width: 500, height: 30 }, { shape: 'text', text: name });
    const { frame } = arrange([text('Q1', 120, 100), text('Q2', 740, 100), text('A1', 120, 140), text('A2', 740, 140)]);
    const order = ['Q1', 'A1', 'Q2', 'A2'].map((name) => frame(name).y);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('settles shapes that only touch at a corner', () => {
    const { frame } = arrange([element('A', { x: 100, y: 100, width: 500, height: 200 }), element('B', { x: 590, y: 120, width: 500, height: 200 })]);
    expect(frame('A').y).not.toBe(frame('B').y);
  });
});
