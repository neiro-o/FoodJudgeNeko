import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, globals = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, URL, ...globals });
  return exports;
}

test('legacy UI preferences are ignored, then new choices survive a reload', () => {
  const { preferenceKeys } = load('../lib/preferences.ts');
  const old = {
    language: 'en', displayMode: 'energy-saving', themeMode: 'dark', accentColor: '#000000',
    problemDensity: 'loose', problemResultViewMode: 'table', blockMaliciousComment: 'false',
    problemResultLimit: '5', problemDisplayItemsV1: '{"comments":false}',
    problemTableColumns: '[{"id":"answer","order":0}]',
    token: 'session', problemUploadState: '{"multipleUrls":"draft"}',
  };
  const stored = new Map(Object.entries(old));
  const localStorage = { getItem: key => stored.get(key) ?? null };
  const read = () => load('../components/ColumnCustomizer.tsx', {
    localStorage, require: name => name === '@/lib/preferences' ? { preferenceKeys } : {},
  });
  for (const key of Object.values(preferenceKeys)) assert.equal(localStorage.getItem(key), null);
  const first = read();
  assert.deepEqual(first.loadSettings(), first.defaultSettings);
  stored.set(preferenceKeys.problemDensity, 'loose');
  stored.set(preferenceKeys.problemDisplayItems, '{"comments":false}');
  const next = read().loadSettings();
  assert.equal(next.loose, true);
  assert.equal(next.items.comments, false);
  assert.equal(next.table, false);
  assert.equal(next.block, true);
  for (const [key, value] of Object.entries(old)) assert.equal(stored.get(key), value);
});

test('signed video URLs and media domains are identified from the path and host', () => {
  const { isVideoUrl, requiresProxy } = load('../lib/media.ts');
  for (const path of ['a.mp4?x=1', 'a.MOV', 'a.m3u8#fragment', 'a.webm', 'a.mp4@preview']) {
    assert.ok(isVideoUrl('https://cdn.meituan.net/' + path));
  }
  assert.ok(!isVideoUrl('photo.jpg?src=a.mp4'));
  assert.ok(requiresProxy('https://cdn.sankuai.com/video.mp4'));
  assert.ok(!requiresProxy('https://notmeituan.com/video.mp4'));
  assert.ok(!requiresProxy('https://meituan.net.invalid/video.mp4'));
});
