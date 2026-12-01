import { defineConfig } from 'i18next-cli'

/**
 * Translation keys: `npm run i18n:extract` rebuilds src/locales/*.json from the keys the code uses (unused entries
 * are dropped, new keys are added); `npm run i18n:check` fails when the files are out of step with the code (CI).
 * Keys stored as values are written tKey('…') (src/lib/i18n.ts); enum values the API sends are listed in
 * src/lib/apiValues.ts.
 */
export default defineConfig({
  locales: ['el', 'en'],
  extract: {
    input: ['src/**/*.{ts,tsx}'],
    ignore: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/routeTree.gen.ts'],
    output: 'src/locales/{{language}}.json',
    primaryLanguage: 'el',
    defaultNS: false,
    keySeparator: false,
    nsSeparator: false,
    interpolationPrefix: '{',
    interpolationSuffix: '}',
    functions: ['t', '*.t', 'tKey'],
    removeUnusedKeys: true,
    sort: true,
    indentation: 2,
  },
})
