import { describe, expect, it } from 'vitest';
import { translate } from '../i18n';
import { createElement, createProject } from '../model/factory';
import type { CanvasElement, Ink, Project } from '../model/schema';
import { describeFact } from './describe';
import { simplifyPath, toPoints, type Point } from './geometry';
import { readSketch } from './read';

const stroke = (points: number[]): Ink => ({ kind: 'stroke', id: crypto.randomUUID(), color: '#ff4d6d', width: 4, points });
const note = (x: number, y: number, text: string): Ink => ({ kind: 'note', id: crypto.randomUUID(), color: '#ff4d6d', size: 18, x, y, text });

// A hand never draws a perfect line, so every test path gets a repeatable wobble.
function hand(...corners: [number, number][]): number[] {
  const points: Point[] = [];
  for (const [index, [x, y]] of corners.entries()) {
    const next = corners[index + 1];
    if (!next) {
      points.push({ x, y });
      continue;
    }
    for (let step = 0; step < 12; step += 1) {
      const wobble = Math.sin((index * 12 + step) * 1.7) * 2.5;
      points.push({ x: x + ((next[0] - x) * step) / 12 + wobble, y: y + ((next[1] - y) * step) / 12 - wobble });
    }
  }
  return points.flatMap(({ x, y }) => [x, y]);
}

const box = (x: number, y: number, width: number, height: number) => hand([x, y], [x + width, y + 4], [x + width - 3, y + height], [x + 2, y + height - 5], [x + 6, y + 8]);

function circle(cx: number, cy: number, rx: number, ry: number): number[] {
  return Array.from({ length: 40 }, (_, index) => (index / 38) * Math.PI * 2).flatMap((angle) => [cx + Math.cos(angle) * rx + Math.sin(angle * 5) * 2, cy + Math.sin(angle) * ry]);
}

function setup(...sketch: Ink[]) {
  const project = createProject('Shop');
  const page = project.pages[0]!;
  const add = (name: string, component: CanvasElement['component'], x: number, y: number, width: number, height: number) => {
    const element = createElement('rect', { x, y, width, height }, 'desktop', project.tokens);
    Object.assign(element, { name, component });
    page.elements.push(element);
  };
  add('Hero', 'hero', 0, 0, 1440, 700);
  add('Buy', 'button', 200, 300, 180, 56);
  add('Cart', 'card', 900, 250, 300, 200);
  page.sketch.desktop = sketch;
  return project;
}

function read(project: Project, locale: 'en' | 'ar' = 'en') {
  return readSketch(project.pages[0]!, 'desktop', project.siteDirection).map((fact) => describeFact(fact, (key, params) => translate(locale, key, params)));
}

describe('readSketch', () => {
  it('reads an arrow drawn in one stroke, with the note beside it', () => {
    const arrow = stroke(hand([390, 330], [890, 340], [850, 310], [890, 340], [848, 368]));
    expect(read(setup(arrow, note(640, 300, 'opens the cart')))).toEqual(['Arrow from “Buy” to “Cart”: “opens the cart”.']);
  });

  it('reads an arrow whose head is drawn after its shaft, in either direction', () => {
    expect(read(setup(stroke(hand([390, 330], [890, 340])), stroke(hand([855, 310], [890, 340], [850, 372]))))).toEqual(['Arrow from “Buy” to “Cart”.']);
    expect(read(setup(stroke(hand([890, 340], [390, 330])), stroke(hand([390, 330], [425, 300])), stroke(hand([390, 330], [428, 360]))))).toEqual(['Arrow from “Cart” to “Buy”.']);
    expect(read(setup(stroke(hand([390, 330], [890, 340])), stroke(hand([390, 330], [425, 300])), stroke(hand([390, 330], [428, 360]))))).toEqual(['Arrow from “Cart” to “Buy”.']);
  });

  it('reads a plain line between two elements', () => {
    expect(read(setup(stroke(hand([390, 330], [890, 340]))))).toEqual(['Line joining “Buy” and “Cart”.']);
  });

  it('reads a circle around an element, but not the section behind it', () => {
    expect(read(setup(stroke(circle(290, 328, 140, 70))))).toEqual(['Circled: “Buy”.']);
    expect(read(setup(stroke(circle(290, 328, 140, 70))), 'ar')).toEqual(['أحطت بدائرة: «Buy».']);
  });

  it('reads a flow of screens drawn on empty space', () => {
    const facts = read(
      setup(
        stroke(box(100, 900, 260, 300)),
        note(230, 1040, 'Login'),
        // Four separate sides, as many people draw a box.
        stroke(hand([700, 900], [980, 902])),
        stroke(hand([982, 904], [980, 1200])),
        stroke(hand([978, 1202], [702, 1200])),
        stroke(hand([700, 1198], [702, 904])),
        note(840, 1040, 'Dashboard'),
        stroke(hand([370, 1050], [690, 1050], [655, 1020], [690, 1050], [655, 1085])),
      ),
    );
    expect(facts).toEqual([
      'Drew hand-drawn frame “Login” at the middle, start side of the page.',
      'Drew hand-drawn frame “Dashboard” at the middle of the page.',
      'Arrow from hand-drawn frame “Login” to hand-drawn frame “Dashboard”.',
    ]);
  });

  it('gathers handwriting into one statement and does not pretend to read it', () => {
    const letters = [0, 1, 2, 3, 4].map((index) => stroke(hand([1000 + index * 34, 300], [1010 + index * 34, 330], [1020 + index * 34, 305])));
    expect(read(setup(...letters))).toEqual(['Freehand drawing or handwriting at “Cart”.']);
  });

  it('returns nothing for an empty sketch and survives a single dot', () => {
    expect(read(setup())).toEqual([]);
    expect(read(setup(stroke([700, 1300])))).toEqual(['Freehand drawing or handwriting at the bottom center of the page.']);
  });
});

describe('simplifyPath', () => {
  it('keeps the shape of a line with far fewer points', () => {
    const path = toPoints(box(0, 0, 400, 300));
    const simple = simplifyPath(path, 4);
    expect(simple.length).toBeLessThan(path.length / 3);
    expect(simple[0]).toEqual(path[0]);
    expect(simple.at(-1)).toEqual(path.at(-1));
  });
});
