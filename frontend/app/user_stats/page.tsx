'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import PageTitle from '@/components/PageTitle';
import Icon from '@/components/Icon';
import Link from '@/components/PageLink';
import RankingList, { Rank, useRankingPage } from '@/components/RankingList';
import { useLanguage } from '@/contexts/LanguageContext';
import { userDetailAPI, RankingsResponse, UserSearchResultItem } from '@/lib/api';

function Person({ userId, userName }: UserSearchResultItem) {
  const src = userDetailAPI.getAvatarUrl(userId);
  const [failed, setFailed] = useState(false);
  return (
    <span className="person">
      <span className="list-avatar">
        {Array.from(userName)[0] || '?'}
        {src && !failed && <img src={src} loading="lazy" alt="" onError={() => setFailed(true)} />}
      </span>
      <span>{userName}</span>
    </span>
  );
}

export default function UserLookup() {
  const { page, go, isAuthenticated } = useRankingPage();
  const { language, t } = useLanguage();
  const zh = language === 'zh';
  const [data, setData] = useState<RankingsResponse>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<UserSearchResultItem[] | null>();
  const query = input.trim();
  const title = zh ? '查询用户' : 'Find users';

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    setData(undefined);
    setError(false);
    userDetailAPI.getRankings(page).then(result => { if (active) setData(result); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [isAuthenticated, page, attempt]);

  useEffect(() => {
    if (!isAuthenticated || !query) return;
    let active = true;
    setMatches(undefined);
    const timer = setTimeout(() => {
      userDetailAPI.searchUsers(query).then(result => { if (active) setMatches(result.users || []); })
        .catch(() => { if (active) setMatches(null); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query, isAuthenticated]);

  return (
    <div className="brand-page">
      <PageTitle titleKey="pageTitle.rankings" />
      <Navbar title={title} />
      <main className="wrap narrow">
        <header className="page-heading"><h1>{title}</h1></header>
        <div className="nickname surface" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
          onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
          <Icon name="search" size={21} />
          <input type="search" aria-label={title} placeholder={t('rankings.searchPlaceholder')} value={input}
            onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
            onChange={event => { setInput(event.target.value); setOpen(true); }} />
          {open && query && <div className="surface matches">
            {matches?.length ? matches.map(item =>
              <Link key={item.userId} href={'/user_stats/' + item.userId}><Person {...item} /></Link>
            ) : <p role="status">{matches === undefined ? t('rankings.searchLoading') : matches === null
              ? (zh ? '查询失败，请重试' : 'Search failed') : t('rankings.searchNoResults')}</p>}
          </div>}
        </div>
        <div className="subheading"><h2>{zh ? '获赞排行' : 'Most liked'}</h2>
          {data && <span>{t('rankings.totalUsers', { count: data.total })}</span>}
        </div>
        <RankingList data={data} error={error} retry={() => setAttempt(n => n + 1)} onChange={go}
          labels={['rank', 'user', 'likes', 'comments'].map(id => t('rankings.' + id))}
          render={item => (
            <Link className="rank-row" key={item.userId} href={'/user_stats/' + item.userId}>
              <Rank value={item.rank} />
              <Person {...item} />
              <strong>{item.likes.toLocaleString()}</strong>
              <span>{item.commentCount.toLocaleString()}</span>
            </Link>
          )} />
      </main>
    </div>
  );
}
