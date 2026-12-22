import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../../api/http';
import { createBlock, deleteBlock, listBlocks } from '../../api/library';
import { useT, type MessageKey } from '../../i18n';
import { findPage, useEditor } from '../../store/projectStore';
import { blockFromElements, BUILT_IN_BLOCKS, createBuiltInBlock, insertBlock } from '../../studio/blocks';
import type { Block, SavedBlock } from '../../studio/blockSchema';
import { mirrorFrame } from '../../studio/mirror';
import { Button, TextInput } from '../controls';
import { icons } from '../icons';
import { PagePreview } from './PagePreview';

function BlockCard({ block, title, onInsert, onDelete, testId }: { block: Block; title: string; onInsert: () => void; onDelete?: () => void; testId?: string }) {
  const t = useT();
  const tokens = useEditor((state) => state.project.tokens);
  const direction = useEditor((state) => state.project.siteDirection);
  const viewport = useEditor((state) => state.viewport);
  const elements = useMemo(
    () =>
      block.direction === direction
        ? block.elements
        : block.elements.map((element) => {
            const frame = element.frames[viewport];
            return frame ? { ...element, frames: { ...element.frames, [viewport]: mirrorFrame(frame, viewport) } } : element;
          }),
    [block, direction, viewport],
  );
  return (
    <li className="group relative overflow-hidden rounded-xl border border-ink-700 bg-ink-850 transition-colors focus-within:border-ink-500 hover:border-ink-500">
      <button type="button" onClick={onInsert} data-testid={testId} className="block w-full text-start">
        <span className="grid h-40 place-items-center overflow-hidden bg-ink-950 p-3">
          <PagePreview elements={elements} viewport={viewport} height={block.height[viewport]} direction={direction} tokens={tokens} className={`rounded-md ${viewport === 'mobile' ? 'w-20' : 'w-full'}`} />
        </span>
        <span className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium">
          <span className="truncate" dir="auto">
            {title}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-ink-400 group-hover:text-signal">
            {icons.plus}
            {t('blocks.insert')}
          </span>
        </span>
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} aria-label={t('blocks.delete', { name: title })} title={t('blocks.delete', { name: title })} className="absolute end-2 top-2 grid size-8 place-items-center rounded-md border border-ink-700 bg-ink-900 text-ink-400 hover:text-red-400">
          {icons.trash}
        </button>
      )}
    </li>
  );
}

export function BlocksTab({ onDone }: { onDone: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const selectedIds = useEditor((state) => state.selectedIds);
  const [saved, setSaved] = useState<SavedBlock[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const builtIn = useMemo(() => BUILT_IN_BLOCKS.map((kind) => ({ kind, block: createBuiltInBlock(kind, project) })), [project]);
  const selection = findPage(project, activePageId).elements.filter((element) => selectedIds.includes(element.id));

  useEffect(() => {
    const controller = new AbortController();
    listBlocks(controller.signal).then(setSaved, () => {
      if (!controller.signal.aborted) setError('blocks.loadFailed');
    });
    return () => controller.abort();
  }, []);

  const insert = (block: Block) => {
    const editor = useEditor.getState();
    let inserted: string[] = [];
    editor.mutate((draft) => {
      inserted = insertBlock(draft, activePageId, block);
    });
    editor.select(inserted);
    onDone();
  };

  const saveSelection = async () => {
    try {
      const block = await createBlock(blockFromElements(name.trim(), selection, project));
      setSaved((current) => [block, ...current]);
      setName('');
      setError(null);
    } catch (failure) {
      if (!(failure instanceof ApiError)) throw failure;
      setError(failure.code === 'tooManyBlocks' ? 'blocks.tooMany' : failure.code === 'tooLarge' ? 'blocks.tooLarge' : 'projects.actionFailed');
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteBlock(id);
      setSaved((current) => current.filter((block) => block.id !== id));
    } catch (failure) {
      if (!(failure instanceof ApiError)) throw failure;
      setError('projects.actionFailed');
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {builtIn.map(({ kind, block }) => (
          <BlockCard key={kind} block={block} title={t(`block.${kind}`)} onInsert={() => insert(block)} testId={`block-${kind}`} />
        ))}
      </ul>

      <h3 className="mt-8 mb-3 text-sm font-semibold">{t('blocks.mine')}</h3>
      {selection.length > 0 ? (
        <form
          className="mb-4 flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void saveSelection();
          }}
        >
          <div className="w-72 max-w-full">
            <TextInput label={t('blocks.name', { n: selection.length })} value={name} maxLength={80} onChange={setName} />
          </div>
          <Button type="submit" variant="outline" disabled={!name.trim()} testId="save-block">
            {t('blocks.save')}
          </Button>
        </form>
      ) : (
        <p className="mb-4 text-sm text-ink-400">{t('blocks.selectFirst')}</p>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-red-400">
          {t(error)}
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="saved-blocks">
        {saved.map((block) => (
          <BlockCard key={block.id} block={block} title={block.name} onInsert={() => insert(block)} onDelete={() => void remove(block.id)} />
        ))}
      </ul>
    </div>
  );
}
