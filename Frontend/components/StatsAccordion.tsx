import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, LayoutAnimation, Platform, UIManager, Image } from 'react-native';
import { useFonts } from "expo-font";
import { router } from 'expo-router';
import FavoritesStorage from '@/data/favorites';

// Enable LayoutAnimation for Android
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
  avg_total_fuel_scored: number;      // NEW
  avg_total_fuel_passed: number;      // NEW
  auto_l1_accuracy: number | null;    // NEW
  tele_l1_accuracy: number | null;    // NEW
  tele_l2_accuracy: number | null;    // NEW
  tele_l3_accuracy: number | null;    // NEW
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
  const [imageErrors, setImageErrors] = useState<{[key: string]: boolean}>({});

  // Load favorite status from storage on mount
  useEffect(() => {
    const loadFavoriteStatus = async () => {
      try {
        const isFav = await FavoritesStorage.isFavorited(stats.team_number, stats.regional_code);
        setStarred(isFav);
      } catch (error) {
        console.error('Error loading favorite status:', error);
      }
    };
    loadFavoriteStatus();
  }, [stats.team_number, stats.regional_code]);

  // Handle star press with persistence
  const handleStarPress = async () => {
    try {
      const newStarredState = await FavoritesStorage.toggleFavorite(
        stats.team_number,
        stats.regional_code
      );
      setStarred(newStarredState);
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  const formatNumber = (num: number) => {
  return (num ?? 0).toFixed(2); 
  };

  const formatAccuracy = (accuracy: number | null) => {
  if (accuracy === null || accuracy === undefined) return 'N/A';
  return `${accuracy.toFixed(2)}%`;
  };

  const [fontLoaded] = useFonts({
    Koulen: require("../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  if (!fontLoaded) {
    return (
      <View style={styles.container}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const statsList = [
    { label: 'Total Fuel Scored', value: stats.avg_total_fuel_scored, type: 'number' },
    { label: 'Total Fuel Passed', value: stats.avg_total_fuel_passed, type: 'number' },
    { label: 'Auto L1 Accuracy', value: stats.auto_l1_accuracy, type: 'accuracy' },
    { label: 'Tele L1 Accuracy', value: stats.tele_l1_accuracy, type: 'accuracy' },
    { label: 'Tele L2 Accuracy', value: stats.tele_l2_accuracy, type: 'accuracy' },
    { label: 'Tele L3 Accuracy', value: stats.tele_l3_accuracy, type: 'accuracy' },
];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {rank && <Text style={styles.ranktext}>{rank}.</Text>}
        <Pressable 
          onPress={() => router.push(`../(TeamInfo)/(tabs)/RobotData?team=${stats.team_number}`)} 
          style={{ flex: 1 }}
        >
          <View style={styles.titleContainer}>
            {/* Team Avatar */}
            {/* <Image
              source={{ uri: `https://www.thebluealliance.com/avatar/2026/frc${stats.team_number}.png` }}
              style={styles.teamAvatar}
              resizeMode="contain"
            /> */}
            <Image
              source={
                  imageErrors[stats.team_number]
                      ? require('../assets/images/FIRST-Icon1.png')
                      : { uri: `https://www.thebluealliance.com/avatar/2026/frc${stats.team_number}.png` }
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

        <Pressable onPress={handleStarPress}> 
          <Image
            source={starred ? require('../assets/images/fullStar.png') : require('../assets/images/outlineStar.png')}
            style={styles.star}
          />
        </Pressable>

        <Pressable onPress={toggleExpand}> 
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
            {statsList.map((stat, index) => (
              <View key={index} style={styles.statItem}>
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
    backgroundColor: '#fff',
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
  },
  
});

export default StatsAccordion;