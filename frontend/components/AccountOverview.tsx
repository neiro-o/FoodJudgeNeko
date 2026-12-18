'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { accountAPI, searchAPI, AccountPointsResponse, SearchQuotaStatus, SearchQuotaWindow } from '@/lib/api';
import Link from './PageLink';

function remainingTime(reset: number | null, now: number, zh: boolean) {
  if (!reset) return zh ? '尚未开始计时' : 'Not started';
  const minutes = Math.max(0, Math.ceil((reset - now) / 60));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const duration = zh
    ? [(days && days + '天'), (hours % 24 && hours % 24 + '小时'), minutes % 60 + '分钟'].filter(Boolean).join('')
    : [(days && days + 'd'), (hours % 24 && hours % 24 + 'h'), minutes % 60 + 'm'].filter(Boolean).join(' ');
  return zh ? duration + '后重置' : 'Resets in ' + duration;
}

export default function AccountOverview() {
  const { user } = useAuth();
  const zh = useLanguage().language === 'zh';
  const [points, setPoints] = useState<AccountPointsResponse>();
  const [quota, setQuota] = useState<SearchQuotaStatus>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const accountId = user?.id;

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    let timer: number;
    setError(false);
    const fail = () => { if (active) setError(true); };
    accountAPI.getAccountPoints(accountId).then(data => { if (active) setPoints(data); }).catch(fail);
    async function loadQuota() {
      const status = await searchAPI.quota();
      if (!active) return;
      setQuota(status);
      const resets = [status.five_hour, status.weekly].map(w => w?.reset_at_unix || 0).filter(Boolean);
      if (resets.length) {
        const delay = Math.max(30000, Math.min(...resets) * 1000 - Date.now() + 1000);
        timer = window.setTimeout(() => loadQuota().catch(fail), delay);
      }
    }
    void loadQuota().catch(fail);
    const clock = window.setInterval(() => setNow(Date.now() / 1000), 30000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, [accountId, attempt]);

  function meter(label: string, period?: SearchQuotaWindow) {
    if (!period) return null;
    return (
      <div>
        <span>{label}</span>
        <strong>{period.remaining} <small>/ {period.limit}</small></strong>
        <progress max={period.limit || 1} value={period.remaining} aria-label={label} />
        <small>{remainingTime(period.reset_at_unix, now, zh)}</small>
      </div>
    );
  }

  return (
    <section className="overview surface" aria-label={zh ? '积分与额度' : 'Points and quota'}>
      <Link href="/points"><span>{zh ? '积分余额' : 'Points'}</span><strong>{points?.totalPoints ?? '—'}</strong></Link>
      <Link href="/points"><span>{zh ? '本周得分' : 'Weekly score'}</span><strong>{points?.weeklyPoints ?? '—'}</strong></Link>
      {quota?.unlimited ? <div><span>{zh ? '搜索额度' : 'Search quota'}</span><strong>{zh ? '不限次数' : 'Unlimited'}</strong></div> : <>
        {meter(zh ? '1 小时剩余' : 'Hourly searches left', quota?.five_hour)}
        {meter(zh ? '本周剩余' : 'Weekly searches left', quota?.weekly)}
      </>}
      {error && <button type="button" onClick={() => setAttempt(v => v + 1)}>{zh ? '数据不完整，点此重试' : 'Could not load all data. Retry'}</button>}
    </section>
  );
}
