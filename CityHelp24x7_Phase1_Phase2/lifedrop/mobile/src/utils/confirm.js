import { Alert, Platform } from 'react-native';

/**
 * Yes / no question that resolves true or false.
 * Alert.alert with buttons does nothing on web, so the browser build uses window.confirm.
 */
export const confirmAsync = (title, message, okText = 'OK', destructive = false) => {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: okText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
};

export default confirmAsync;
