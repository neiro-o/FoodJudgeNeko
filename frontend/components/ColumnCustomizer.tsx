'use client';

import { preferenceKeys } from '@/lib/preferences';
import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

export const columnNames = {
  index: ['序号', '#'], problemTitle: ['题目', 'Question'], time: ['上传时间', 'Uploaded'],
  answer: ['答案', 'Answer'], ratio: ['投票比例', 'Vote ratio'], hot1: ['AI 判断', 'AI'],
  comment: ['评论区比例', 'Comment ratio'], detail: ['详情', 'Details'],
};
export type ColumnId = keyof typeof columnNames;
const optional = { ratio: 'ratio', hot1: 'ai', comment: 'comments' } as const;
const defaultOrder = Object.keys(columnNames) as ColumnId[];

export const defaultSettings = {
  table: false,
  loose: false,
  limit: 15,
  block: true,
  items: { ratio: true, comments: true, ai: true },
  order: defaultOrder,
};

export type Settings = typeof defaultSettings;

export function visibleColumns({ items, order }: Settings) {
  return order.filter(id => !(id in optional) || items[optional[id as keyof typeof optional]]);
}

export function loadSettings(): Settings {
  const settings = { ...defaultSettings, items: { ...defaultSettings.items } };
  try {
    settings.table = localStorage.getItem(preferenceKeys.problemResultViewMode) === 'table';
    settings.loose = localStorage.getItem(preferenceKeys.problemDensity) === 'loose';
    settings.block = localStorage.getItem(preferenceKeys.blockMaliciousComment) !== 'false';
    const limit = Number(localStorage.getItem(preferenceKeys.problemResultLimit));
    if (Number.isInteger(limit) && limit >= 5 && limit <= 20) settings.limit = limit;
    const saved = JSON.parse(localStorage.getItem(preferenceKeys.problemDisplayItems) || '{}');
    for (const key of Object.values(optional)) settings.items[key] = saved?.[key] !== false;
    const columns = JSON.parse(localStorage.getItem(preferenceKeys.problemTableColumns) || '[]');
    if (Array.isArray(columns)) {
      const order = columns.filter(c => defaultOrder.includes(c?.id)).sort((a, b) => a.order - b.order).map(c => c.id);
      settings.order = Array.from(new Set([...order, ...defaultOrder]));
    }
  } catch { /* Invalid or unavailable storage falls back to defaults. */ }
  return settings;
}

function persist(settings: Settings) {
  const visible = visibleColumns(settings);
  try {
    localStorage.setItem(preferenceKeys.problemDisplayItems, JSON.stringify(settings.items));
    localStorage.setItem(preferenceKeys.problemResultViewMode, settings.table ? 'table' : 'list');
    localStorage.setItem(preferenceKeys.problemDensity, settings.loose ? 'loose' : 'compact');
    localStorage.setItem(preferenceKeys.problemResultLimit, String(settings.limit));
    localStorage.setItem(preferenceKeys.blockMaliciousComment, String(settings.block));
    localStorage.setItem(preferenceKeys.problemTableColumns, JSON.stringify(settings.order.map((id, order) => ({ id, order, visible: visible.includes(id) }))));
  } catch { /* Apply for this visit even if storage is unavailable. */ }
}

interface Props {
  settings: Settings;
  onSave: (settings: Settings) => void;
  close: () => void;
}

export default function ColumnCustomizer({ settings, onSave, close }: Props) {
  const zh = useLanguage().language === 'zh';
  const [draft, setDraft] = useState(settings);
  const [drag, setDrag] = useState<ColumnId>();
  const columns = visibleColumns(draft);
  function move(source: ColumnId, target: ColumnId) {
    const order = [...draft.order];
    const index = order.indexOf(target);
    order.splice(order.indexOf(source), 1);
    order.splice(index, 0, source);
    setDraft({ ...draft, order });
  }
  return (
    <div className="sheet-overlay" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="display-title" className="sheet">
        <header>
          <h2 id="display-title">{zh ? '结果显示设置' : 'Display settings'}</h2>
          <button autoFocus aria-label={zh ? '关闭' : 'Close'} onClick={close}>×</button>
        </header>
        <div className="setting-line">{zh ? '显示形式' : 'View'}
          <div className="segments">
            <button aria-pressed={!draft.table} onClick={() => setDraft({ ...draft, table: false })}>{zh ? '列表' : 'List'}</button>
            <button aria-pressed={draft.table} onClick={() => setDraft({ ...draft, table: true })}>{zh ? '表格' : 'Table'}</button>
          </div>
        </div>
        <div className="setting-line">{zh ? '排版密度' : 'Density'}
          <div className="segments">
            <button aria-pressed={!draft.loose} onClick={() => setDraft({ ...draft, loose: false })}>{zh ? '紧凑' : 'Compact'}</button>
            <button aria-pressed={draft.loose} onClick={() => setDraft({ ...draft, loose: true })}>{zh ? '宽松' : 'Spacious'}</button>
          </div>
        </div>
        {Object.entries(optional).map(([column, key]) => (
          <label className="setting-line" key={key}>{columnNames[column as ColumnId][zh ? 0 : 1]}
            <input type="checkbox" checked={draft.items[key]} onChange={e => setDraft({ ...draft, items: { ...draft.items, [key]: e.target.checked } })} />
          </label>
        ))}
        {draft.table && <details>
          <summary>{zh ? '调整列顺序' : 'Reorder columns'}</summary>
          {columns.map((id, i) => {
            const label = columnNames[id][zh ? 0 : 1];
            return (
              <div key={id} className="setting-line" draggable onDragStart={() => setDrag(id)}
                onDragOver={e => e.preventDefault()} onDragEnd={() => setDrag(undefined)} onDrop={() => { if (drag) move(drag, id); }}>
                <span>⠿ {label}</span>
                <div className="segments">
                  <button disabled={!i} aria-label={label + ' ↑'} onClick={() => move(id, columns[i - 1])}>↑</button>
                  <button disabled={i === columns.length - 1} aria-label={label + ' ↓'} onClick={() => move(id, columns[i + 1])}>↓</button>
                </div>
              </div>
            );
          })}
        </details>}
        <label className="setting-line">{zh ? '显示条数' : 'Results'} · {draft.limit}
          <input type="range" min={5} max={20} value={draft.limit} onChange={e => setDraft({ ...draft, limit: Number(e.target.value) })} />
        </label>
        <label className="setting-line">{zh ? '屏蔽恶意用户' : 'Hide malicious accounts'}
          <input type="checkbox" checked={draft.block} onChange={e => setDraft({ ...draft, block: e.target.checked })} />
        </label>
        <footer>
          <button onClick={close}>{zh ? '取消' : 'Cancel'}</button>
          <button className="primary" onClick={() => { persist(draft); onSave(draft); close(); }}>{zh ? '保存' : 'Save'}</button>
        </footer>
      </section>
    </div>
  );
}
