import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, LayoutAnimation, Platform, UIManager, Image } from 'react-native';
import { router } from 'expo-router';
import FavoritesStorage from '@/data/favorites';
import { season } from "@/data/season"; // <-- add this import

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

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
  pit_no_climb: boolean | null;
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

interface StatsAccordionProps {
  stats: Team;
  title?: string;
  rank?: number;
  teamName?: string;
}

const StatsAccordion: React.FC<StatsAccordionProps> = ({ 
  stats, 
  title = "Robot Statistics",
  rank,
  teamName
}) => {   
  const [expanded, setExpanded] = useState(false);
  const [starred, setStarred] = useState(false);
  const [favoriteUpdating, setFavoriteUpdating] = useState(false);
  const [imageErrors, setImageErrors] = useState<{[key: string]: boolean}>({});

  useEffect(() => {
    let active = true;
    const loadFavoriteStatus = async () => {
      try {
        const isFav = await FavoritesStorage.isFavorited(stats.team_number, stats.regional_code);
        if (active) setStarred(isFav);
      } catch (error) {
        console.error('Error loading favorite status:', error);
      }
    };
    void loadFavoriteStatus();
    return () => {
      active = false;
    };
  }, [stats.team_number, stats.regional_code]);

  const handleStarPress = async () => {
    if (favoriteUpdating) return;
    setFavoriteUpdating(true);
    try {
      const newStarredState = await FavoritesStorage.toggleFavorite(
        stats.team_number,
        stats.regional_code
      );
      setStarred(newStarredState);
    } catch (error) {
      console.error('Error toggling favorite:', error);
    } finally {
      setFavoriteUpdating(false);
    }
  };

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((current) => !current);
  };

  const formatNumber = (num: number) => {
  return (num ?? 0).toFixed(2); 
  };

  const formatAccuracy = (accuracy: number | null) => {
  if (accuracy === null || accuracy === undefined) return 'N/A';
  return `${accuracy.toFixed(2)}%`;
  };

 const teleClimbAccuracies = [stats.tele_l1_accuracy, stats.tele_l2_accuracy, stats.tele_l3_accuracy]
  .filter((v): v is number => v !== null && v !== undefined);
const avgTeleClimbAccuracy = teleClimbAccuracies.length > 0
  ? teleClimbAccuracies.reduce((sum, v) => sum + v, 0) / teleClimbAccuracies.length
  : null;

const statsList = [
  { label: 'Avg Fuel Scored', value: stats.avg_total_fuel_scored, type: 'number' },
  { label: 'Avg Fuel Passed', value: stats.avg_total_fuel_passed, type: 'number' },
  { label: 'Auto L1 Accuracy', value: stats.auto_l1_accuracy, type: 'accuracy' },
  { label: 'Tele Climb Accuracy', value: avgTeleClimbAccuracy, type: 'accuracy' },
];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {rank && <Text style={styles.ranktext}>{rank}.</Text>}
        <Pressable 
          accessibilityLabel={`Open Team ${stats.team_number} robot details`}
          accessibilityRole="button"
          onPress={() => router.push({
            pathname: '/(login)/(regional)/(TeamInfo)/(tabs)/RobotData',
            params: { team: String(stats.team_number) },
          })}
          style={{ flex: 1 }}
        >
          <View style={styles.titleContainer}>
            <Image
              source={
                  imageErrors[stats.team_number]
                      ? require('../assets/images/FIRST-Icon1.png')
                      : { uri: `https://www.thebluealliance.com/avatar/${season}/frc${stats.team_number}.png` }
              }
              style={styles.teamAvatar}
              resizeMode="contain"
              onError={() => {
                  setImageErrors(prev => ({ ...prev, [stats.team_number]: true }));
              }}
          />
            <View style={styles.teamTextContainer}>
              <Text style={styles.headerText} numberOfLines={1}>{title}</Text>
              {teamName && (
                <Text 
                  style={styles.teamNameText} 
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {teamName}
                </Text>
              )}
            </View>
          </View>
        </Pressable>

        <Pressable
          accessibilityLabel={`${starred ? 'Remove' : 'Add'} Team ${stats.team_number} ${starred ? 'from' : 'to'} favorites`}
          accessibilityRole="button"
          accessibilityState={{ selected: starred, disabled: favoriteUpdating }}
          disabled={favoriteUpdating}
          hitSlop={8}
          onPress={handleStarPress}
        >
          <Image
            source={starred ? require('../assets/images/fullStar.png') : require('../assets/images/outlineStar.png')}
            style={styles.star}
          />
        </Pressable>

        <Pressable
          accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} Team ${stats.team_number} statistics`}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          hitSlop={8}
          onPress={toggleExpand}
        >
          <Image 
            source={require('../assets/images/arrow.png')} 
            style={[styles.arrow, { transform: [{ rotate: expanded ? '180deg' : '0deg' }] }]} 
          />
        </Pressable>
      </View>
      <View style={styles.borderline}></View>

      {expanded && (
        <View style={styles.content}>
          <View style={styles.statsGrid}>
            {statsList.map((stat) => (
              <View key={stat.label} style={styles.statItem}>
                <Text style={styles.statLabel}>{stat.label}</Text>
                <Text style={styles.statValue}>
                  {stat.type === 'accuracy' 
                    ? formatAccuracy(stat.value as number | null)
                    : stat.type === 'number' 
                    ? formatNumber(stat.value as number)
                    : stat.value}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    width: '100%',
  },
  headerPressed: {
    opacity: 0.9,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    overflow: 'hidden',

  },
  teamAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#BDBDBD",
    borderWidth: 2,
    borderColor: '#0071BC',
  },
  teamTextContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamNameText: {
    fontFamily: "InterBold",
    fontSize: 12,
    color: "#0071BC",
    marginHorizontal: "3%",
    flexShrink: 1,
  },
  star: {
    width: 35,  
    height: 35, 
    marginHorizontal: "1%",
  },
  arrow: {
    width: 35,  
    height: 35,
    marginHorizontal: "1%",
  },
  headerText: {
    fontSize: 35,
    fontWeight: '600',
    color: '#000',
    textAlign: "left",
    flexShrink: 0,
  },
  expandIcon: {
    fontSize: 35,
    color: '#0071bc',
    fontFamily: 'InterBold',
  },
  content: {
    padding: 16,
    backgroundColor: '#DAEFF7',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statItem: {
    width: '48%',
    backgroundColor: '#fff',
    padding: 12,
    marginVertical: 6,
    borderRadius: 10,
  },
  statLabel: {
    fontSize: 14,
    color: 'black',
    marginBottom: 4,
    fontFamily: 'InterBold',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '600',
    color: '#0071bc',
  },
  borderline: {
    width: '90%',
    height: 3,
    borderRadius: 100,
    backgroundColor: '#0071BC',
    opacity: 0.5,
    alignSelf: 'center',
  },
  ranktext: {
    fontSize: 30,
    color: '#0071bc',
    fontFamily: 'InterBold',
    paddingRight: "5%",
    marginLeft: 8,
  },
  
});

export default StatsAccordion;
