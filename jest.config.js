module.exports = {
  preset: 'react-native',
  testPathIgnorePatterns: [
    '/node_modules/',
    '/.claude/',
    '/android/',
    '/ios/',
  ],
  // Every source file counts, including those no test imports. Left out: files
  // with only types or re-exports, and data.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/types/**',
    '!src/app/i18n/types.ts',
    '!src/app/i18n/locales/**',
    '!src/app/theme/literalTokens.ts',
    '!src/**/index.ts',
    'src/app/i18n/index.ts',
    'src/core/api/schemas/index.ts',
  ],
  // Slightly below the current numbers, so that a drop fails. Raise them as
  // coverage grows.
  coverageThreshold: {
    global: { statements: 86, branches: 76, functions: 78, lines: 87 },
  },
  // No HTML report: `eslint .` would lint its scripts.
  coverageReporters: ['text', 'lcovonly'],
};
