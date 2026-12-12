const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// Shared source (packages/contracts, client, ui and apps/fan/shared) is imported by path and installs nothing:
// anything it imports (zod, react) resolves from this app's node_modules, so there is one copy of each.
const packages = path.resolve(__dirname, '../../../packages');
const shared = path.resolve(__dirname, '../shared');

module.exports = mergeConfig(getDefaultConfig(__dirname), {
  watchFolders: [packages, shared],
  resolver: {
    nodeModulesPaths: [path.resolve(__dirname, 'node_modules')],
  },
});
