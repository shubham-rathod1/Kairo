import { useColorScheme } from 'react-native';

import { Colors, type Palette } from '@/constants/theme';

/** Dark unless the system explicitly asks for light. */
export function usePalette(): Palette {
  return useColorScheme() === 'light' ? Colors.light : Colors.dark;
}
