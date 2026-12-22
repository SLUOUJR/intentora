import type { ReactNode } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { ALIGNMENTS, type Alignment } from '../../model/arrange';
import { findPage, useEditor } from '../../store/projectStore';
import { IconButton, Section } from '../controls';
import { icons } from '../icons';

const ALIGN_ICON: Record<Alignment, ReactNode> = {
  left: icons.alignLeft,
  centerX: icons.alignCenterX,
  right: icons.alignRight,
  top: icons.alignTop,
  centerY: icons.alignCenterY,
  bottom: icons.alignBottom,
};

export function ArrangePanel() {
  const t = useT();
  const blocks = useEditor((state) => {
    const chosen = findPage(state.project, state.activePageId).elements.filter((element) => state.selectedIds.includes(element.id));
    return new Set(chosen.map((element) => element.groupId ?? element.id)).size;
  });
  const { alignSelected, distributeSelected, stackSelected } = useEditor.getState();
  return (
    <Section title={t(blocks > 1 ? 'arrange.together' : 'arrange.toPage')}>
      {/* Left and right are physical here, so the row keeps its order in Arabic. */}
      <div className="flex flex-wrap gap-0.5" dir="ltr" role="group" aria-label={t('arrange.title')}>
        {ALIGNMENTS.filter((alignment) => blocks > 1 || !['top', 'centerY', 'bottom'].includes(alignment)).map((alignment) => (
          <IconButton key={alignment} label={t(`arrange.${alignment}` satisfies MessageKey)} onClick={() => alignSelected(alignment)} testId={`align-${alignment}`}>
            {ALIGN_ICON[alignment]}
          </IconButton>
        ))}
        {blocks > 2 && (
          <>
            <IconButton label={t('arrange.spaceX')} onClick={() => distributeSelected('x')} testId="space-x">
              {icons.spaceX}
            </IconButton>
            <IconButton label={t('arrange.spaceY')} onClick={() => distributeSelected('y')} testId="space-y">
              {icons.spaceY}
            </IconButton>
          </>
        )}
        <IconButton label={t('arrange.front')} onClick={() => stackSelected('front')} testId="to-front">
          {icons.toFront}
        </IconButton>
        <IconButton label={t('arrange.back')} onClick={() => stackSelected('back')} testId="to-back">
          {icons.toBack}
        </IconButton>
      </div>
    </Section>
  );
}
