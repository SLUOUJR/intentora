import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';
import type { InkNote } from '../../model/schema';
import { MAX_NOTE_CHARS } from '../../sketch/pen';
import { useEditor } from '../../store/projectStore';

const WIDTH = 240;
const EDGE = 8;

interface NoteEditorProps {
  note: InkNote;
  // Screen pixels, relative to the canvas.
  left: number;
  top: number;
  maxLeft: number;
  onDone: () => void;
}

export function NoteEditor({ note, left, top, maxLeft, onDone }: NoteEditorProps) {
  const t = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(note.text);
  const closing = useRef(false);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  const finish = () => {
    // Removing a focused field also blurs it, which must not save twice.
    if (closing.current) return;
    closing.current = true;
    const written = text.trim();
    const { putInk, eraseInk } = useEditor.getState();
    if (written && written !== note.text) putInk({ ...note, text: written });
    else if (!written && note.text) eraseInk([note.id]);
    onDone();
  };

  return (
    <textarea
      ref={ref}
      value={text}
      rows={2}
      dir="auto"
      maxLength={MAX_NOTE_CHARS}
      placeholder={t('pen.notePlaceholder')}
      aria-label={t('tools.note')}
      data-testid="note-editor"
      onChange={(event) => setText(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        event.stopPropagation();
        const confirms = event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing;
        if (event.key !== 'Escape' && !confirms) return;
        event.preventDefault();
        finish();
      }}
      className="field field-sizing-content absolute z-[15] max-h-40 resize-none !bg-ink-950 px-3 py-2 text-base shadow-xl"
      style={{ width: WIDTH, left: Math.max(EDGE, Math.min(left - WIDTH / 2, maxLeft - WIDTH - EDGE)), top: Math.max(EDGE, top - 24) }}
    />
  );
}
