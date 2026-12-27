import { MAX_ACTIONS, type AssistantAction } from '../ai/assistant/actions';
import type { Page, Project } from '../model/schema';
import { normalizeName, sameName } from '../site/targets';
import { nameOf } from './describe';
import type { SketchFact } from './read';

// The parts of a drawing that can be carried out without a model: a named frame is
// a page, and an arrow from an element is what clicking it does.
export function actionsFromSketch(facts: readonly SketchFact[], project: Project, page: Page): AssistantAction[] {
  const pageNamed = (label: string) => project.pages.find((candidate) => normalizeName(candidate.name) === normalizeName(label)) ?? project.pages.find((candidate) => sameName(candidate.name, label));
  const added = new Map<string, string>();
  for (const fact of facts) {
    if (fact.kind !== 'shape' || !normalizeName(fact.shape.label) || pageNamed(fact.shape.label)) continue;
    added.set(normalizeName(fact.shape.label), fact.shape.label.slice(0, 60));
  }

  const links = facts.flatMap((fact): AssistantAction[] => {
    if (fact.kind !== 'link' || !fact.directed || fact.from.kind !== 'element') return [];
    const target = nameOf(fact.from.element);
    if (!target) return [];
    const { to } = fact;
    if (to.kind === 'shape' && to.shape.label) return [{ type: 'setBehavior', page: page.name, target, click: 'navigate', clickTarget: pageNamed(to.shape.label)?.name ?? to.shape.label.slice(0, 60) }];
    if (to.kind !== 'element' || !nameOf(to.element)) return [];
    return [{ type: 'setBehavior', page: page.name, target, click: to.element.component === 'modal' ? 'openModal' : 'scrollTo', clickTarget: nameOf(to.element) }];
  });
  return [...[...added.values()].map((name): AssistantAction => ({ type: 'addPage', name })), ...links].slice(0, MAX_ACTIONS);
}
