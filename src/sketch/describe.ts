import type { Translate } from '../i18n';
import type { CanvasElement } from '../model/schema';
import type { DrawnShape, Place, SketchFact } from './read';

const MAX_NAME = 60;
const MAX_NAMES = 6;

export function nameOf(element: CanvasElement): string {
  return (element.name.trim() || element.text.replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME);
}

function elementName(element: CanvasElement, t: Translate): string {
  const name = nameOf(element);
  return name ? t('sketch.element', { name }) : t(`component.${element.component}`);
}

function elementNames(elements: readonly CanvasElement[], t: Translate): string {
  const names = elements.slice(0, MAX_NAMES).map((element) => elementName(element, t));
  return [...names, ...(elements.length > MAX_NAMES ? ['…'] : [])].join(', ');
}

function shapeName(shape: DrawnShape, t: Translate): string {
  if (shape.around.length > 0) return t('sketch.group', { names: elementNames(shape.around, t) });
  return shape.label ? t('sketch.shape', { label: shape.label }) : t('sketch.shapeNumber', { n: shape.number });
}

function placeName(place: Place, t: Translate): string {
  if (place.kind === 'element') return elementName(place.element, t);
  if (place.kind === 'shape') return shapeName(place.shape, t);
  return t('sketch.area', { area: t(`sketch.area.${place.area.row}.${place.area.column}`) });
}

export function describeFact(fact: SketchFact, t: Translate): string {
  switch (fact.kind) {
    case 'mark':
      return t(fact.label ? 'sketch.fact.markLabel' : 'sketch.fact.mark', { names: elementNames(fact.elements, t), label: fact.label });
    case 'shape':
      return t('sketch.fact.shape', { shape: shapeName(fact.shape, t), place: placeName(fact.at, t) });
    case 'link': {
      const key = fact.directed ? 'sketch.fact.link' : 'sketch.fact.line';
      return t(fact.label ? `${key}Label` : key, { from: placeName(fact.from, t), to: placeName(fact.to, t), label: fact.label });
    }
    case 'note':
      return t('sketch.fact.note', { place: placeName(fact.at, t), text: fact.text });
    case 'freehand':
      return t('sketch.fact.freehand', { place: placeName(fact.at, t) });
  }
}
