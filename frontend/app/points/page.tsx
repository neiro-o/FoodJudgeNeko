'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { pointsAPI, LeaderboardResponse, Week } from '@/lib/api';
import AccountAvatar from '@/components/AccountAvatar';
import Navbar from '@/components/Navbar';
import PageTitle from '@/components/PageTitle';
import RankingList, { Rank, useRankingPage } from '@/components/RankingList';

const weekKey = (week: Week) => week.year + '-W' + week.weekId;

// ISO week 1 contains January 4. Use UTC date arithmetic for calendar labels.
function weekLabel({ year, weekId }: Week, zh: boolean) {
  const jan4 = Date.UTC(year, 0, 4);
  const monday = jan4 + ((weekId - 1) * 7 - (new Date(jan4).getUTCDay() + 6) % 7) * 86400000;
  const date = (offset: number) => new Date(monday + offset * 86400000).toISOString().slice(5, 10).replace('-', '/');
  const title = zh ? `${year} 年第 ${weekId} 周` : `Week ${weekId}, ${year}`;
  return `${title} · ${date(0)} – ${date(6)}`;
}

export default function PointsPage() {
  const { page, week, go, isAuthenticated } = useRankingPage();
  const { t, language } = useLanguage();
  const zh = language === 'zh';
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [weeksError, setWeeksError] = useState(false);
  const [data, setData] = useState<LeaderboardResponse>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt(n => n + 1);

  useEffect(() => {
    if (!isAuthenticated || weeks.length) return;
    let active = true;
    pointsAPI.weeks().then(result => {
      if (active) { setWeeks(result.weeks); setWeeksError(false); }
    }).catch(() => { if (active) setWeeksError(true); });
    return () => { active = false; };
  }, [isAuthenticated, weeks.length, attempt]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    setError(false);
    setData(undefined);
    const [year, weekId] = week.split('-W').map(Number);
    pointsAPI.getLeaderboard(page, 50, week ? { year, weekId } : undefined)
      .then(result => { if (active) setData(result); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [isAuthenticated, page, week, attempt]);

  const historical = data?.historical ?? Boolean(week);
  const labels = [t('points.rank'), t('points.user'), historical ? (zh ? '当周得分' : 'Score') : (zh ? '本周得分' : 'Weekly score')];
  if (!historical) labels.push(zh ? '当前积分' : 'Points');
  return (
    <div className="brand-page">
      <PageTitle titleKey="pageTitle.points" />
      <Navbar title={t('points.title')} />
      <main className="wrap narrow">
        <header className="page-heading">
          <div><h1>{zh ? '排行榜' : 'Rankings'}</h1>
            {data && <p>{t('points.totalUsers', { count: data.total })}</p>}
          </div>
          <select className="field week" aria-label={zh ? '选择周次' : 'Choose a week'} value={week}
            onChange={event => go(1, event.target.value)}>
            <option value="">{zh ? '本周' : 'This week'} {weeks[0] && weekLabel(weeks[0], zh)}</option>
            {weeks.slice(1).map(value => <option value={weekKey(value)} key={weekKey(value)}>{weekLabel(value, zh)}</option>)}
            {week && !weeks.slice(1).some(w => weekKey(w) === week) && <option value={week}>{week}</option>}
          </select>
        </header>
        {weeksError && <button className="text-action mb-4" onClick={retry}>{zh ? '重新获取历史周次' : 'Retry loading weeks'}</button>}
        <RankingList labels={labels} data={data} error={error} retry={retry} onChange={go} render={(item, i) => (
          <div className={'rank-row' + (historical ? ' archived' : '')} key={item.id}>
            <Rank value={((data?.page || 1) - 1) * (data?.limit || 50) + i + 1} />
            <div className="person"><AccountAvatar accountId={item.id} username={item.username} sizeClassName="list-avatar" /><span>{item.username}</span></div>
            <strong title={item.score == null ? t('points.noScore') : undefined}>{item.score?.toLocaleString() ?? '—'}</strong>
            {!historical && <span>{item.points?.toLocaleString() ?? '—'}</span>}
          </div>
        )} />
      </main>
    </div>
  );
}
