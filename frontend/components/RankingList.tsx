'use client';

import { ReactNode, useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from '@/lib/navigation';
import { getLoginUrl } from '@/lib/auth-redirect';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import Pagination from './Pagination';

export function useRankingPage() {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const page = Math.max(1, parseInt(params.get('page') || '', 10) || 1);
  useEffect(() => {
    if (!loading && !isAuthenticated) router.replace(getLoginUrl());
  }, [isAuthenticated, loading, router]);

  const go = (number: number, week?: string) => {
    const next = new URLSearchParams(params.toString());
    if (number === 1) next.delete('page');
    else next.set('page', String(number));
    if (week !== undefined) {
      if (week) next.set('week', week);
      else next.delete('week');
    }
    router.push(path + '?' + next);
    window.scrollTo(0, 0);
  };
  return { page, week: params.get('week') || '', go, isAuthenticated };
}

interface RankingData<T> {
  rankings: T[];
  total: number;
  page: number;
  totalPages: number;
}

interface Props<T> {
  data?: RankingData<T>;
  error: boolean;
  retry: () => void;
  onChange: (page: number) => void;
  labels: string[];
  render: (item: T, i: number) => ReactNode;
}

export default function RankingList<T>({ data, error, retry, labels, render, onChange }: Props<T>) {
  const { language, t } = useLanguage();
  const zh = language === 'zh';
  return (
    <section className="surface ranking">
      <div className={'rank-row rank-head' + (labels.length === 3 ? ' archived' : '')}>
        {labels.map(label => <span key={label}>{label}</span>)}
      </div>
      {error ? <div role="alert" className="message">{zh ? '加载失败' : 'Could not load rankings'} <button className="text-action" onClick={retry}>{zh ? '重试' : 'Retry'}</button></div>
        : !data ? <div className="message" role="status">{t('loading')}</div>
        : data.rankings.length ? data.rankings.map(render) : <p className="message">{t('rankings.empty')}</p>}
      {data && <Pagination page={data.page} total={data.totalPages} onChange={onChange} />}
    </section>
  );
}

export function Rank({ value }: { value: number }) {
  return <span className="rank-number" data-rank={value}>{value}</span>;
}
