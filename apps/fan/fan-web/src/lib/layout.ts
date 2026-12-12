import { useWindowDimensions } from 'react-native';
import { breakpoints } from '@ui/tokens';

/** phone < 768 ≤ tablet < 1024 ≤ desktop (ARCHITECTURE §4). Desktop shows the sidebar and two columns. */
export function useLayout() {
  const { width } = useWindowDimensions();
  return { width, isDesktop: width >= breakpoints.desktop, isPhone: width < breakpoints.tablet };
}
