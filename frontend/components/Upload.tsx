'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDisplayMode } from '@/contexts/DisplayModeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { problemAPI } from '@/lib/api';
import { analyzeUnifiedUploads } from '@/lib/uploadParsing';

function animatePanel(panel: HTMLElement | null, opening: boolean) {
  if (!panel?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const collapsed = { opacity: 0, transform: 'translateY(16px) scale(.86)' };
  const expanded = { opacity: 1, transform: 'none' };
  return panel.animate(opening ? [collapsed, expanded] : [{}, collapsed], {
    duration: opening ? 230 : 160,
    easing: opening ? 'cubic-bezier(.2,.8,.2,1)' : 'ease-in',
    fill: 'both',
  });
}

export default function Upload({ onClose }: { onClose: () => void }) {
  const { t, language } = useLanguage();
  const zh = language === 'zh';
  const [multipleUrls, setMultipleUrls] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('problemUploadState') || '{}');
      return String(saved.multipleUrls || saved.singleUrl || '');
    } catch { return ''; }
  });
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const closing = useRef(false);
  const { isEnergySaving } = useDisplayMode();

  useLayoutEffect(() => {
    if (isEnergySaving) return;
    const animation = animatePanel(panel.current, true);
    return () => animation?.cancel();
  }, [isEnergySaving]);

  const dismiss = () => {
    if (uploadLoading || closing.current) return;
    closing.current = true;
    const animation = !isEnergySaving && animatePanel(panel.current, false);
    if (animation) animation.finished.then(onClose, onClose);
    else onClose();
  };

  const unifiedUploadAnalysis = analyzeUnifiedUploads(multipleUrls);
  useEffect(() => {
    try { localStorage.setItem('problemUploadState', JSON.stringify({ multipleUrls })); } catch { /* Optional draft. */ }
  }, [multipleUrls]);

  const handleUnifiedUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (closing.current || uploadLoading) return;
    setUploadError('');
    setUploadSuccess('');
    const analysis = analyzeUnifiedUploads(multipleUrls);
    if (analysis.total === 0) {
      setUploadError(zh ? '没有识别到有效的普通题目链接或 Daily 链接' : 'No valid regular or Daily links found.');
      return;
    }

    setUploadLoading(true);
    let success = 0;
    let failed = 0;
    try {
      if (analysis.regular.length === 1) {
        await problemAPI.upload(analysis.regular[0]);
        success += 1;
      } else if (analysis.regular.length > 1) {
        const result = await problemAPI.uploadMultiple({ problems: analysis.regular });
        success += result.success || 0;
        failed += result.failed || 0;
      }

      const dailyResults = await Promise.allSettled(
        analysis.daily.map((item) => problemAPI.uploadDaily(item))
      );
      success += dailyResults.filter((result) => result.status === 'fulfilled').length;
      failed += dailyResults.filter((result) => result.status === 'rejected').length;

      if (success > 0) setUploadSuccess(zh
        ? `上传成功 ${success} 道${failed ? `，失败 ${failed} 道` : ''}`
        : `${success} uploaded${failed ? `, ${failed} failed` : ''}`);
      if (failed > 0 && success === 0) setUploadError(zh
        ? `${failed} 道题上传失败，请检查链接或稍后重试`
        : `${failed} uploads failed. Check the links or try again later.`);
      if (failed === 0) setMultipleUrls('');
    } catch (error: any) {
      setUploadError(error.message || t('problems.upload.error'));
    } finally {
      setUploadLoading(false);
    }
  };

  return (
    <div className="upload-overlay" onClick={e => { if (e.target === e.currentTarget) dismiss(); }}
      onKeyDown={e => {
        if (e.key === 'Escape') dismiss();
        if (e.key !== 'Tab') return;
        const controls = e.currentTarget.querySelectorAll<HTMLElement>('button:enabled, textarea:enabled');
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && e.target === first) { e.preventDefault(); last.focus(); }
        if (!e.shiftKey && e.target === last) { e.preventDefault(); first.focus(); }
      }}>
      <section ref={panel} className="sheet upload-popover" role="dialog" aria-modal="true" aria-label={t('problems.upload.title')}>
        <header><h2>{t('problems.upload.title')}</h2>
          <button disabled={uploadLoading} onClick={dismiss} aria-label={zh ? '关闭' : 'Close'}>×</button>
        </header>
        {uploadError && <div className="search-alert error">{uploadError}</div>}
        {uploadSuccess && <div className="search-alert success">{uploadSuccess}</div>}
        <form onSubmit={handleUnifiedUpload} className="upload-form">
          <label htmlFor="unifiedUrls">{zh ? '粘贴题目链接' : 'Paste problem links'}</label>
          <textarea id="unifiedUrls" value={multipleUrls} onChange={(event) => setMultipleUrls(event.target.value)} disabled={uploadLoading} placeholder={zh ? '支持普通题目和 Daily 链接，可连续粘贴多条' : 'Paste one or more regular or Daily links'} rows={5} autoFocus />
          <div className="upload-detection-row">
            <span>{zh ? '普通题目' : 'Regular'} <b>{unifiedUploadAnalysis.regular.length}</b></span>
            <span>Daily <b>{unifiedUploadAnalysis.daily.length}</b></span>
            {unifiedUploadAnalysis.invalid > 0 && <span className="invalid">{zh ? '未识别' : 'Unrecognized'} {unifiedUploadAnalysis.invalid}</span>}
          </div>
          <button className="brand-primary-button" type="submit" disabled={uploadLoading || unifiedUploadAnalysis.total === 0}>
            {uploadLoading ? t('problems.upload.submitting') : unifiedUploadAnalysis.total > 0 ? (zh ? `上传 ${unifiedUploadAnalysis.total} 道题` : `Upload ${unifiedUploadAnalysis.total}`) : t('problems.upload.title')}
          </button>
        </form>
      </section>
    </div>
  );
}
