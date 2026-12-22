import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { suggestNext } from '../../ai/assistant/suggestions';
import { isConfigured, useAiSettings } from '../../ai/settings';
import { useLocaleStore, useT } from '../../i18n';
import { useEditor } from '../../store/projectStore';
import { useUi } from '../../store/uiStore';
import { icons } from '../icons';
import { assistantName, useAssistant, type ChatMessage } from './assistantStore';
import { BrainPanel } from './BrainPanel';
import { Orb } from './Orb';

const MAX_REQUEST_CHARS = 2000;
const chipClass = 'rounded-full border border-ink-600 px-3 py-1.5 text-start text-[13px] text-ink-200 transition-colors hover:border-ink-400 hover:bg-ink-800 max-md:py-2';
const iconButtonClass = 'grid size-8 shrink-0 place-items-center rounded-md text-ink-300 hover:bg-ink-800 hover:text-ink-100';

function Message({ message, isLast }: { message: ChatMessage; isLast: boolean }) {
  const t = useT();
  const undoable = useEditor((state) => message.resultProject === state.project);
  if (message.role === 'user') {
    return (
      <li className="assistant-enter max-w-[85%] self-end rounded-2xl rounded-ee-md bg-ink-700 px-3.5 py-2 whitespace-pre-wrap text-ink-100" dir="auto">
        {message.text}
      </li>
    );
  }
  return (
    <li className="assistant-enter flex max-w-full flex-col gap-2 text-ink-200" data-testid="assistant-reply">
      <p className="leading-relaxed whitespace-pre-wrap" dir="auto">
        {message.text}
      </p>
      {message.changes.length > 0 && (
        <ul className="flex flex-col gap-1.5 rounded-xl border border-ink-700 bg-ink-950/40 px-3 py-2.5 text-[13px]" dir="auto">
          {message.changes.map((change, index) => (
            <li key={index} className={`flex gap-2 ${message.undone ? 'line-through opacity-60' : ''}`}>
              <span className="mt-0.5 shrink-0 text-emerald-400">{icons.check}</span>
              {change}
            </li>
          ))}
          {(undoable || message.undone) && (
            <li>
              <button type="button" disabled={message.undone} onClick={() => useAssistant.getState().undo(message.id)} className="mt-1 flex items-center gap-1.5 text-xs text-ink-300 hover:text-ink-100 disabled:opacity-60" data-testid="assistant-undo">
                {icons.undo}
                {t(message.undone ? 'assistant.undone' : 'assistant.undo')}
              </button>
            </li>
          )}
        </ul>
      )}
      {isLast && message.choices.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {message.choices.map((choice) => (
            <button key={choice.label} type="button" onClick={choice.run} className={chipClass}>
              {choice.label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function Suggestions() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const suggestions = useMemo(() => suggestNext(project, activePageId), [project, activePageId]);
  return (
    <div className="flex flex-wrap gap-2" data-testid="assistant-suggestions">
      {suggestions.map((suggestion) => (
        <button key={suggestion.id} type="button" onClick={() => useAssistant.getState().pick(suggestion)} className={chipClass}>
          {t(`assistant.try.${suggestion.id}`)}
        </button>
      ))}
    </div>
  );
}

function Composer() {
  const t = useT();
  const [text, setText] = useState('');
  const thinking = useAssistant((state) => state.mood === 'thinking');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { send, stop } = useAssistant.getState();

  useEffect(() => inputRef.current?.focus(), []);

  const submit = () => {
    if (!text.trim() || thinking) return;
    setText('');
    void send(text);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // Enter also confirms a word in input methods, which must not send.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  return (
    <form
      className="flex items-end gap-2 border-t border-ink-800 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <textarea
        ref={inputRef}
        value={text}
        rows={1}
        maxLength={MAX_REQUEST_CHARS}
        dir="auto"
        placeholder={t('assistant.placeholder')}
        aria-label={t('assistant.placeholder')}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        data-testid="assistant-input"
        className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-ink-700 bg-ink-950/50 px-3 py-2.5 text-sm text-ink-100 placeholder:text-ink-400 max-md:text-base"
      />
      <button
        type={thinking ? 'button' : 'submit'}
        onClick={thinking ? stop : undefined}
        disabled={!thinking && !text.trim()}
        aria-label={t(thinking ? 'assistant.stop' : 'assistant.send')}
        data-testid="assistant-send"
        className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink-100 text-ink-950 transition-opacity disabled:opacity-40"
      >
        {thinking ? icons.stop : icons.chevronUp}
      </button>
    </form>
  );
}

function Panel() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const { messages, mood, showBrain } = useAssistant();
  const { setOpen, clear, setShowBrain } = useAssistant.getState();
  const settings = useAiSettings((state) => state.settings);
  const connected = isConfigured(settings);
  const projectName = useEditor((state) => state.project.name);
  const isEmpty = useEditor((state) => state.project.pages.every((page) => page.elements.length === 0));
  const endRef = useRef<HTMLDivElement>(null);
  const name = assistantName(locale);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, mood]);

  return (
    <section
      role="dialog"
      aria-label={t('assistant.title', { name })}
      data-testid="assistant-panel"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') setOpen(false);
      }}
      className="assistant-enter absolute start-4 bottom-4 z-20 flex h-[min(600px,calc(100%-6.5rem))] w-[min(380px,calc(100%-2rem))] flex-col overflow-hidden rounded-2xl border border-ink-600 bg-ink-900/90 text-sm shadow-2xl shadow-black/60 backdrop-blur-xl max-md:inset-x-2 max-md:start-2 max-md:bottom-2 max-md:h-[min(560px,calc(100%-1rem))] max-md:w-auto"
    >
      <header className="flex items-center gap-3 border-b border-ink-800 px-4 py-3">
        <Orb mood={mood} size={34} />
        <div className="me-auto min-w-0">
          <h2 className="font-semibold text-ink-100">{name}</h2>
          <button type="button" onClick={() => setShowBrain(!showBrain)} className="block max-w-full truncate text-start text-xs text-ink-300 hover:text-ink-100 hover:underline" data-testid="assistant-brain-toggle">
            {connected ? t('assistant.brainModel', { model: settings.model }) : t('assistant.brainBuiltIn')}
          </button>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={clear} aria-label={t('assistant.clear')} title={t('assistant.clear')} className={iconButtonClass}>
            {icons.plus}
          </button>
        )}
        <button type="button" onClick={() => setOpen(false)} aria-label={t('assistant.close')} className={iconButtonClass}>
          {icons.close}
        </button>
      </header>

      {showBrain ? (
        <BrainPanel />
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <p className="leading-relaxed text-ink-200" data-testid="assistant-welcome">
                {isEmpty ? t('assistant.emptyProject', { name }) : t('assistant.welcome', { name, project: projectName })}
              </p>
            )}
            <ol className="flex flex-col gap-4 empty:hidden" aria-live="polite">
              {messages.map((message, index) => (
                <Message key={message.id} message={message} isLast={index === messages.length - 1} />
              ))}
            </ol>
            {mood === 'thinking' ? <p className="animate-pulse text-ink-300">{t('assistant.thinking')}</p> : !messages.at(-1)?.choices.length && <Suggestions />}
            <div ref={endRef} />
          </div>
          <Composer />
        </>
      )}
    </section>
  );
}

export function Assistant() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const open = useAssistant((state) => state.open);
  const mood = useAssistant((state) => state.mood);
  const previewing = useUi((state) => state.previewing);
  const { setOpen, clear } = useAssistant.getState();

  // Leaving the editor ends the conversation, so it never edits another project.
  useEffect(
    () => () => {
      clear();
      setOpen(false);
    },
    [clear, setOpen],
  );

  if (previewing) return null;
  if (open) return <Panel />;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      data-testid="assistant-open"
      className="absolute start-4 bottom-4 z-20 flex items-center gap-2.5 rounded-full border border-ink-600 bg-ink-900/85 py-1.5 ps-1.5 pe-4 text-sm font-medium text-ink-100 shadow-xl shadow-black/40 backdrop-blur-xl transition-colors hover:border-ink-400 max-md:start-3 max-md:bottom-20 max-md:pe-1.5"
    >
      <Orb mood={mood} size={36} />
      <span className="max-md:sr-only">{t('assistant.open', { name: assistantName(locale) })}</span>
    </button>
  );
}
