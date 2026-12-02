import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { NotificationProvider } from '../context/NotificationContext';
import { navigationRef, consumePendingNavigation } from './navigationRef';
import SplashScreen from '../screens/common/SplashScreen';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import SosAlertPopup from '../components/SosAlertPopup';

export const AppNavigator = () => {
  const { token, loading } = useAuth();
  const [introDone, setIntroDone] = useState(false);
  const [maxWaitOver, setMaxWaitOver] = useState(false);

  // Safety net: never keep the user on the intro for more than 5 s, whatever happens.
  useEffect(() => {
    const t = setTimeout(() => setMaxWaitOver(true), 5000);
    return () => clearTimeout(t);
  }, []);

  // 1. Animated opening: plays once, waits for the saved login to be read, then fades into the app.
  if (!introDone) {
    return <SplashScreen ready={!loading || maxWaitOver} onFinish={() => setIntroDone(true)} />;
  }

  return (
    <NotificationProvider>
      <NavigationContainer
        ref={navigationRef}
        onReady={() => {
          consumePendingNavigation();
        }}
      >
        {!token ? (
          <AuthNavigator />
        ) : (
          <MainNavigator />
        )}
        {!!token && <SosAlertPopup />}
      </NavigationContainer>
    </NotificationProvider>
  );
};

export default AppNavigator;
