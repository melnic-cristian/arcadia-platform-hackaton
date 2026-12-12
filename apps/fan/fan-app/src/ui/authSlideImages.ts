import type { ImageSourcePropType } from 'react-native';
import type { AuthSlideKey } from '@shared/auth-slides';

// Metro needs literal require paths to bundle the photos for iOS and Android.
export const authSlideImages: Record<AuthSlideKey, ImageSourcePropType> = {
  tickets: require('../../../shared/assets/auth/slide-tickets.jpg'),
  night: require('../../../shared/assets/auth/slide-night.jpg'),
  moments: require('../../../shared/assets/auth/slide-moments.jpg'),
  loyalty: require('../../../shared/assets/auth/slide-loyalty.jpg'),
  artists: require('../../../shared/assets/auth/slide-artists.jpg'),
};
