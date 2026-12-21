import { useMemo, useState } from 'react';
import { isConfigured, useAiSettings } from '../ai/settings';
import { reviewPage, type ReviewFinding } from '../ai/tasks';
import { useAiTask } from '../ai/useAiTask';
import { useLocaleStore, useT } from '../i18n';
import { checkProject, healthScore, type Finding, type Severity } from '../quality/check';
import { findPage, useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { Button } from './controls';
import { icons } from './icons';
import { Modal } from './Modal';

const SEVERITY_STYLE: Record<Severity, string> = {
  error: 'border-red-800/70 bg-red-950/60 text-red-300',
  warning: 'border-amber-800/70 bg-amber-950/50 text-amber-300',
  tip: 'border-ink-600 bg-ink-800 text-ink-300',
};

function SeverityBadge({ severity }: { severity: Severity }) {
  const t = useT();
  return (
    <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${SEVERITY_STYLE[severity]}`}>
      {t(`check.severity.${severity}`)}
    </span>
  );
}

function scoreTone(score: number): string {
  if (score >= 85) return 'text-emerald-400';
  if (score >= 60) return 'text-amber-400';
  return 'text-red-400';
}

export function CheckDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const aiReady = useAiSettings((state) => isConfigured(state.settings));
  const openAiSetup = useUi((state) => state.openAiSetup);
  const findings = useMemo(() => checkProject(project), [project]);
  const score = healthScore(findings);
  const reviewTask = useAiTask();
  const [review, setReview] = useState<{ pageId: string; findings: ReviewFinding[] } | null>(null);
  const activePage = findPage(project, activePageId);

  const reveal = (finding: Finding) => {
    const editor = useEditor.getState();
    editor.setActivePage(finding.pageId);
    if (finding.viewport) editor.setViewport(finding.viewport);
    if (finding.elementId) editor.select([finding.elementId]);
    onClose();
  };

  const runReview = async () => {
    if (!aiReady) {
      openAiSetup();
      return;
    }
    const pageId = activePage.id;
    const result = await reviewTask.run((signal) => reviewPage(useAiSettings.getState().settings, project, activePage, locale, signal));
    if (result) setReview({ pageId, findings: result });
  };

  const pageName = (pageId: string) => project.pages.find((page) => page.id === pageId)?.name ?? '';
  const reviewedPage = review ? project.pages.find((page) => page.id === review.pageId) : undefined;

  return (
    <Modal labelledBy="check-title" onClose={onClose} className="h-[min(760px,90vh)] w-[min(640px,94vw)]" testId="check-dialog">
      <header className="flex items-start gap-4 border-b border-ink-800 px-5 py-4">
        <div className="me-auto">
          <h2 id="check-title" className="text-base font-semibold">
            {t('check.title')}
          </h2>
          <p className="mt-1 text-sm text-ink-400">{t('check.intro')}</p>
        </div>
        <p className={`text-sm font-semibold tabular-nums ${scoreTone(score)}`} data-testid="health-score">
          {t('check.score', { score })}
        </p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {findings.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-emerald-400">{t('check.none')}</p>
        ) : (
          <ul className="divide-y divide-ink-800">
            {findings.map((finding, index) => (
              <li key={`${finding.code}-${finding.elementId ?? finding.pageId}-${finding.viewport ?? ''}-${index}`}>
                <button type="button" onClick={() => reveal(finding)} className="flex w-full items-start gap-3 px-5 py-3 text-start transition-colors hover:bg-ink-850">
                  <SeverityBadge severity={finding.severity} />
                  <span className="min-w-0 flex-1 text-sm text-ink-100" dir="auto">
                    {t(`finding.${finding.code}`, finding.params)}
                    <span className="mt-0.5 block text-xs text-ink-500">
                      {pageName(finding.pageId)}
                      {finding.viewport && ` · ${t(finding.viewport === 'desktop' ? 'topbar.desktop' : 'topbar.mobile')}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {review && reviewedPage && (
          <section className="border-t border-ink-800 px-5 py-4" data-testid="ai-review">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <span className="text-signal">{icons.sparkle}</span>
              {t('check.aiTitle', { page: reviewedPage.name })}
            </h3>
            {review.findings.length === 0 ? (
              <p className="text-sm text-ink-400">{t('check.aiNone')}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {review.findings.map((finding, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <SeverityBadge severity={finding.severity} />
                    <div className="min-w-0 flex-1 text-sm" dir="auto">
                      {finding.element && <p className="text-xs text-ink-400">{finding.element}</p>}
                      <p className="text-ink-100">{finding.message}</p>
                      {finding.suggestion && <p className="mt-1 text-ink-300">{finding.suggestion}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-ink-800 px-5 py-3">
        {reviewTask.state.status === 'error' && <p className="text-xs text-red-400">{t(reviewTask.state.message)}</p>}
        <span className="me-auto" />
        {reviewTask.running ? (
          <Button onClick={reviewTask.cancel}>
            {t('check.aiReviewing')} · {t('prompt.cancel')}
          </Button>
        ) : (
          <Button variant="outline" onClick={() => void runReview()} testId="ai-review-button">
            {icons.sparkle}
            {aiReady ? t('check.ai') : t('ai.setUp')}
          </Button>
        )}
        <Button onClick={onClose}>{t('check.close')}</Button>
      </footer>
    </Modal>
  );
}
