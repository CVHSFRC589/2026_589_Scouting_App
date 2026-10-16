// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['.expo/**', 'dist/**'] },
  {
    ignores: ['dist/*', '.expo/**'],
    rules: {
      // React Native's Animated.Value objects are intentionally stored in refs
      // and interpolated in styles during render. The compiler-oriented rule
      // currently reports that supported React Native pattern as an error.
      'react-hooks/refs': 'off',

      // This legacy app loads persisted/native state from effects. Keep the
      // dependency and purity checks enabled, but do not reject those valid
      // synchronization effects wholesale.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
