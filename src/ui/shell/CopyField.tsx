import { useState } from 'react';
import { useT } from '../../i18n';
import { copyText } from '../clipboard';
import { Button } from '../controls';
import { icons } from '../icons';

export function CopyField({ label, value, testId }: { label: string; value: string; testId?: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <input readOnly aria-label={label} value={value} dir="ltr" onFocus={(event) => event.target.select()} className="field h-9 min-w-0 flex-1 px-3 font-mono text-xs" data-testid={testId} />
      <Button variant="outline" onClick={() => void copyText(value).then(setCopied)}>
        {copied ? icons.check : icons.copy}
        {t(copied ? 'account.copied' : 'account.copy')}
      </Button>
    </div>
  );
}
