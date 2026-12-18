'use client';

import Image from 'next/image';

import { useLanguage } from '@/contexts/LanguageContext';
import InterfaceSettings from '@/components/InterfaceSettings';
import { useAuth } from '@/contexts/AuthContext';
import PageTitle from '@/components/PageTitle';
import { useEffect } from 'react';
import Link from '@/components/PageLink';

const mascots = ['classic', 'reader', 'computer', 'yellow-dress', 'black-dress', 'summer'];

export default function Home() {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/asset-worker.js', { updateViaCache: 'none' }).catch(() => {});
    }
  }, []);
  const destination = isAuthenticated ? '/problems' : '/login';
  return (
    <>
      <PageTitle titleKey="pageTitle.home" />
        <main className="home-scene">
          <div className="home-atmosphere" aria-hidden="true"><i /><i /><i /></div>
          <div className="home-mascots" aria-hidden="true">
            {mascots.map((name, index) => <div key={name} className={`home-mascot home-mascot-${index + 1}`}><Image width={420} height={420} sizes="(max-width: 640px) 100px, 210px" src={`/landing/${name}.png`} alt="" draggable={false} /></div>)}
          </div>
          <header className="home-header"><span><strong className="home-wordmark">掉心心</strong> <i>·</i> 你的胆子真是肥嘟嘟的！</span><InterfaceSettings /></header>
          <section className="home-intro">
            <Link href={destination} className="home-avatar" aria-label={isAuthenticated ? '进入题目页' : '进入登录页'}><img src="/indexpage/le1ou.jpg" width={144} height={144} alt="掉心心头像" /></Link>
            <div className="home-copy">
              <p className="home-eyebrow">哦哟，掉心心了！</p>
              <h1>{t('home.title')}<span aria-hidden="true">。</span></h1>
              <p className="home-subtitle">{t('home.subtitle')}</p>
              <Link href={destination} className="home-enter"> 进去瞧瞧 <span aria-hidden="true">↗</span></Link>
            </div>
          </section>
          <footer className="home-footer"><span className="home-status-dot" />缅怀美团主播乐一欧~</footer>
        </main>
    </>
  );
}
