import { Tabs } from 'expo-router';
import React from 'react';
import { Image } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#0071BC' }}>
      <Tabs.Screen
        name="RobotData"
        options={{
          title: 'Robot',
          tabBarIcon: ({ color, focused }) => (
            <Image
              source={require("../../../../../assets/images/robot icon 4x.png")} // replace with your own image path
              style={{
                width: 28,
                height: 28,
                tintColor: focused ? color : 'gray',  // Set gray when inactive
              }}
            />
          ),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="TeamData"
        options={{
          title: 'Team',
          tabBarIcon: ({ color, focused }) => (
            <Image
              source={require("../../../../../assets/images/team icon 4x.png")} // replace with your own image path
              style={{
                width: 28,
                height: 28,
                tintColor: focused ? color : 'gray',  // Set gray when inactive
              }}
            />
          ),
          headerShown: false,
        }}
      />
    </Tabs>
  );
}

