// Metro bundles images imported from code (packages/ui/photos.ts) and gives back an asset id.
declare module '*.jpg' {
  const asset: number;
  export default asset;
}
declare module '*.png' {
  const asset: number;
  export default asset;
}
