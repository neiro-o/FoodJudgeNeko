// This release starts with fresh UI preferences. Keep session and draft keys independent.
const prefix = 'mtv2.ui.v2.';

export const preferenceKeys = {
  language: prefix + 'language',
  themeMode: prefix + 'themeMode',
  accentColor: prefix + 'accentColor',
  displayMode: prefix + 'displayMode',
  problemResultViewMode: prefix + 'problemResultViewMode',
  problemDensity: prefix + 'problemDensity',
  blockMaliciousComment: prefix + 'blockMaliciousComment',
  problemResultLimit: prefix + 'problemResultLimit',
  problemDisplayItems: prefix + 'problemDisplayItems',
  problemTableColumns: prefix + 'problemTableColumns',
} as const;
