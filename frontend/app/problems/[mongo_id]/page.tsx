'use client';

import { preferenceKeys } from '@/lib/preferences';
import { useState, useEffect, useCallback } from 'react';
import { useProblemsState } from '@/contexts/ProblemsStateContext';
import { useAuth } from '@/contexts/AuthContext';
import { buildProblemAppLink } from '@/lib/problem-link';
import { getLoginUrl } from '@/lib/auth-redirect';
import { useLanguage } from '@/contexts/LanguageContext';
import { useRouter, useParams } from '@/lib/navigation';
import { problemAPI, searchAPI, ProblemComment } from '@/lib/api';
import Navbar from '@/components/Navbar';
import PageTitle from '@/components/PageTitle';
import ProblemType1 from '@/components/ProblemType1';
import ProblemType2 from '@/components/ProblemType2';
import ProblemType3 from '@/components/ProblemType3';
import ProblemType4 from '@/components/ProblemType4';
import ProblemType5 from '@/components/ProblemType5';
import CommentList from '@/components/CommentList';
import { type UploaderAccount } from '@/components/RatioBar';

// Simple JSON to YAML converter
function jsonToYaml(obj: any, indent: number = 0): string {
  const spaces = '  '.repeat(indent);
  
  if (obj === null) return 'null';
  if (obj === undefined) return '';
  if (typeof obj === 'boolean') return obj ? 'true' : 'false';
  if (typeof obj === 'number') return String(obj);
  if (typeof obj === 'string') {
    // Check if string needs quoting
    if (obj.includes('\n') || obj.includes(':') || obj.includes('#') || 
        obj.includes("'") || obj.includes('"') || obj.trim() !== obj ||
        obj === '' || /^[\d.]+$/.test(obj) || ['true', 'false', 'null', 'yes', 'no'].includes(obj.toLowerCase())) {
      return JSON.stringify(obj);
    }
    return obj;
  }
  
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    return obj.map(item => {
      if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
        // For objects in array, format with - on first line, rest indented
        const entries = Object.entries(item);
        if (entries.length === 0) return `${spaces}- {}`;
        return entries.map(([key, value], idx) => {
          const prefix = idx === 0 ? `${spaces}- ` : `${spaces}  `;
          if (typeof value === 'object' && value !== null) {
            if (Array.isArray(value) && value.length > 0) {
              return `${prefix}${key}:\n${jsonToYaml(value, indent + 2)}`;
            } else if (!Array.isArray(value)) {
              return `${prefix}${key}:\n${jsonToYaml(value, indent + 2)}`;
            }
            return `${prefix}${key}: []`;
          }
          return `${prefix}${key}: ${jsonToYaml(value, indent + 1)}`;
        }).join('\n');
      }
      return `${spaces}- ${jsonToYaml(item, indent + 1)}`;
    }).join('\n');
  }
  
  if (typeof obj === 'object') {
    const entries = Object.entries(obj);
    if (entries.length === 0) return '{}';
    return entries.map(([key, value]) => {
      const yamlValue = jsonToYaml(value, indent + 1);
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        return `${spaces}${key}:\n${yamlValue}`;
      } else if (Array.isArray(value) && value.length > 0) {
        return `${spaces}${key}:\n${yamlValue}`;
      }
      return `${spaces}${key}: ${yamlValue}`;
    }).join('\n');
  }
  
  return String(obj);
}

// Problem data interface
interface Reply {
  role: string;
  timestamp: number;
  content: string;
}

interface Appeal {
  role: string;
  timestamp: number;
  content: string;
  pics?: string[];
}

interface ProblemData {
  mongo_id: string;
  problem_type: number;
  uploader?: string;
  user_review: string;
  review_pics?: string[];
  timestamp: number;
  replies?: Reply[];
  appeals?: Appeal[];
  // Add other fields as needed
  [key: string]: any;
}

function mergeUploaders(
  uploader: string,
  uploaderName: string,
  previousUploaders: string[],
  previousUploaderNames: string[]
): UploaderAccount[] {
  const uploaders: UploaderAccount[] = [];
  const indexById = new Map<string, number>();
  const ids = [uploader, ...previousUploaders];
  const names = [uploaderName, ...previousUploaderNames];

  ids.forEach((id, index) => {
    if (!id) return;

    const existingIndex = indexById.get(id);
    if (existingIndex !== undefined) {
      if (!uploaders[existingIndex].name && names[index]) {
        uploaders[existingIndex].name = names[index];
      }
      return;
    }

    indexById.set(id, uploaders.length);
    uploaders.push({ id, name: names[index] || '' });
  });

  return uploaders;
}

export default function ProblemDetailPage() {
  const { isAuthenticated, loading } = useAuth();
  const { t, language } = useLanguage();
  const router = useRouter();
  const params = useParams();
  const snapshot = useProblemsState();
  const mongoId = params.mongo_id as string;

  const [problem, setProblem] = useState<ProblemData | null>(null);
  const [uploaders, setUploaders] = useState<UploaderAccount[]>([]);
  const [comments, setComments] = useState<ProblemComment[]>([]);
  const [loadingProblem, setLoadingProblem] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<{ type: string; success: boolean } | null>(null);
  const [openingOriginal, setOpeningOriginal] = useState(false);
  const [refreshingComments, setRefreshingComments] = useState(false);

  // Copy to clipboard helper
  const copyToClipboard = useCallback(async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus({ type, success: true });
      setTimeout(() => setCopyStatus(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
      setCopyStatus({ type, success: false });
      setTimeout(() => setCopyStatus(null), 2000);
    }
  }, []);

  // Copy handlers
  const handleCopyLink = useCallback(() => {
    if (!problem) return;
    const link = `https://zqt.meituan.com/xiaomei/vote/jury/api/r/rediectByScene?jumpScene=mockTaskShare&userId=${problem.userId}&channel=mockTaskShare&encryptMockTaskNo=${problem.taskId}`;
    copyToClipboard(link, 'link');
  }, [problem, copyToClipboard]);

  const handleCopyJson = useCallback(() => {
    if (!problem) return;
    const jsonStr = JSON.stringify(problem, null, 2);
    copyToClipboard(jsonStr, 'json');
  }, [problem, copyToClipboard]);

  const handleCopyYaml = useCallback(() => {
    if (!problem) return;
    const yamlStr = jsonToYaml(problem);
    copyToClipboard(yamlStr, 'yaml');
  }, [problem, copyToClipboard]);

  const handleOpenOriginal = useCallback(async () => {
    if (!mongoId || openingOriginal) return;
    setOpeningOriginal(true);
    try {
      const link = await problemAPI.link(mongoId);
      window.location.assign(buildProblemAppLink(link));
    } catch (err: any) {
      window.alert(err?.message || t('problemOps.openOriginalFailed'));
    } finally {
      setOpeningOriginal(false);
    }
  }, [mongoId, openingOriginal, t]);

  const handleRefreshComments = useCallback(async () => {
    if (!mongoId || refreshingComments) return;

    setRefreshingComments(true);
    try {
      await problemAPI.refreshComments(mongoId);
      window.alert(t('problemOps.refreshCommentsSuccess'));
    } catch (err: any) {
      window.alert(err?.message || t('problemOps.refreshCommentsFailed'));
    } finally {
      setRefreshingComments(false);
    }
  }, [mongoId, refreshingComments, t]);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace(getLoginUrl());
    }
  }, [isAuthenticated, loading, router]);

  // An unavailable comment or uploader service must not hide the answer.
  const [commentsState, setCommentsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!isAuthenticated || loading || !mongoId) return;
    let active = true;
    let filter = 1;
    try { if (localStorage.getItem(preferenceKeys.blockMaliciousComment) === 'false') filter = 0; }
    catch { /* Default to filtering if local preferences are unavailable. */ }
    setLoadingProblem(true);
    setError(null);
    setUploaders([]);
    setComments([]);
    setCommentsState('loading');
    searchAPI.getByMongoId(mongoId, filter).then(data => {
      if (active) setProblem(data);
    }).catch(err => { if (active) setError(err.message || 'Failed to fetch problem'); })
      .finally(() => { if (active) setLoadingProblem(false); });
    searchAPI.getProblemUploaders(mongoId).then(data => {
      if (active) setUploaders(mergeUploaders(data.uploader, data.uploader_name,
        data.previous_uploaders, data.previous_uploaders_name));
    }).catch(() => { /* Uploaders are optional on older questions. */ });
    searchAPI.getProblemComments(mongoId, filter).then(res => {
      if (!active) return;
      setComments(res.data ?? []);
      setCommentsState('ready');
    }).catch(() => { if (active) setCommentsState('error'); });
    return () => { active = false; };
  }, [isAuthenticated, loading, mongoId, retry]);

  if (loading) {
    return (
      <div className="brand-page min-h-screen flex items-center justify-center">
        <div className="text-gray-600 dark:text-gray-300">{t('loading')}</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      <PageTitle titleKey="pageTitle.problems" />
      <div className="brand-page detail-page min-h-screen">
        <Navbar title={t('problems.title')} showBackButton onBack={() => {
          if (snapshot.current?.selected === mongoId) router.back();
          else router.push('/problems');
        }} />

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Loading state */}
          {loadingProblem && (
            <div className="flex items-center justify-center py-12">
              <div className="text-gray-600 dark:text-gray-300">{t('loading')}</div>
            </div>
          )}

          {/* Error state */}
          {error && !loadingProblem && (
            <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg p-4">
              <p className="text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Content */}
          {problem && !loadingProblem && (
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Left Column (2/3 width on PC) */}
              <div className="w-full min-w-0 lg:w-2/3 flex flex-col gap-6">
                <button className="jump-comments" onClick={() => document.getElementById('comments')?.scrollIntoView()}>{language === 'zh' ? '跳到评论' : 'Comments'} · {comments.length} ↓</button>
                {/* Layout 1: Problem Timeline */}
                <div className="surface">
                  {problem.problem_type === 1 && (
                    <ProblemType1
                      userReview={problem.user_review}
                      reviewPics={problem.review_pics ?? []}
                      timestamp={problem.timestamp}
                      replies={problem.replies}
                      appeals={problem.appeals}
                      orders={problem.orders}
                      orderDetail={problem.order_detail}
                      others={problem.others}
                      ratio1={problem.ratio_1}
                      ratio2={problem.ratio_2}
                      answer={problem.answer}
                      uploaders={uploaders}
                    />
                  )}
                  {problem.problem_type === 2 && (
                    <ProblemType2
                      userReview={problem.user_review}
                      reviewPics={problem.review_pics ?? []}
                      timestamp={problem.timestamp}
                      replies={problem.replies}
                      appeals={problem.appeals}
                      others={problem.others}
                      ratio1={problem.ratio_1}
                      ratio2={problem.ratio_2}
                      answer={problem.answer}
                      uploaders={uploaders}
                    />
                  )}
                  {problem.problem_type === 3 && (
                    <ProblemType3
                      appeals={problem.appeals}
                      orders={problem.orders}
                      orderDetail={problem.order_detail}
                      others={problem.others}
                      ratio1={problem.ratio_1}
                      ratio2={problem.ratio_2}
                      answer={problem.answer}
                      uploaders={uploaders}
                    />
                  )}
                  {problem.problem_type === 4 && (
                    <ProblemType4
                      appeals={problem.appeals}
                      orderInfo={problem.order_info}
                      others={problem.others}
                      ratio1={problem.ratio_1}
                      ratio2={problem.ratio_2}
                      answer={problem.answer}
                      uploaders={uploaders}
                    />
                  )}
                  {problem.problem_type === 5 && (
                    <ProblemType5
                      userReview={problem.user_review}
                      reviewPics={problem.review_pics ?? []}
                      timestamp={problem.timestamp}
                      ratio1={problem.ratio_1}
                      ratio2={problem.ratio_2}
                      answer={problem.answer}
                      uploaders={uploaders}
                    />
                  )}
                </div>
              </div>

              {/* Right Column (1/3 width on PC) */}
              <div id="comments" className="w-full min-w-0 lg:w-1/3 flex flex-col gap-6">
                {/* Layout 2: Comments */}
                <div className="surface">
                  {commentsState === 'loading' ? <p role="status">{t('loading')}</p>
                    : commentsState === 'error' ? <button onClick={() => setRetry(n => n + 1)}>
                      {language === 'zh' ? '评论加载失败，点击重试' : 'Could not load comments. Retry'}</button>
                    : <CommentList comments={comments} mongoId={mongoId} />}
                </div>

                {/* Problem Operations */}
                <div className="surface">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
                    {t('problemOps.title')}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleCopyLink}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                        copyStatus?.type === 'link'
                          ? copyStatus.success
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-300 dark:border-green-700'
                            : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700'
                          : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700'
                      }`}
                    >
                      {copyStatus?.type === 'link'
                        ? copyStatus.success
                          ? t('problemOps.copySuccess')
                          : t('problemOps.copyFailed')
                        : t('problemOps.copyLink')}
                    </button>
                    <button
                      onClick={handleCopyJson}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                        copyStatus?.type === 'json'
                          ? copyStatus.success
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-300 dark:border-green-700'
                            : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700'
                          : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700'
                      }`}
                    >
                      {copyStatus?.type === 'json'
                        ? copyStatus.success
                          ? t('problemOps.copySuccess')
                          : t('problemOps.copyFailed')
                        : t('problemOps.copyJson')}
                    </button>
                    <button
                      onClick={handleCopyYaml}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                        copyStatus?.type === 'yaml'
                          ? copyStatus.success
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-300 dark:border-green-700'
                            : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700'
                          : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700'
                      }`}
                    >
                      {copyStatus?.type === 'yaml'
                        ? copyStatus.success
                          ? t('problemOps.copySuccess')
                          : t('problemOps.copyFailed')
                        : t('problemOps.copyYaml')}
                    </button>
                    <button
                      onClick={handleOpenOriginal}
                      disabled={openingOriginal}
                      className="px-4 py-2 rounded-lg text-sm font-medium transition bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 border border-amber-200 dark:border-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {openingOriginal ? t('problemOps.openingOriginal') : t('problemOps.openOriginal')}
                    </button>
                    <button
                      onClick={handleRefreshComments}
                      disabled={refreshingComments}
                      className="px-4 py-2 rounded-lg text-sm font-medium transition bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 border border-amber-200 dark:border-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {refreshingComments
                        ? t('problemOps.refreshingComments')
                        : t('problemOps.refreshComments')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
