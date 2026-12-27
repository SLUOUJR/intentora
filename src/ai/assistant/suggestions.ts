import type { Project } from '../../model/schema';
import { hasSketch } from '../../sketch/read';
import { checkProject } from '../../quality/check';
import type { AssistantAction } from './actions';
import { FEATURED_TYPES, type FeaturedType } from './content';
import { pageBlocks } from './arrange';

export type SuggestionId = `build.${FeaturedType}` | 'run' | 'drawing' | 'fix' | 'animate' | 'faq' | 'contact' | 'holographic' | 'export';

export interface Suggestion {
  id: SuggestionId;
  // Null when the suggestion is a request the user should finish typing.
  actions: AssistantAction[] | null;
}

const MAX_SUGGESTIONS = 4;

// Reads the current design and offers the most useful next steps for it.
export function suggestNext(project: Project, activePageId: string): Suggestion[] {
  const elements = project.pages.flatMap((page) => page.elements);
  const page = project.pages.find((candidate) => candidate.id === activePageId) ?? project.pages[0];
  const drawing: Suggestion[] = page && hasSketch(page) ? [{ id: 'drawing', actions: null }] : [];
  if (elements.length === 0) return [...drawing, ...FEATURED_TYPES.map((type): Suggestion => ({ id: `build.${type}`, actions: null }))];

  const suggestions: Suggestion[] = [...drawing, { id: 'run', actions: [{ type: 'open', what: 'run' }] }];
  if (checkProject(project).some((finding) => finding.severity !== 'tip')) suggestions.push({ id: 'fix', actions: [{ type: 'fixIssues' }] });
  if (!elements.some((element) => element.behavior.animation.type !== 'none')) suggestions.push({ id: 'animate', actions: [{ type: 'animatePage', style: 'subtle', wholeSite: true }] });
  if (page && pageBlocks(page).length < 6) suggestions.push({ id: 'faq', actions: [{ type: 'addSection', section: { kind: 'faq' } }] });
  if (!elements.some((element) => element.component === 'input')) suggestions.push({ id: 'contact', actions: [{ type: 'addSection', section: { kind: 'contact' } }] });
  suggestions.push({ id: 'holographic', actions: [{ type: 'setTheme', mood: 'holographic' }] }, { id: 'export', actions: [{ type: 'open', what: 'export' }] });
  return suggestions.slice(0, MAX_SUGGESTIONS);
}
