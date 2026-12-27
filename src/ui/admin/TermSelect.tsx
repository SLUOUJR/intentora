import { useT } from '../../i18n';
import { SelectInput } from '../controls';
import type { Term } from './term';

export function TermSelect({ value, onChange }: { value: Term; onChange: (term: Term) => void }) {
  const t = useT();
  return (
    <SelectInput
      label={t('admin.term')}
      value={value}
      options={[
        { value: 'month', label: t('admin.term.month') },
        { value: 'year', label: t('admin.term.year') },
        { value: 'none', label: t('admin.term.none') },
      ]}
      onChange={onChange}
    />
  );
}
