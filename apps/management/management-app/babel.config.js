const path = require('path');

const repo = path.resolve(__dirname, '../../..');

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    '@babel/plugin-transform-export-namespace-from',
    [
      'module-resolver',
      {
        extensions: ['.ios.ts', '.android.ts', '.ts', '.tsx', '.js', '.json'],
        alias: {
          '^@contracts/(.+)': path.join(repo, 'packages/contracts/src/\\1'),
          '^@ui/(.+)': path.join(repo, 'packages/ui/src/\\1'),
          '^@client$': path.join(repo, 'packages/client/src/index.ts'),
          '^@shared/(.+)': path.resolve(__dirname, '../shared/\\1'),
        },
      },
    ],
  ],
};
