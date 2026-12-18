'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect, useRef, MouseEvent } from 'react';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { withPageTimestamp } from '@/lib/page-url';
import { getLoginUrl } from '@/lib/auth-redirect';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useProblemsState } from '@/contexts/ProblemsStateContext';
import { ApiError, CODE_INSUFFICIENT_POINTS, SearchResult, SearchResponse, searchAPI, problemAPI, NotesSearchItem } from '@/lib/api';
import Navbar from '@/components/Navbar';
import PageTitle from '@/components/PageTitle';
import Icon from '@/components/Icon';
import Link from '@/components/PageLink';
import ColumnCustomizer, { columnNames, visibleColumns, loadSettings, Settings, ColumnId } from '@/components/ColumnCustomizer';

const AccountOverview = dynamic(() => import('@/components/AccountOverview'));
const PREVIEW_RESULTS: SearchResult[] = [
  { id: 'preview-1', mongo_id: 'preview-1', user_review: '商家拒绝履行活动承诺，消费者申请退款是否应该支持？', timestamp: 1758090191, answer: 1, hot1_answer: 1, comment_ratio: 76, ratio_1: 57, ratio_2: 43, _score: 1 },
  { id: 'preview-2', mongo_id: 'preview-2', user_review: '外卖食品中吃出异物，无法提供完整证据时，平台应如何处理？', timestamp: 1758085527, answer: 2, hot1_answer: 2, comment_ratio: 61, ratio_1: 53, ratio_2: 47, _score: 1 },
  { id: 'preview-3', mongo_id: 'preview-3', user_review: '骑手未按备注要求送达，导致餐品变质，责任应由谁承担？', timestamp: 1758022928, answer: 1, hot1_answer: 1, comment_ratio: 50, ratio_1: 71, ratio_2: 29, _score: 1 },
  { id: 'preview-4', mongo_id: 'preview-4', user_review: '用户使用优惠券下单后，商家单方面取消订单，是否应赔付？', timestamp: 1757992653, answer: 2, hot1_answer: 2, comment_ratio: 24, ratio_1: 48, ratio_2: 52, _score: 1 },
];

const preview = process.env.NEXT_PUBLIC_UI_PREVIEW === '1' && !process.env.NEXT_PUBLIC_API_URL;

function Title({ item }: { item: SearchResult }) {
  const highlight = item._highlight?.user_review?.[0];
  if (!highlight) return <>{item.user_review || '—'}</>;
  return <>{highlight.split(/<mark>(.*?)<\/mark>/g).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)}</>;
}

function answer(value?: number | null) {
  return value === 1 || value === 2 ? <b className={'choice choice-' + value}>{value}</b> : '—';
}

function ratio(row: SearchResult) {
  if (!Number.isFinite(row.ratio_1) || !Number.isFinite(row.ratio_2)) return '—';
  return <strong><span className="orange">{Math.round(row.ratio_1)}</span> / <span className="blue">{Math.round(row.ratio_2)}</span></strong>;
}

function comments(value?: number | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  const percent = Math.round(Math.min(100, Math.max(0, value)));
  return <strong style={{ color: `color-mix(in srgb, ${percent >= 50 ? 'var(--positive)' : 'var(--negative)'} ${Math.abs(percent - 50) * 2}%, var(--brand-ink))` }}>{percent}%</strong>;
}

const metrics = [
  ['elasticsearch', '题目总数', 'Questions'],
  ['redis', '上传队列', 'Queued'],
  ['mongodb', '原始数据', 'Records'],
] as const;

function ProblemCounts() {
  const zh = useLanguage().language === 'zh';
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof problemAPI.count>>['counts']>();
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void problemAPI.count().then(data => { if (active) setCounts(data.counts); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  const metric = metrics[index];
  const label = metric[zh ? 1 : 2];
  const next = metrics[(index + 1) % metrics.length][zh ? 1 : 2];
  const value = counts?.[metric[0]]?.toLocaleString() ?? '—';
  return (
    <button className="count-switcher" type="button" aria-live="polite"
      title={failed ? (zh ? '点击重试' : 'Retry') : (zh ? '点击查看' + next : 'Show ' + next)}
      onClick={() => {
        if (failed) { setFailed(false); setAttempt(n => n + 1); }
        else setIndex((index + 1) % metrics.length);
      }}>
      <span>{label}</span>
      <b>{failed ? (zh ? '重试' : 'Retry') : value}</b>
      <Icon name="switch" size={15} />
    </button>
  );
}

export default function ProblemsPage() {
  const { isAuthenticated, loading } = useAuth();
  const { t, language } = useLanguage();
  const zh = language === 'zh';
  const router = useRouter();
  const params = useSearchParams();
  const keyword = params.get('q')?.trim() || '';
  const recent = !keyword && params.get('view') === 'recent';
  const showing = recent || !!keyword;
  const snapshot = useProblemsState();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [panel, setPanel] = useState<'display' | 'overview' | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [data, setData] = useState<SearchResponse>();
  const [notes, setNotes] = useState<NotesSearchItem[]>([]);
  const [selected, setSelected] = useState('');
  const [retry, setRetry] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const limit = settings?.limit;
  const key = JSON.stringify([keyword, recent, limit]);

  useEffect(() => {
    if (!loading && !isAuthenticated) router.replace(getLoginUrl());
    if (isAuthenticated) setSettings(loadSettings());
  }, [loading, isAuthenticated, router]);

  useEffect(() => {
    if (!limit || !isAuthenticated) return;
    setError('');
    setData(undefined);
    setNotes([]);
    setSelected('');
    setPanel(null);
    const saved = snapshot.current;
    snapshot.current = null;
    if (!showing) return;
    if (saved && saved.key === key) {
      setData(saved.data);
      setNotes(saved.notes);
      setSelected(saved.selected);
      setInput(saved.draft);
      const frame = requestAnimationFrame(() => {
        const row = document.querySelector('.results [data-selected="true"]');
        const y = row ? window.scrollY + row.getBoundingClientRect().top - saved.offset : saved.top;
        window.scrollTo(0, y);
        if (table.current) table.current.scrollLeft = saved.left;
      });
      return () => cancelAnimationFrame(frame);
    }

    let active = true;
    async function query() {
      const response = preview ? { results: PREVIEW_RESULTS, total: PREVIEW_RESULTS.length }
        : recent ? await searchAPI.recent(limit) : await searchAPI.search(keyword, limit);
      if (!active) return;
      setData(response);
      setInput(previous => previous.trim() === keyword ? '' : previous);
      if (keyword && !preview) {
        searchAPI.notesSearch(keyword, 5).then(rows => { if (active) setNotes(rows || []); }).catch(() => {});
      }
    }
    query().catch(reason => {
      if (!active) return;
      setError(reason instanceof ApiError && reason.code === CODE_INSUFFICIENT_POINTS
        ? t('problems.search.errorInsufficientPoints') : reason.message || t('problems.search.errorFailed'));
    });
    return () => { active = false; };
  }, [isAuthenticated, key, keyword, recent, showing, limit, retry, snapshot]);

  function navigate(query: string, latest = false) {
    if (query === keyword && latest === recent) {
      if (error) setRetry(value => value + 1);
      else setInput('');
      return;
    }
    const next = new URLSearchParams(params.toString());
    next.delete('q');
    next.delete('view');
    if (query) next.set('q', query);
    if (latest) next.set('view', 'recent');
    setInput(query);
    window.history.pushState(null, '', withPageTimestamp('/problems?' + next));
    window.scrollTo(0, 0);
  }

  function savePosition(event: MouseEvent, id: string) {
    if (!data || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const row = event.currentTarget.closest('[data-selected]') || event.currentTarget;
    snapshot.current = {
      key, data, notes, selected: id, draft: input, top: window.scrollY,
      left: table.current?.scrollLeft || 0, offset: row.getBoundingClientRect().top,
    };
  }

  if (!settings || !isAuthenticated) return <div className="brand-page" aria-busy="true" />;
  const busy = showing && !data && !error;
  const columns = visibleColumns(settings);
  const label = (column: ColumnId) => columnNames[column][zh ? 0 : 1];
  const date = (row: SearchResult) => new Date(row.timestamp * 1000).toLocaleString(zh ? 'zh-CN' : 'en-GB', { hour12: false });
  const items = settings.items;

  function cell(column: ColumnId, row: SearchResult, index: number) {
    switch (column) {
      case 'index': return index + 1;
      case 'problemTitle':
      case 'detail': return (
        <Link href={'/problems/' + row.mongo_id} onClick={e => savePosition(e, row.mongo_id)}>
          {column === 'detail' ? label('detail') + ' →' : <Title item={row} />}
        </Link>
      );
      case 'time': return date(row);
      case 'answer': return answer(row.answer);
      case 'ratio': return ratio(row);
      case 'comment': return comments(row.comment_ratio);
      case 'hot1': return answer(row.hot1_answer);
    }
  }

  return (
    <div className="brand-page">
      <PageTitle titleKey="pageTitle.problems" />
      <Navbar title={t('problems.title')} />
      {!showing && (
        <div className="finder-reader" aria-hidden="true">
          <img src="/brand/search-reader.webp" width="1254" height="1254" alt="" decoding="async" draggable={false} />
        </div>
      )}
      <main className={showing ? 'results-page wrap' : 'finder'}>
        {!showing && <h1 lang={zh ? 'zh-CN' : 'en'}>{zh ? '小美' : 'Xiaomei '}<span>{zh ? '搜题' : 'Search'}</span></h1>}
        <form role="search" className="searchbar" onSubmit={e => {
          e.preventDefault();
          if (input.trim()) navigate(input.trim());
          else field.current?.focus();
        }}>
          <Icon name="search" size={23} />
          <input type="search" ref={field} value={input} autoComplete="off" aria-label={zh ? '搜索题目' : 'Search problems'}
            placeholder={zh ? '输入题目关键词或粘贴评价内容' : 'Enter keywords or paste a review'} onChange={e => setInput(e.target.value)} />
          {input && <button type="button" aria-label={zh ? '清空' : 'Clear'} onClick={() => { setInput(''); field.current?.focus(); }}><Icon name="close" /></button>}
          <button type="submit" className="primary" disabled={busy}>{zh ? '搜索' : 'Search'}<Icon name="enter" size={16} /></button>
        </form>
        {!showing ? <>
          <p className="hint">{zh ? '关键词后加空格和日期可精确搜索，如「外卖 6-23」' : 'Add a date after the keywords, e.g. “delivery 6-23”'}</p>
          <div className="shortcuts" lang={language}>
            <button onClick={() => navigate('', true)}><Icon name="clock" />{zh ? '最近题目' : 'Recent'}</button>
            <ProblemCounts />
            <button aria-expanded={panel === 'overview'} onClick={() => setPanel(panel === 'overview' ? null : 'overview')}>
              <Icon name="wallet" />{zh ? '积分与额度' : 'My quota'}<Icon name="down" size={14} />
            </button>
          </div>
          {panel === 'overview' && <div className="search-overview"><AccountOverview /></div>}
        </> : <>
          <header className="result-tools">
            <div>
              {recent ? <strong>{zh ? '最近题目' : 'Recent'}</strong> :
                <button className="reuse" title={zh ? '填回搜索框' : 'Reuse query'} onClick={() => { setInput(keyword); field.current?.focus(); }}>{keyword}</button>}
              {data && <span>{zh ? `共 ${data.total} 道题` : `${data.total} results`}
                {data.total > data.results.length && (zh ? `，显示前 ${data.results.length} 道` : `, first ${data.results.length}`)}</span>}
            </div>
            <div>
              <button aria-label={zh ? '设置结果显示方式' : 'Display settings'} onClick={() => setPanel('display')}><Icon name="settings" /></button>
              <button aria-label={zh ? '关闭结果，返回搜题' : 'Close results'} onClick={() => navigate('')}><Icon name="close" /></button>
            </div>
          </header>
          <div className={'surface results ' + (settings.loose ? 'loose' : '')} aria-busy={busy}>
            {busy && <p role="status" className="message">{t('loading')}</p>}
            {error && <p role="alert" className="message">{error} <button className="text-action" onClick={() => setRetry(v => v + 1)}>{zh ? '重试' : 'Retry'}</button></p>}
            {data?.results.length === 0 && <p className="message">{zh ? '没有找到相关题目，换个关键词试试。' : 'No matching questions.'}</p>}
            {data && data.results.length > 0 && (settings.table ?
              <div className="result-table" ref={table}><table>
                <thead><tr>{columns.map(id => <th key={id}>{label(id)}</th>)}</tr></thead>
                <tbody>{data.results.map((row, index) => (
                  <tr key={row.mongo_id} data-selected={selected === row.mongo_id}>
                    {columns.map(id => <td key={id} data-column={id}>{cell(id, row, index)}</td>)}
                  </tr>
                ))}</tbody>
              </table></div> :
              data.results.map((row, index) => (
                <Link key={row.mongo_id} className="question" href={'/problems/' + row.mongo_id}
                  data-selected={selected === row.mongo_id} onClick={e => savePosition(e, row.mongo_id)}>
                  <span className="ordinal">{index + 1}</span>
                  <h2><Title item={row} /></h2>
                  <span className="main-answer">{label('answer')} {answer(row.answer)}</span>
                  <div className="metrics">
                    <time>{date(row)}</time>
                    {items.ratio && <span>{label('ratio')} {ratio(row)}</span>}
                    {items.comments && <span>{label('comment')} {comments(row.comment_ratio)}</span>}
                    {items.ai && <span>{label('hot1')} {answer(row.hot1_answer)}</span>}
                  </div>
                </Link>
              )))}
          </div>
          {notes.length > 0 && <section className="surface notes">
            <h2>{t('problems.search.otherNotesTitle')}</h2>
            {notes.map((item, i) => <div key={i}><span>{item.text}</span>{answer(item.answer)}</div>)}
          </section>}
        </>}
        {panel === 'display' && <ColumnCustomizer settings={settings} onSave={setSettings} close={() => setPanel(null)} />}
      </main>
    </div>
  );
}
