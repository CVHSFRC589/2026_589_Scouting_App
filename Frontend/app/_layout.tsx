import { Stack } from "expo-router";
import { ScoutingReportProvider } from './_ScoutingReportContext';
import React, { useEffect, useState } from "react";
import { AuthProvider } from "../contexts/AuthContext";
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { Image } from 'expo-image';

SplashScreen.preventAutoHideAsync();

const RootLayout = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const prepare = async () => {
      await SplashScreen.hideAsync();
      // Show GIF splash for 2.5 seconds
      setTimeout(() => setShowSplash(false), 2500);
    };
    prepare();
  }, []);

  if (showSplash) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#ffffff' }}>
        <Image
          source={require('../assets/images/Gears_589.gif')}
          style={{ width: 200, height: 200 }}
          contentFit="contain"
        />
      </View>
    );
  }

  return (
    <ScoutingReportProvider>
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
    </ScoutingReportProvider>
  );
};

export default RootLayout;