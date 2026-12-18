'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getLoginUrl } from '@/lib/auth-redirect';
import { useLanguage } from '@/contexts/LanguageContext';
import { useRouter } from '@/lib/navigation';
import { authAPI, invitationAPI, Invitation } from '@/lib/api';
import AccountOverview from '@/components/AccountOverview';
import AccountAvatar from '@/components/AccountAvatar';
import Navbar from '@/components/Navbar';
import PageTitle from '@/components/PageTitle';

type Tab = 'password' | 'points';

export default function UserPage() {
  const { isAuthenticated, loading, user } = useAuth();
  const { t, language } = useLanguage();
  const zh = language === 'zh';
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab | null>(null);
  
  // Change password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Invitations state
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteError, setInviteError] = useState('');
  const [loadingInvitations, setLoadingInvitations] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace(getLoginUrl());
    }
  }, [isAuthenticated, loading, router]);

  useEffect(() => {
    if (isAuthenticated && activeTab === 'points') {
      loadInvitations();
    }
  }, [isAuthenticated, activeTab]);

  const loadInvitations = async () => {
    setLoadingInvitations(true);
    setInviteError('');
    try {
      const data = await invitationAPI.list();
      setInvitations(data.invitations || []);
    } catch (error: any) {
      setInviteError(error.message || 'Failed to load invitations');
    } finally {
      setLoadingInvitations(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword !== confirmPassword) {
      setPasswordError(t('user.passwordMismatch'));
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError(t('user.passwordTooShort'));
      return;
    }

    setPasswordLoading(true);
    try {
      await authAPI.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      });
      setPasswordSuccess(t('user.passwordSuccess'));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      setPasswordError(error.response?.data?.error || t('user.passwordError'));
    } finally {
      setPasswordLoading(false);
    }
  };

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
      <PageTitle titleKey="pageTitle.user" />
      <div className="brand-page min-h-screen">
        <Navbar title={t('user.title')} />

        <main className="wrap narrow account-page">
          <header className="page-heading">
            <div className="person">
              {user && <AccountAvatar accountId={user.id} username={user.username} sizeClassName="w-14 h-14" />}
              <div><h1>{user?.username}</h1><p>{user?.email}</p></div>
            </div>
          </header>
          <AccountOverview />
          <section className="surface account-actions">
            <div className="account-links">
              <button aria-expanded={activeTab === 'points'} onClick={() => setActiveTab(activeTab === 'points' ? null : 'points')}>
                {t('user.myInvitations')} <span>⌄</span>
              </button>
              <button aria-expanded={activeTab === 'password'} onClick={() => setActiveTab(activeTab === 'password' ? null : 'password')}>
                {t('user.changePassword')} <span>⌄</span>
              </button>
            </div>
            {activeTab === 'password' && (
              <div className="password-panel">
                {passwordError && (
                  <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg">
                    <p className="text-sm text-red-600 dark:text-red-400">{passwordError}</p>
                  </div>
                )}

                {passwordSuccess && (
                  <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-lg">
                    <p className="text-sm text-green-600 dark:text-green-400">{passwordSuccess}</p>
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label htmlFor="oldPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('user.oldPassword')}
                    </label>
                    <input
                      id="oldPassword"
                      type="password"
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      required
                      className="field w-full"
                    />
                  </div>

                  <div>
                    <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('user.newPassword')}
                    </label>
                    <input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      className="field w-full"
                    />
                  </div>

                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('user.confirmNewPassword')}
                    </label>
                    <input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                      className="field w-full"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="primary w-full"
                  >
                    {passwordLoading ? t('user.submittingPassword') : t('user.submitPassword')}
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'points' && (
              <div>
                {loadingInvitations ? <p role="status" className="message">{t('user.loadingInvitations')}</p>
                  : inviteError ? <div className="message error">{inviteError} <button onClick={loadInvitations}>{zh ? '重试' : 'Retry'}</button></div>
                  : invitations.length === 0 ? <p className="message">{t('user.noInvitations')}</p>
                  : invitations.map(item => (
                    <div key={item.invite_code} className="invite-row">
                      <div><code>{item.invite_code}</code><p className="muted">{new Date(item.created_at).toLocaleString()}</p></div>
                      <span className={item.used ? 'muted' : 'success'}>{t(item.used ? 'user.used' : 'user.available')}</span>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </>
  );
}
