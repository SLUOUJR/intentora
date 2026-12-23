import type { CanvasElement, ComponentType, Page, Project } from '../model/schema';

export function normalizeName(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\u064b-\u065f\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// True when one name appears as whole words inside the other.
export function sameName(a: string, b: string): boolean {
  const [left, right] = [normalizeName(a), normalizeName(b)];
  if (!left || !right) return false;
  return left === right || ` ${left} `.includes(` ${right} `) || ` ${right} `.includes(` ${left} `);
}

// Behavior targets are free text ("the pricing section"), so they are matched
// against element names, preferring an exact match.
export function findByIntent(page: Page, source: CanvasElement, target: string, component: ComponentType | null): CanvasElement | null {
  const candidates = page.elements.filter((element) => element !== source && (!component || element.component === component));
  const wanted = normalizeName(target);
  if (!wanted) return component && candidates.length === 1 ? (candidates[0] ?? null) : null;
  return (
    candidates.find((element) => normalizeName(element.name) === wanted) ??
    candidates.find((element) => element.name.trim() && sameName(element.name, target)) ??
    (component && candidates.length === 1 && normalizeName(target).split(' ').includes(component) ? (candidates[0] ?? null) : null)
  );
}

// A navbar is drawn as one text: the brand, then its links.
export function menuLabels(text: string): string[] {
  return text.split(/[·|•\n]/).map((part) => part.trim()).filter(Boolean);
}

export function menuPage(project: Project, label: string): Page | undefined {
  return project.pages.find((page) => normalizeName(page.name) === normalizeName(label)) ?? project.pages.find((page) => sameName(page.name, label));
}
