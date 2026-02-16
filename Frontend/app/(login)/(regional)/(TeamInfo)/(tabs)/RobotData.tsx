import React, { useEffect, useState } from "react";
import { View, Image, Text, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { useGlobalSearchParams } from "expo-router";
import { useFonts } from "expo-font";
import { supabase } from "@/lib/supabase";
import BackButton from "@/app/backButton";
import AppCache from "@/data/cache";
import { tbaService } from "@/data/tbaService"; 

interface PitReport {
  id: number;
  submitter_username: string;
  submitted_at: string;
  report_type: 'pit';
  team_number: number;
  regional_code: string;
  vision_system: string;
  drivetrain_type: string;
  fuel_capacity: string;
  ground_intake: boolean;
  outpost_intake: boolean;
  pit_climb_l1: boolean;
  pit_climb_l2: boolean;
  pit_climb_l3: boolean;
  pit_no_climb: boolean;
  can_bump: boolean;
  can_trench: boolean;
  pit_comments: string;
  robot_photo_url: string;
}

const robotData = () => {
  const { team } = useGlobalSearchParams<{ team: string }>();
  
  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [pitReport, setPitReport] = useState<PitReport | null>(null);
  const pitComments = pitReport?.pit_comments || "No comments available";
  const [regional, setRegional] = useState<string>(''); 

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teamNickname, setTeamNickname] = useState<string>('');

  const fetchTeamNickname = async (teamNum: number) => {
    try {
      const teamData = await tbaService.getTeam(teamNum);
      setTeamNickname(teamData.nickname);
    } catch (error) {
      console.error('Error fetching team nickname:', error);
      setTeamNickname('');
    }
  };

  useEffect(() => {
    const loadRegional = async () => {
      const cache = await AppCache.getData();
      if (cache?.regional) {
        setRegional(cache.regional);
      }
    };
    loadRegional();
  }, []);

  useEffect(() => {
    if (team && regional) {
      loadPitReport();
    }
  }, [team, regional]);

  useEffect(() => {
    if (team) {
      fetchTeamNickname(Number(team));
    }
  }, [team]);

  const loadPitReport = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { data, error } = await supabase
        .from('pit_reports')
        .select('*')
        .eq('team_number', Number(team))
        .eq('regional_code', regional)
        .eq('report_type', 'pit')
        .single();

      if (error) {
        console.error('Error loading pit report:', error);
        setError('No Pit Scouting data found');
        return;
      }

      if (data) {
        setPitReport(data);
      } else {
        setError('No pit scouting data found for this team');
      }
    } catch (err) {
      console.error('Error:', err);
      setError('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  if (!fontLoaded) {
    return (
      <View style={styles.container}>
        <Text>Loading fonts...</Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0071BC" />
          <Text style={[styles.text, { marginTop: 10 }]}>Loading robot data...</Text>
        </View>
      </View>
    );
  }

  if (error || !pitReport) {
    return (
      <ScrollView style={styles.contentContainer}>
        <BackButton buttonName="Home Page" />
        <View style={styles.titleContainer}>
          <Text style={styles.title}>{team} ROBOT DATA</Text>
        </View>
        {teamNickname && (
          <Text style={styles.matchesPlayed}>{teamNickname}</Text>
        )}
        
        <Text style={[styles.text, { color: 'red', marginTop: 20 }]}>
          {error || 'No pit scouting data available'}
        </Text>
      </ScrollView>
    );
  }

  const getClimbCapabilities = () => {
    const capabilities = [];
    if (pitReport.pit_climb_l1) capabilities.push('L1');
    if (pitReport.pit_climb_l2) capabilities.push('L2');
    if (pitReport.pit_climb_l3) capabilities.push('L3');
    if (pitReport.pit_no_climb) capabilities.push('No Climb');
    return capabilities.length > 0 ? capabilities.join(', ') : 'N/A';
  };

  const getIntakeCapabilities = () => {
    const capabilities = [];
    if (pitReport.ground_intake) capabilities.push('Ground');
    if (pitReport.outpost_intake) capabilities.push('Outpost');
    return capabilities.length > 0 ? capabilities.join(', ') : 'N/A';
  };

  const getTerrainCapabilities = () => {
    const capabilities = [];
    if (pitReport.can_bump) capabilities.push('Bump');
    if (pitReport.can_trench) capabilities.push('Trench');
    return capabilities.length > 0 ? capabilities.join(', ') : 'N/A';
  };

  return (
    <ScrollView style={styles.contentContainer}>
      <BackButton buttonName="Home Page" />

      <View style={styles.titleContainer}>
        <Text style={styles.title}>{team} ROBOT DATA</Text>
      </View>
      {teamNickname && (
        <Text style={styles.matchesPlayed}>{teamNickname}</Text>
      )}

      {/* Fuel Capacity */}
      <View style={styles.textWithBoxContainer}>
        <View style={styles.roundedBox}>
          <Image
            source={require("../../../../../assets/images/fuel capacity 4x.png")}
            style={styles.StairsContainer}
          />
        </View>
        <Text style={styles.text}>Fuel Capacity: </Text>
        <Text style={styles.textsmall}>{pitReport.fuel_capacity || 'N/A'}</Text>
      </View>

      {/* Intake */}
      <View style={styles.textWithBoxContainer}>
        <View style={styles.roundedBox}>
          <Image
            source={require("../../../../../assets/images/intake 4x.png")}
            style={styles.VisionaryContainer}
          />
        </View>
        <Text style={styles.text}>Intake:</Text>
        <Text style={styles.textsmall}>{getIntakeCapabilities()}</Text>
      </View>

      {/* Climb */}
      <View style={styles.textWithBoxContainer}>
        <View style={styles.roundedBox}>
          <Image
            source={require("../../../../../assets/images/climb icon 4x.png")}
            style={styles.VisionaryContainer}
          />
        </View>
        <Text style={styles.text}>Climb:</Text>
        <Text style={styles.textsmall}>{getClimbCapabilities()}</Text>
      </View>

      {/* Drive Train */}
      <View style={styles.textWithBoxContainer}>
        <View style={styles.roundedBox}>
          <Image
            source={require("../../../../../assets/images/drive 4x.png")}
            style={styles.DriveTrainContainer}
          />
        </View>
        <Text style={styles.text}>Drive Train:</Text>
        <Text style={styles.textsmall}>{pitReport.drivetrain_type || 'N/A'}</Text>
      </View>

      {/* Terrain */}
      <View style={styles.textWithBoxContainer}>
        <View style={styles.roundedBox}>
          <Image
            source={require("../../../../../assets/images/terrain 4x.png")}
            style={styles.DriveTrainContainer}
          />
        </View>
        <Text style={styles.text}>Terrain:</Text>
        <Text style={styles.textsmall}>{getTerrainCapabilities()}</Text>
      </View>

      {/* Vision */}
      <View style={styles.textWithBoxContainer}>
        <View style={styles.roundedBox}>
          <Image
            source={require("../../../../../assets/images/vision 4x.png")}
            style={styles.VisionaryContainer}
          />
        </View>
        <Text style={styles.text}>Vision:</Text>
        <Text style={styles.textsmall}>{pitReport.vision_system || 'N/A'}</Text>
      </View>

      {/* Comments */}
      <View style={{ marginTop: 20 }}>
        <Text style={styles.Commenttext}>Comments</Text>
        <View style={styles.commentBox}>
          <Text style={styles.textComment}>{pitComments}</Text>
          {pitComments !== "No comments available" && pitReport?.submitter_username && (
            <Text style={styles.commentSubmitter}>
              - {pitReport?.submitter_username}, {new Date(pitReport?.submitted_at || "").toLocaleDateString()}
            </Text>
          )}
        </View>
      </View>

        // Change the JSX to this:
        {pitReport.robot_photo_url && (
          <View style={{ marginTop: 20, marginBottom: 20 }}>
            <Text style={styles.Commenttext}>Robot Photo</Text>
            <View style={styles.photoWrapper}>
              <Image
                source={{ uri: pitReport.robot_photo_url }}
                style={styles.photoImage}
              />
            </View>
          </View>
        )}`
      <View style={{ marginTop: 20, marginBottom: 20 }}></View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    padding: 25,
  },
  contentContainer: {
    padding: 25,
    flexGrow: 1,
    flex: 1,
    marginTop: "-5%",
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 50,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: "-5%",
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
    marginTop: 20,
  },
  matchesPlayed: {
    fontFamily: 'Inter',
    fontSize: 20,
    color: '#000',
    textAlign: 'left',
    marginTop: "-5%",
    marginBottom: "5%",
  },
  text: {
    fontFamily: 'InterBold',
    fontSize: 20,
    color: '#0071BC',
    marginLeft: "5%",
  },
  textWithBoxContainer: {
    flexDirection: "row", 
    alignItems: "center",
    width: '100%',
    marginBottom: 15,
  },
  roundedBox: {
    backgroundColor: "#0071BC", 
    borderRadius: 8, 
    width: 70, 
    height: 70,
    alignItems: "center", 
    justifyContent: "center", 
  },
  StairsContainer: {
    width: 55,
    height: 55,
  },
  VisionaryContainer: {
    width: 55,
    height: 55,
  },
  DriveTrainContainer: {
    width: 55,
    height: 55,
  },
  textsmall: {
    fontFamily: 'Inter',
    fontSize: 20,
    color: '#000000',
    marginLeft: "3%",
    flex: 1,
    flexWrap: 'wrap',
  },
    photoWrapper: {
    width: '100%',
    height: undefined,
    aspectRatio: 1,
    borderRadius: 15,
    overflow: 'hidden',
    marginTop: 10,
    backgroundColor: '#f0f0f0',
  },
  photoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  textComment: {
    fontFamily: 'Inter',
    fontSize: 18,
    color: '#000',
    lineHeight: 20,
  },
  Commenttext: {
    fontFamily: "InterBold",
    fontSize: 20,
    color: "#0071BC",
    marginBottom: 8,
    textAlign: 'left',
  },
  commentBox: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
  },
  commentSubmitter: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#666',
    marginTop: 8,
  },
  // Square cropped photo with rounded corners
  photoContainer: {
    width: '100%',
    aspectRatio: 1, // Forces square
    borderRadius: 15, // Rounded corners
    overflow: 'hidden', // Clips image to rounded corners
    marginTop: 10,
    backgroundColor: '#f0f0f0', // Placeholder while loading
  },
  photoPreview: {
    width: '100%',
    height: '100%', // Fill container
  },
});

export default robotData;