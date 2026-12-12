module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        alias: {
          '@contracts': '../../packages/contracts/src',
          '@client': '../../packages/client/src',
          '@ui': '../../packages/ui/src',
        },
        extensions: ['.ios.ts', '.android.ts', '.native.ts', '.ts', '.tsx', '.js', '.json'],
      },
    ],
  ],
};
