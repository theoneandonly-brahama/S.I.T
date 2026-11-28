import { useTranslation } from 'react-i18next';
import { HeartIcon } from './ui/Icons.tsx';

export default function FavoriteButton({
  active,
  onClick,
  disabled,
  className = '',
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? t('catalog.unfavorite') : t('catalog.favorite')}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink-200 text-ink-500 hover:text-brand-600 disabled:opacity-50 dark:border-white/10 dark:text-ink-300 ${active ? 'text-brand-600 dark:text-brand-300' : ''} ${className}`}
    >
      <HeartIcon className="h-4 w-4" filled={active} />
    </button>
  );
}
