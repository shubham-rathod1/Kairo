import { Alert } from 'react-native';

/** Native confirmation dialog for consequential actions (falls back to window.confirm on web). */
export function confirm(title: string, message: string, action: string, onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
