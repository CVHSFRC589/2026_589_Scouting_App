import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import StatsAccordion from './StatsAccordion';
import { TBAOPRs, TBARankings } from '@/data/tbaService';

interface Team {
  team_number: number;
  nickname: string;
  city: string | null;
  state_prov: string | null;
  country: string | null;
  regional_code: string;
  has_pit_data: boolean;
  vision_system: string | null;
  drivetrain_type: string | null;
  fuel_capacity: string | null;
  ground_intake: boolean | null;
  outpost_intake: boolean | null;
  can_climb_l1: boolean | null;
  can_climb_l2: boolean | null;
  can_climb_l3: boolean | null;
  can_bump: boolean | null;
  can_trench: boolean | null;
  robot_photo_url: string | null;
  pit_comments: string | null;
  matches_scouted: number;
  avg_total_fuel_scored: number;
  avg_total_fuel_passed: number;
  auto_l1_accuracy: number | null;
  tele_l1_accuracy: number | null;
  tele_l2_accuracy: number | null;
  tele_l3_accuracy: number | null;
  avg_driver_rating: number;
  last_updated: string;
}

interface LeaderboardProps {
  sortedStats: Team[];
  showLeaderboard: boolean;
  isLoading?: boolean;
  error?: string;
  tbaRankings?: TBARankings | null;
  tbaOPRs?: TBAOPRs | null;
}

const LeaderboardView: React.FC<LeaderboardProps> = ({
  sortedStats,
  showLeaderboard,
  isLoading = false,
  error,
  tbaRankings,
  tbaOPRs
}) => {
  // Debug logging
  useEffect(() => {
    console.log('=== LeaderboardView Debug ===');
    console.log('showLeaderboard:', showLeaderboard);
    console.log('isLoading:', isLoading);
    console.log('error:', error);
    console.log('sortedStats:', sortedStats?.length || 0, 'teams');
    if (sortedStats && sortedStats.length > 0) {
      console.log('First team:', sortedStats[0]);
      console.log('First team has nickname?', !!sortedStats[0].nickname);
    }
    console.log('tbaRankings:', tbaRankings ? 'Present' : 'Null');
    console.log('tbaOPRs:', tbaOPRs ? 'Present' : 'Null');
    console.log('===========================');
  }, [sortedStats, showLeaderboard, isLoading, error, tbaRankings, tbaOPRs]);

  // If not meant to be shown, return null
  if (!showLeaderboard) {
    console.log('LeaderboardView: Not showing (showLeaderboard is false)');
    return null;
  }

  // Handle loading state
  if (isLoading) {
    console.log('LeaderboardView: Showing loading spinner');
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading leaderboard...</Text>
      </View>
    );
  }

  // Handle error state
  if (error) {
    console.log('LeaderboardView: Showing error:', error);
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  // Handle empty state
  if (!sortedStats || sortedStats.length === 0) {
    console.log('LeaderboardView: Showing empty state');
    console.log('sortedStats is:', sortedStats);
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>No team statistics available</Text>
        <Text style={styles.debugText}>
          Debug: sortedStats = {sortedStats ? `array with ${sortedStats.length} items` : 'null/undefined'}
        </Text>
      </View>
    );
  }

  console.log(`LeaderboardView: Rendering ${sortedStats.length} teams`);

  return (
    <View style={styles.container}>
      <Text style={styles.debugInfo}>Showing {sortedStats.length} teams</Text>
      <ScrollView style={styles.scrollView}>
        {sortedStats.map((team, index) => {
          console.log(`Rendering team ${index + 1}: ${team.team_number} - ${team.nickname}`);
          return (
            <View key={`${team.team_number}-${team.regional_code}-${index}`} style={styles.rankContainer}>
              <View style={styles.accordionContainer}>
                <StatsAccordion
                  stats={team}
                  title={`${team.team_number}`}
                  rank={index + 1}
                  teamName={team.nickname || `Team ${team.team_number}`}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '120%',
    alignSelf: 'center',
  },
  debugInfo: {
    fontSize: 12,
    color: '#0071bc',
    textAlign: 'center',
    padding: 8,
    backgroundColor: '#e3f2fd',
    marginBottom: 8,
  },
  debugText: {
    fontSize: 12,
    color: '#666',
    marginTop: 10,
    textAlign: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
    textAlign: 'center',
  },
  teamNum: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
    textAlign: 'left',
  },
  scrollView: {
    flex: 1,
  },
  rankContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  accordionContainer: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#64748b',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 16,
    textAlign: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 16,
    textAlign: 'center',
  },
});

export default LeaderboardView;