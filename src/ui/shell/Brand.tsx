import { navigate } from '../../router';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="/"
      onClick={(event) => {
        event.preventDefault();
        navigate({ name: 'projects' });
      }}
      className="flex shrink-0 items-center gap-2 rounded-md"
      aria-label="Intentora"
    >
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
      {!compact && <span className="text-sm font-semibold tracking-tight">Intentora</span>}
    </a>
  );
}
