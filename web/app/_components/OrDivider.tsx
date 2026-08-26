import { useTranslations } from 'next-intl';

export interface OrDividerProps {
  label?: string;
}

export function OrDivider({ label }: OrDividerProps) {
  const t = useTranslations('auth');
  const displayLabel = label ?? t('orContinueWithEmail');
  
  return (
    <div className="my-2 flex items-center gap-3">
      <div className="h-px flex-1 bg-neutral-200" />
      <span className="text-caption text-neutral-400">{displayLabel}</span>
      <div className="h-px flex-1 bg-neutral-200" />
    </div>
  );
}
