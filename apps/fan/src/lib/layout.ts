import { Platform, useWindowDimensions } from 'react-native';
import { breakpoints } from '@ui/tokens';

/**
 * phone < 768 ≤ tablet < 1024 ≤ desktop (ARCHITECTURE §4). The desktop layout (sidebar, two columns) is for the web
 * build only: the native apps keep the phone layout on every size.
 */
export function useLayout() {
  const { width } = useWindowDimensions();
  return { width, isDesktop: Platform.OS === 'web' && width >= breakpoints.desktop, isPhone: width < breakpoints.tablet };
}
