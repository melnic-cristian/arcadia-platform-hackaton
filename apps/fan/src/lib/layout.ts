import { useWindowDimensions } from 'react-native';
import { breakpoints } from '@ui/tokens';

/** phone < 768 ≤ tablet < 1024 ≤ desktop (ARCHITECTURE §4). Desktop web gets the left nav. */
export function useLayout() {
  const { width } = useWindowDimensions();
  return { width, isDesktop: width >= breakpoints.desktop, isPhone: width < breakpoints.tablet };
}
