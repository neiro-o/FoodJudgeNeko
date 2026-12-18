'use client';

import { useAuth } from '@/contexts/AuthContext';
import { ProblemsStateProvider } from '@/contexts/ProblemsStateContext';

export default function ProblemsLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return <ProblemsStateProvider key={user?.id}>{children}</ProblemsStateProvider>;
}
