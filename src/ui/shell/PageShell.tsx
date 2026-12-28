import type { ReactNode } from 'react';
import { useT } from '../../i18n';
import { navigate } from '../../router';
import { AccountMenu } from './AccountMenu';
import { Brand } from './Brand';

export function PageShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const t = useT();
  return (
    <div className="holo-backdrop flex h-full flex-col">
      <header className="glass z-30 mx-3 mt-3 flex h-14 shrink-0 items-center gap-3 rounded-[20px] px-3 sm:px-4">
        <Brand compact />
        <nav className="flex min-w-0 items-center gap-2 text-sm" aria-label={t('projects.title')}>
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              navigate({ name: 'projects' });
            }}
            className="rounded-md text-ink-300 hover:text-ink-100"
            data-testid="breadcrumb-projects"
          >
            {t('projects.title')}
          </a>
          <span className="text-ink-600" aria-hidden="true">
            /
          </span>
          <span className="truncate text-ink-100">{title}</span>
        </nav>
        <div className="ms-auto">
          <AccountMenu />
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-400">{description}</p>
          <div className="mt-8 flex flex-col gap-5">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function Card({ title, description, aside, testId, children }: { title: string; description?: string; aside?: ReactNode; testId?: string; children?: ReactNode }) {
  return (
    <section className="glass rounded-[20px] p-5 sm:p-6" data-testid={testId}>
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="me-auto min-w-0">
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-400">{description}</p>}
        </div>
        {aside}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-red-400/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
      {children}
    </p>
  );
}

export function Loading() {
  return <div className="glass h-64 animate-pulse rounded-[20px]" aria-busy="true" />;
}
