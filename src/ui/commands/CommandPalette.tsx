import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { COMMANDS, shortcutFor, type Command } from '../../commands/commands';
import { shortcutLabel } from '../../commands/shortcuts';
import { useT } from '../../i18n';
import { useSettings } from '../../settings/store';
import { findPage, useEditor } from '../../store/projectStore';
import { icons } from '../icons';
import { Modal } from '../Modal';

interface Entry {
  id: string;
  title: string;
  detail: string;
  shortcut: string;
  run: () => void;
}

const MAX_ELEMENT_RESULTS = 8;

// Arabic is searched without diacritics or alef and ya variants, as people type it.
function searchable(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const shortcuts = useSettings((state) => state.settings.shortcuts);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const entries = useMemo<Entry[]>(() => {
    const words = searchable(query).split(/\s+/).filter(Boolean);
    const matches = (...texts: string[]) => {
      const text = searchable(texts.join(' '));
      return words.every((word) => text.includes(word));
    };
    const commands = COMMANDS.filter((command: Command) => command.id !== 'view.commands' && matches(t(command.label), t(`commandGroup.${command.group}`))).map((command) => ({
      id: command.id,
      title: t(command.label),
      detail: t(`commandGroup.${command.group}`),
      shortcut: shortcutFor(command, shortcuts),
      run: command.run,
    }));
    const pages = project.pages
      .filter((page) => matches(page.name, page.path, t('inspector.page')))
      .map((page) => ({ id: page.id, title: page.name, detail: `${t('inspector.page')} · ${page.path}`, shortcut: '', run: () => useEditor.getState().setActivePage(page.id) }));
    const elements = words.length
      ? findPage(project, activePageId)
          .elements.filter((element) => matches(element.name, element.text))
          .slice(0, MAX_ELEMENT_RESULTS)
          .map((element) => ({ id: element.id, title: element.name || element.text, detail: t(`component.${element.component}`), shortcut: '', run: () => useEditor.getState().select([element.id]) }))
      : [];
    return [...commands, ...pages, ...elements];
  }, [query, project, activePageId, shortcuts, t]);

  const active = Math.min(index, entries.length - 1);

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  // Closing first lets a command open its own dialog.
  const run = (entry: Entry | undefined) => {
    if (!entry) return;
    onClose();
    entry.run();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (entries.length) setIndex((active + step + entries.length) % entries.length);
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      run(entries[active]);
    }
  };

  return (
    <Modal labelledBy="commands-title" onClose={onClose} className="h-[min(520px,80vh)] w-[min(600px,94vw)]" testId="command-palette">
      <h2 id="commands-title" className="sr-only">
        {t('command.commands')}
      </h2>
      <div className="flex items-center gap-3 border-b border-ink-800 px-4">
        <span className="text-ink-400">{icons.search}</span>
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={entries[active] ? `command-${active}` : undefined}
          aria-label={t('command.search')}
          placeholder={t('command.search')}
          dir="auto"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
          className="h-13 min-w-0 flex-1 bg-transparent text-base text-ink-100 placeholder:text-ink-500 focus:outline-none"
          data-testid="command-search"
        />
        <button type="button" onClick={onClose} aria-label={t('prompt.close')} className="grid size-8 place-items-center rounded-md text-ink-400 hover:bg-ink-800 hover:text-ink-100">
          {icons.close}
        </button>
      </div>
      <ul ref={listRef} id="command-list" role="listbox" aria-label={t('command.commands')} className="min-h-0 flex-1 overflow-y-auto p-2">
        {entries.map((entry, position) => (
          <li
            key={entry.id}
            id={`command-${position}`}
            role="option"
            aria-selected={position === active}
            onPointerMove={() => setIndex(position)}
            onClick={() => run(entry)}
            className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${position === active ? 'bg-ink-800 text-ink-100' : 'text-ink-300'}`}
          >
            <span className="min-w-0 flex-1 truncate" dir="auto">
              {entry.title}
            </span>
            <span className="shrink-0 text-xs text-ink-500">{entry.detail}</span>
            {entry.shortcut && (
              <kbd dir="ltr" className="shrink-0 rounded border border-ink-700 px-1.5 py-0.5 font-mono text-[11px] text-ink-400">
                {shortcutLabel(entry.shortcut)}
              </kbd>
            )}
          </li>
        ))}
        {entries.length === 0 && <li className="px-3 py-8 text-center text-sm text-ink-400">{t('command.none')}</li>}
      </ul>
    </Modal>
  );
}
