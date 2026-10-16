import { Stack } from "expo-router";
import { CompetitionProvider } from '@/contexts/CompetitionContext';
import React, { useEffect, useState } from "react";
import { AuthProvider } from "../contexts/AuthContext";
import * as SplashScreen from 'expo-splash-screen';
import { Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { loadPushNotifications } from '@/lib/notifications';

if (Platform.OS !== 'web') {
  void loadPushNotifications().then((Notifications) => {
    if (!Notifications) return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }).catch((error) => {
    console.warn('Unable to configure notification handling:', error);
  });
}

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {
    // The native splash may already be hidden during fast refresh.
  });
}

const RootLayout = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let splashTimer: ReturnType<typeof setTimeout> | undefined;

    const prepare = async () => {
      if (Platform.OS !== 'web') {
        await SplashScreen.hideAsync().catch(() => {
          // Continue to the in-app splash if the native splash is already hidden.
        });
      }

      if (isMounted) {
        splashTimer = setTimeout(() => setShowSplash(false), 2500);
      }
    };

    void prepare();
    return () => {
      isMounted = false;
      if (splashTimer) clearTimeout(splashTimer);
    };
  }, []);

  if (showSplash) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#ffffff' }}>
        <Image
          accessibilityLabel="Falkon Robotics"
          source={require('../assets/images/Gears_589.gif')}
          style={{ width: 300, height: 300 }}
          contentFit="contain"
        />
      </View>
    );
  }

  return (
    <CompetitionProvider>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: {} }}>
          <Stack.Screen
            name="index"
            options={{
              headerShown: false,
              headerTitle: "Welcome Page"
            }}
          />
        </Stack>
      </AuthProvider>
    </CompetitionProvider>
  );
};

export default RootLayout;
