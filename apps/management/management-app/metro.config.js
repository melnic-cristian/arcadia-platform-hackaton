const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const repo = path.resolve(__dirname, '../../..');

/**
 * Shared source (packages/contracts, packages/client, apps/management/shared) is imported by path.
 * Every module resolves from this app's own node_modules: there is no shared install.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [path.join(repo, 'packages'), path.resolve(__dirname, '../shared')],
  resolver: {
    nodeModulesPaths: [path.resolve(__dirname, 'node_modules')],
    disableHierarchicalLookup: true,
    // Watchman watches the whole repo and can serve a stale file list after folders move (it did here): crawl directly.
    useWatchman: false,
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
