'use client';
import Link from './PageLink';
import Icon from './Icon';
import UploadButton from './UploadButton';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from '@/lib/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import InterfaceSettings from '@/components/InterfaceSettings';
import BrandLogo from '@/components/BrandLogo';
import AccountAvatar from '@/components/AccountAvatar';

const pages = [
  ['/problems', '搜题', 'Search', 'search'],
  ['/user_stats', '查询用户', 'Users', 'people'],
  ['/points', '排行榜', 'Rankings', 'trophy'],
  ['/stats', '统计', 'Stats', 'stats'],
  ['/user', '用户中心', 'Account', 'account'],
] as const;

interface NavbarProps {
  title: string;
  showBackButton?: boolean;
  backHref?: string;
  onBack?: () => void;
}

export default function Navbar({ title, showBackButton = false, backHref = '/problems', onBack }: NavbarProps) {
  const { logout, user } = useAuth();
  const { t, language } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<'user' | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setOpenMenu(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('mousedown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  const navigate = (path: string) => {
    setOpenMenu(null);
    router.push(path);
  };

  return (
    <>
      <nav className="brand-navbar" ref={navRef}>
        <div className="brand-navbar-inner">
          <div className="brand-navbar-left">
            {showBackButton && (
              <button className="brand-icon-button brand-back" onClick={onBack || (() => router.push(backHref))} aria-label={language === 'zh' ? '返回' : 'Back'}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              </button>
            )}
            <BrandLogo compact markImageSrc="/brand/navbar-logo.png" />
            {pathname === '/locator' && <span>{title}</span>}
          </div>
          <div className="site-links">
            {pages.map(([href, zh, en, icon]) => (
              <Link key={href} href={href} aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>
                <Icon name={icon} size={21} />
                {language === 'zh' ? zh : en}
              </Link>
            ))}
          </div>

          <div className="brand-navbar-actions">
            <InterfaceSettings onOpen={() => setOpenMenu(null)} />
            <div className="brand-user-wrap">
              <button className="brand-avatar-button" onClick={() => setOpenMenu(openMenu === 'user' ? null : 'user')} aria-expanded={openMenu === 'user'} aria-label={language === 'zh' ? '用户菜单' : 'Account menu'}>
                {user?.id ? (
                  <AccountAvatar
                    accountId={user.id}
                    username={user.username}
                    sizeClassName="brand-avatar-image"
                  />
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 8a7 7 0 0 0-14 0" /></svg>
                )}
              </button>
              {openMenu === 'user' && (
                <div className="brand-popover brand-user-menu">
                  <div className="brand-user-summary">
                    <strong>{user?.username || 'Guest'}</strong>
                    <span>{user?.email}</span>
                  </div>
                  <button onClick={() => navigate('/user')}>{t('problems.userCenter')}</button>
                  <button className="danger" onClick={() => { setOpenMenu(null); logout(); }}>{t('logout')}</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      {user && <UploadButton key={pathname} />}
    </>
  );
}
