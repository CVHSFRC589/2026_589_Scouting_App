import React from 'react';
import { Stack } from 'expo-router';
import { ScoutingReportProvider } from '@/components/ScoutingReportContext';
import { useCompetition } from '@/contexts/CompetitionContext';

export const unstable_settings = { initialRouteName: 'home' };

export default function CompetitionLayout() {
  const { regionalCode } = useCompetition();
  // A new event gets fresh routes, forms and requests, while AuthProvider stays mounted.
  return (
    <ScoutingReportProvider key={regionalCode}>
      <Stack key={regionalCode} initialRouteName="home" screenOptions={{ headerShown: false }} />
    </ScoutingReportProvider>
  );
}
