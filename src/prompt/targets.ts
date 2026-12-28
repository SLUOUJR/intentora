export const PROMPT_TARGETS = ['claudeCode', 'codex', 'cursor', 'v0', 'lovable'] as const;
export type PromptTarget = (typeof PROMPT_TARGETS)[number];

export interface TargetProfile {
  label: string;
  intro: (projectName: string) => string;
  stack: string[];
  workflow: string[];
  closing: string[];
}

// Each tool reads prompts differently: agents in a repository want a plan and a
// verification loop, while app builders work best with product language and one
// page per message.
export const TARGET_PROFILES: Record<PromptTarget, TargetProfile> = {
  claudeCode: {
    label: 'Claude Code',
    intro: (name) =>
      `You are implementing the website “${name}” in this repository. The specification below was produced from a visual sketch in Intentora and records the designer's intent for layout and behavior. Treat it as the source of truth.`,
    stack: [
      'If the repository already has a framework, follow its conventions. Otherwise use Vite + React + TypeScript with Tailwind CSS.',
      'Use CSS transitions or a small motion library (e.g. Motion) for the animations; do not add heavy dependencies.',
      'Expose the design tokens below as CSS custom properties and map them into the Tailwind theme.',
    ],
    workflow: [
      'Read the whole specification first, then propose a short file plan before writing code.',
      'Build shared layout pieces (tokens, navbar, footer) first, then implement one page at a time in the order listed.',
      'After each page, run the dev server and check every behavior listed for that page, on desktop and mobile widths.',
      'Keep components small and named after what they are in this spec.',
    ],
    closing: ['When done, report which checklist items you verified and anything you could not implement as specified.'],
  },
  codex: {
    label: 'Codex',
    intro: (name) =>
      `Implement the website “${name}” in this repository from the specification below, exported from an Intentora sketch. Layout and behavior in it are requirements.`,
    stack: [
      'Follow the framework, package manager and conventions already in the repository. In an empty one, use Vite + React + TypeScript with Tailwind CSS.',
      'Define the design tokens once as CSS custom properties and use them everywhere.',
      'Prefer CSS transitions for motion and avoid new dependencies unless a behavior needs one.',
    ],
    workflow: [
      'Work through the pages in the order listed, starting with the parts they share.',
      'Keep going until every page and behavior is implemented; do not stop at a plan or leave stubs.',
      'Run the type check, lint and build before finishing, and fix what they report.',
    ],
    closing: ['Finish with the commands you ran, their results, and any checklist item that is not met.'],
  },
  cursor: {
    label: 'Cursor',
    intro: (name) =>
      `Build the website “${name}” from the specification below (exported from an Intentora sketch). Apply it to the open project.`,
    stack: [
      'Match the existing project stack if there is one; otherwise React + TypeScript + Tailwind CSS.',
      'Put design tokens in a single theme file as CSS variables and reference them everywhere.',
    ],
    workflow: [
      'Create one component per section listed under each page, in the order given.',
      'Implement the behavior notes exactly; they are requirements, not suggestions.',
      'Keep responsive rules in the component itself, using the desktop vs mobile differences listed per page.',
    ],
    closing: ['List the files you created or changed at the end.'],
  },
  v0: {
    label: 'v0',
    intro: (name) =>
      `Create the website “${name}” described below. The layout and interaction details come from the designer's sketch and must be followed.`,
    stack: [
      'Use Next.js App Router, Tailwind CSS and shadcn/ui components where they fit.',
      'Use Framer Motion for entrance and hover animations.',
      'Define the design tokens as CSS variables in globals.css.',
    ],
    workflow: [
      'Generate one page per response. Start with the first page listed, then continue when asked.',
      'Every route listed in the site map should exist, even as a stub, so navigation works.',
    ],
    closing: ['Make the result responsive at 390px and 1440px widths.'],
  },
  lovable: {
    label: 'Lovable',
    intro: (name) =>
      `Build “${name}”. Below is the full design brief: what each page is for, what is on it from top to bottom, and exactly how each element should behave.`,
    stack: [
      'Use React, Tailwind CSS and shadcn/ui. No backend is required unless a behavior below needs one; if it does, ask before adding it.',
      'Apply the color and font choices below as the app theme.',
    ],
    workflow: [
      'Start with the first page and the shared navigation, then add the remaining pages one by one.',
      'Keep the visual style consistent with the tokens; do not introduce new colors.',
    ],
    closing: ['After building, walk through the checklist and fix anything that does not match.'],
  },
};
