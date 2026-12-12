import { Platform } from 'react-native';
import { launchCamera, launchImageLibrary, ImagePickerResponse, PhotoQuality } from 'react-native-image-picker';

const OPTS = { mediaType: 'photo' as const, includeBase64: true, maxWidth: 1280, maxHeight: 1280, quality: 0.8 as PhotoQuality };

function base64Of(r: ImagePickerResponse): string | null {
  if (r.didCancel || r.errorCode) return null;
  const a = r.assets?.[0];
  return a?.base64 ? `data:${a.type ?? 'image/jpeg'};base64,${a.base64}` : null;
}

/** Front camera on a phone; the photo library when there is no camera (simulators). Returns a data URL or null. */
export async function pickSelfie(): Promise<string | null> {
  const r = await launchCamera({ ...OPTS, cameraType: 'front', saveToPhotos: false });
  if (r.errorCode === 'camera_unavailable' || (Platform.OS === 'ios' && r.errorCode === 'others')) return base64Of(await launchImageLibrary(OPTS));
  return base64Of(r);
}
