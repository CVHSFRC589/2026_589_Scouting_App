import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import StatsAccordion from './StatsAccordion';
import { tbaService, TBATeamSimple, TBAOPRs, TBARankings } from '@/data/tbaService';

interface Team {
  team_number: number;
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
  avg_auto_fuel: number;
  avg_tele_fuel: number;
  avg_driver_rating: number;
  climb_success_rate: number;
  last_updated: string;
}

interface LeaderboardProps {
  sortedStats: Team[];
  showLeaderboard: boolean;
  isLoading?: boolean;
  error?: string;
}

const LeaderboardView: React.FC<LeaderboardProps> = ({
  sortedStats,
  showLeaderboard,
  isLoading = false,
  error
}) => {
  // TBA team data cache
  const [teamNames, setTeamNames] = useState<Record<number, string>>({});

  // Load team names for all teams in sortedStats
  useEffect(() => {
    if (!sortedStats || sortedStats.length === 0) return;

    const loadTeamNames = async () => {
      const names: Record<number, string> = {};
      
      // Fetch team data for each unique team number
      const uniqueTeamNumbers = [...new Set(sortedStats.map(t => t.team_number))];
      
      await Promise.all(
        uniqueTeamNumbers.map(async (teamNumber) => {
          try {
            const teamData = await tbaService.getTeam(teamNumber);
            names[teamNumber] = teamData.nickname || `Team ${teamNumber}`;
          } catch (error) {
            console.error(`Failed to load team ${teamNumber}:`, error);
            names[teamNumber] = `Team ${teamNumber}`;
          }
        })
      );

      setTeamNames(names);
    };

    loadTeamNames();
  }, [sortedStats]);

  // Helper to get a team's nickname
  const getTeamName = (teamNumber: number): string => {
    return teamNames[teamNumber] || `Team ${teamNumber}`;
  };

  // If not meant to be shown, return null
  if (!showLeaderboard) {
    return null;
  }

  // Handle loading state
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading leaderboard...</Text>
      </View>
    );
  }

  // Handle error state
  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  // Handle empty state
  if (!sortedStats || sortedStats.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>No team statistics available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {sortedStats.map((team, index) => (
          <View key={`${team.team_number}-${team.regional_code}`} style={styles.rankContainer}>
            <View style={styles.accordionContainer}>
              <StatsAccordion
                stats={team}
                title={`${team.team_number}`}
                rank={index + 1}
                teamName={getTeamName(team.team_number)}
              />
            </View>
          </View>
        ))}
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