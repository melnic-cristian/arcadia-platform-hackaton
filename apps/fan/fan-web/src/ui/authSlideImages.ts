import type { ImageSourcePropType } from 'react-native';
import type { AuthSlideKey } from '@shared/auth-slides';
import slideArtists from '@shared/assets/auth/slide-artists.jpg';
import slideLoyalty from '@shared/assets/auth/slide-loyalty.jpg';
import slideMoments from '@shared/assets/auth/slide-moments.jpg';
import slideNight from '@shared/assets/auth/slide-night.jpg';
import slideTickets from '@shared/assets/auth/slide-tickets.jpg';

export const authSlideImages: Record<AuthSlideKey, ImageSourcePropType> = {
  tickets: { uri: slideTickets },
  night: { uri: slideNight },
  moments: { uri: slideMoments },
  loyalty: { uri: slideLoyalty },
  artists: { uri: slideArtists },
};
