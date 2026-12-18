'use client';
import { useLanguage } from '@/contexts/LanguageContext';

interface Props {
  page: number;
  total: number;
  onChange: (page: number) => void;
}

export default function Pagination({ page, total, onChange }: Props) {
  const { t } = useLanguage();
  if (total <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, total - 4));
  const pages = Array.from({ length: Math.min(total, 5) }, (_, i) => i + start);
  return (
    <nav className="pagination">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>{t('rankings.prev')}</button>
      <div>{pages.map(value => (
        <button key={value} aria-current={page === value ? 'page' : undefined} onClick={() => onChange(value)}>{value}</button>
      ))}</div>
      <form key={page} onSubmit={e => {
        e.preventDefault();
        const value = Number(new FormData(e.currentTarget).get('page'));
        if (Number.isInteger(value) && value >= 1 && value <= total) onChange(value);
      }}>
        <input name="page" type="number" defaultValue={page} aria-label={t('rankings.jumpTo')} min={1} max={total} inputMode="numeric" />
        <span>/ {total}</span>
        <button>{t('rankings.go')}</button>
      </form>
      <button disabled={page >= total} onClick={() => onChange(page + 1)}>{t('rankings.next')}</button>
    </nav>
  );
}
