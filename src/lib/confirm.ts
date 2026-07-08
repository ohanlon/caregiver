import { Alert, Platform } from 'react-native';

// Alert.alert is a no-op on web, so confirmations need both paths.
export function confirmAction(opts: {
  title: string;
  body: string;
  actionLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${opts.title}\n\n${opts.body}`)) {
      opts.onConfirm();
    }
    return;
  }
  Alert.alert(opts.title, opts.body, [
    { text: opts.cancelLabel, style: 'cancel' },
    { text: opts.actionLabel, style: 'destructive', onPress: opts.onConfirm },
  ]);
}
