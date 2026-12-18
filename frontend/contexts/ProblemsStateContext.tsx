'use client';

import { createContext, useContext, useRef, type ReactNode, type MutableRefObject } from 'react';
import type { SearchResponse, NotesSearchItem } from '@/lib/api';

interface ResultSnapshot {
  key: string;
  data: SearchResponse;
  notes: NotesSearchItem[];
  selected: string;
  draft: string;
  offset: number;
  top: number;
  left: number;
}

const ResultsContext = createContext<MutableRefObject<ResultSnapshot | null> | null>(null);

export function ProblemsStateProvider({ children }: { children: ReactNode }) {
  // The problems layout survives a detail visit, but never writes search results to disk.
  const snapshot = useRef<ResultSnapshot | null>(null);
  return <ResultsContext.Provider value={snapshot}>{children}</ResultsContext.Provider>;
}

export function useProblemsState() {
  const state = useContext(ResultsContext);
  if (!state) throw new Error('Missing problems layout');
  return state;
}
