import { useMemo, useState } from 'react';
import { useT } from '../../i18n';
import type { Project } from '../../model/schema';
import { findPage, useEditor } from '../../store/projectStore';
import { mirrorProject } from '../../studio/mirror';
import { Button, TextInput } from '../controls';
import { ModalFooter } from '../Modal';
import { PagePreview } from './PagePreview';

const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

function Side({ project, title, pageId }: { project: Project; title: string; pageId: string }) {
  const viewport = useEditor((state) => state.viewport);
  const page = findPage(project, pageId);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-xs text-ink-400">{title}</figcaption>
      <PagePreview
        elements={page.elements}
        viewport={viewport}
        height={page.canvasHeight[viewport]}
        direction={project.siteDirection}
        tokens={project.tokens}
        className={`rounded-lg border border-ink-800 ${viewport === 'mobile' ? 'max-w-64' : ''}`}
      />
    </figure>
  );
}

export function MirrorTab({ onDone }: { onDone: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const [language, setLanguage] = useState(project.siteDirection === 'ltr' ? 'ar' : 'en');
  const mirrored = useMemo(() => {
    const draft = structuredClone(project);
    mirrorProject(draft, project.siteLanguage);
    return draft;
  }, [project]);
  const valid = LANGUAGE_TAG.test(language.trim());

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="mb-5 max-w-60">
          <TextInput label={t('mirror.language')} value={language} dir="ltr" maxLength={35} onChange={setLanguage} />
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Side project={project} title={t('mirror.before', { direction: t(`direction.${project.siteDirection}`) })} pageId={activePageId} />
          <Side project={mirrored} title={t('mirror.after', { direction: t(`direction.${mirrored.siteDirection}`) })} pageId={activePageId} />
        </div>
      </div>
      <ModalFooter status={t('mirror.note')}>
        <Button
          variant="primary"
          disabled={!valid}
          testId="apply-mirror"
          onClick={() => {
            useEditor.getState().mutate((draft) => mirrorProject(draft, language.trim()));
            onDone();
          }}
        >
          {t('mirror.apply')}
        </Button>
      </ModalFooter>
    </>
  );
}
