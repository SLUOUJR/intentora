import { z } from 'zod';
import { behaviorSchema, type Behavior, type CanvasElement, type Page, type Project } from '../model/schema';
import { generatePrompt } from '../prompt/generate';
import { TARGET_PROFILES, type PromptTarget } from '../prompt/targets';
import { AiError, complete, completeWithPictures } from './client';
import type { AiSettings } from './settings';

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', ar: 'Arabic' };

// Models often wrap JSON in prose or code fences; take the outermost object.
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = fenced?.[1] ?? text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) throw new AiError('badResponse');
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new AiError('badResponse');
  }
}

function pageSpec(project: Project, page: Page): string {
  return generatePrompt(project, { target: 'claudeCode', pageIds: [page.id] });
}

export async function refinePrompt(settings: AiSettings, prompt: string, target: PromptTarget, signal?: AbortSignal): Promise<string> {
  const tool = TARGET_PROFILES[target].label;
  const text = await complete(settings, {
    signal,
    maxTokens: 8192,
    system: [
      `You improve build prompts for ${tool}.`,
      'Rewrite the specification so it is clearer and easier to execute, in the structure that works best for that tool.',
      'Keep every page, element, behavior, token value, route and checklist item. Do not add features, pages or content that are not in the input.',
      'Resolve ambiguity only by making implicit requirements explicit (for example focus states, reduced motion, empty states that are already mentioned).',
      'Reply with the rewritten prompt in Markdown only, with no preface or closing remarks.',
    ].join(' '),
    user: prompt,
  });
  return text.trim();
}

const findingSchema = z.object({
  severity: z.enum(['error', 'warning', 'tip']),
  element: z.string().max(200).nullable().optional(),
  message: z.string().min(1).max(600),
  suggestion: z.string().max(600).optional(),
});

export type ReviewFinding = z.infer<typeof findingSchema>;

export async function reviewPage(settings: AiSettings, project: Project, page: Page, locale: string, signal?: AbortSignal): Promise<ReviewFinding[]> {
  const text = await complete(settings, {
    signal,
    maxTokens: 3000,
    system: [
      'You are a senior UX designer reviewing a website page specification before it is built.',
      'Look for missing interaction states, unclear behavior, accessibility risks, weak calls to action, mobile problems and inconsistent navigation.',
      'Only report concrete, actionable issues grounded in the specification. At most 12 findings.',
      `Write message and suggestion in ${LANGUAGE_NAMES[locale] ?? 'English'}.`,
      'Reply with JSON only: {"findings":[{"severity":"error"|"warning"|"tip","element":"element name or null","message":"...","suggestion":"..."}]}',
    ].join(' '),
    user: pageSpec(project, page),
  });
  const parsed = z.object({ findings: z.array(findingSchema).max(30) }).safeParse(extractJson(text));
  if (!parsed.success) throw new AiError('badResponse');
  return parsed.data.findings;
}

export async function suggestBehavior(
  settings: AiSettings,
  project: Project,
  page: Page,
  element: CanvasElement,
  signal?: AbortSignal,
): Promise<Behavior> {
  const pages = project.pages.map((candidate) => ({ id: candidate.id, name: candidate.name, path: candidate.path }));
  const text = await complete(settings, {
    signal,
    maxTokens: 1500,
    system: [
      'You are an interaction designer. Propose tasteful, conventional behavior for one element of a website page.',
      'Prefer subtle motion. Only add a click action when the element is clearly interactive. Fill states only when they make sense for the component.',
      'Reply with JSON only, matching exactly this shape:',
      JSON.stringify({
        appear: { trigger: 'immediate|scrollIntoView|afterDelay|onEvent', delayMs: 0, event: '' },
        animation: { type: 'none|fade|slideUp|slideDown|slideFromStart|slideFromEnd|scale|bounce', durationMs: 300, easing: 'ease|easeIn|easeOut|easeInOut|linear|spring' },
        hover: { effect: 'none|lift|glow|darken|lighten|underline|scale|showTooltip', note: '' },
        click: { action: 'none|navigate|openModal|toggle|submit|scrollTo|externalLink', targetPageId: null, target: '', effect: 'none|ripple|press|pulse' },
        states: { empty: '', loading: '', error: '' },
        notes: '',
      }),
      'targetPageId must be null or one of the page ids provided.',
    ].join(' '),
    user: JSON.stringify({
      element: { name: element.name, component: element.component, text: element.text, currentBehavior: element.behavior },
      pages,
      pageSpecification: pageSpec(project, page),
    }),
  });
  const parsed = behaviorSchema.safeParse(extractJson(text));
  if (!parsed.success) throw new AiError('badResponse');
  const behavior = parsed.data;
  if (behavior.click.targetPageId && !project.pages.some((candidate) => candidate.id === behavior.click.targetPageId)) {
    behavior.click.targetPageId = null;
  }
  return behavior;
}

const BUILD_MAX_TOKENS = 32_000;
const BUILD_TIMEOUT_MS = 10 * 60_000;

// Pulls the HTML document out of a reply that may be wrapped in a code fence.
export function extractHtmlDocument(text: string): string {
  const fenced = /```(?:html)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = fenced?.[1] ?? text;
  const start = candidate.search(/<!doctype html|<html[\s>]/i);
  const end = candidate.toLowerCase().lastIndexOf('</html>');
  if (start < 0) throw new AiError('badResponse');
  if (end < start) throw new AiError('truncated');
  return candidate.slice(start, end + '</html>'.length);
}

export async function buildSite(settings: AiSettings, project: Project, drawings: string[] = [], signal?: AbortSignal): Promise<string> {
  const specification = generatePrompt(project, { target: 'claudeCode', pageIds: project.pages.map((page) => page.id) });
  const { text } = await completeWithPictures(settings, {
    signal,
    images: drawings,
    maxTokens: BUILD_MAX_TOKENS,
    timeoutMs: BUILD_TIMEOUT_MS,
    system: [
      'You are a senior front-end engineer. Build the complete website described by the specification as ONE self-contained HTML file.',
      'Put all CSS in a <style> element and all JavaScript in a <script> element. Do not load any external script, stylesheet, image or API; Google Fonts are the only allowed exception.',
      'Implement every page. Switch pages with location.hash routes that mirror each page route (for example #/menu), and make every navigation behavior work.',
      'Implement every behavior exactly: appearance triggers (use IntersectionObserver for scroll reveals and timers for delays), animations with the stated duration and easing, hover and focus effects, click actions and feedback, and modals with focus trapping and Escape to close.',
      'Show empty, loading and error states where the specification defines them, with a small toggle to demonstrate each one.',
      'Use the design tokens as CSS custom properties, respect lang and dir, use logical CSS properties, and make the layout responsive at 390px and 1440px.',
      'Use inline SVG or CSS gradients for images. Respect prefers-reduced-motion.',
      'Pen drawings over the page explain how it should work; follow what they mean and never draw them on the site.',
      'Reply with the HTML document only, starting with <!DOCTYPE html>, with no explanation.',
    ].join(' '),
    user: specification,
  });
  return extractHtmlDocument(text);
}
