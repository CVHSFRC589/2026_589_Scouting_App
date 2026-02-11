import React, { useState, useEffect } from "react";
import {
  View,
  ScrollView,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Image,
} from "react-native";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import { useFonts } from "expo-font";
import BackButton from "@/app/backButton";
import { supabase } from "@/lib/supabase";
import ErrorModal from '../../../../components/ErrorModal';
import Svg, { Rect, Text as SvgText, Line } from "react-native-svg";
import AppCache from "@/data/cache";

interface MatchReport {
  id: number;
  team_number: number;
  match_number: number;
  regional_code: string;
  submitter_username: string;
  submitted_at: string;
  starting_position: string;
  auto_fuel_scored: number;
  auto_fuel_passed: number;
  tele_fuel_scored: number;
  tele_fuel_passed: number;
  auto_climb_level1: boolean;
  auto_climb_fail: boolean;
  tele_climb_level1: boolean;
  tele_climb_level2: boolean;
  tele_climb_level3: boolean;
  tele_climb_fail1: boolean;
  tele_climb_fail2: boolean;
  tele_climb_fail3: boolean;
  driver_rating: number;
  match_comments: string;
  was_disabled?: boolean;
  was_no_show?: boolean;
  played_defense?: boolean;
  had_malfunction?: boolean;
}

const MatchData = () => {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [matchReports, setMatchReports] = useState<MatchReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamNumber, setTeamNumber] = useState<number>(0);
  const [allMatches, setAllMatches] = useState<MatchReport[]>([]);
  const [currentMatch, setCurrentMatch] = useState<MatchReport | null>(null);
  const [selectedMatchNumber, setSelectedMatchNumber] = useState<number | null>(null);
  const [teamComments, setTeamComments] = useState<MatchReport[]>([]);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [regional, setRegional] = useState<string>('');

  const driverRating = currentMatch?.driver_rating || 0;
  const ratings: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

  useEffect(() => {
  const loadRegional = async () => {
    const cache = await AppCache.getData();
    if (cache?.regional) setRegional(cache.regional);
  };
  loadRegional();
}, []);


  // Fetch all matches for a team
  const fetchAllMatches = async (teamNum: number, regionalCode: string) => {
    try {
      setLoading(true);
      console.log('Fetching matches for team:', teamNum, 'Regional:', regionalCode);
      
      const { data, error } = await supabase
        .from('match_reports')
        .select('*')
        .eq('team_number', teamNum)
        .eq('regional_code', regional)
        .order('match_number', { ascending: true });

      console.log('Supabase response:', { data, error });

      if (error) {
        console.error('Error fetching matches:', error);
        setErrorMessage('Error loading matches: ' + error.message);
        setShowError(true);
        setLoading(false);
        return;
      }

      if (!data || data.length === 0) {
        setErrorMessage('No match data found for Team ' + teamNum);
        setShowError(true);
        setAllMatches([]);
        setCurrentMatch(null);
        setLoading(false);
        return;
      }

      setAllMatches(data);
      setMatchReports(data);
      
      // Filter comments - only matches with non-empty comments
      const commentsData = data.filter(match => 
        match.match_comments && match.match_comments.trim() !== ''
      );
      setTeamComments(commentsData);
      
      const initialMatchNumber = params.matchNumber ? Number(params.matchNumber) : data[0].match_number;
      const initialMatch = data.find(m => m.match_number === initialMatchNumber) || data[0];
      
      setCurrentMatch(initialMatch);
      setSelectedMatchNumber(initialMatch.match_number);
      setLoading(false);
      
    } catch (err) {
      console.error('Failed to fetch matches:', err);
      setErrorMessage('Failed to load match data: ' + (err instanceof Error ? err.message : 'Unknown error'));
      setShowError(true);
      setLoading(false);
    }
  };
    const computeQuickTagStats = (reports: MatchReport[]) => {
    const disabledCount = reports.filter(r => r.was_disabled).length;
    const noShowCount = reports.filter(r => r.was_no_show).length;
    const defenseCount = reports.filter(r => r.played_defense).length;
    const malfunctionCount = reports.filter(r => r.had_malfunction).length;

  return {disabledCount, noShowCount, defenseCount, malfunctionCount};
}

  useEffect(() => {
  const teamNum = params.team ? Number(params.team) : 0;
  setTeamNumber(teamNum);

  if (teamNum > 0 && regional) {
    fetchAllMatches(teamNum, regional);
  } else {
    setLoading(false);
  }
}, [params.team, params.matchNumber, regional]);


  // Loading check happens AFTER all functions are defined
  if (!fontLoaded || loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#0071BC" />
        <Text style={{ marginTop: 10 }}>Loading match data...</Text>
      </View>
    );
  }

  if (!currentMatch) {
    return (
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <Text>No match data available</Text>
      </View>
    );
  }

  const totalFuelScored = (currentMatch?.auto_fuel_scored || 0) + (currentMatch?.tele_fuel_scored || 0);
  const totalFuelPassed = (currentMatch?.auto_fuel_passed || 0) + (currentMatch?.tele_fuel_passed || 0);
  const totalFuelInteractions = totalFuelScored + totalFuelPassed;

  // ... rest of your component code

  const getClimbStatus = (level: 1 | 2 | 3) => {
    if (level === 3) {
      const attempted = currentMatch?.tele_climb_level3 || currentMatch?.tele_climb_fail3;
      if (!attempted) return "none";
      return currentMatch?.tele_climb_level3 ? "success" : "fail";
    }
    if (level === 2) {
      const attempted = currentMatch?.tele_climb_level2 || currentMatch?.tele_climb_fail2;
      if (!attempted) return "none";
      return currentMatch?.tele_climb_level2 ? "success" : "fail";
    }
    const attempted = currentMatch?.tele_climb_level1 || currentMatch?.tele_climb_fail1;
    if (!attempted) return "none";
    return currentMatch?.tele_climb_level1 ? "success" : "fail";
  };

  const getL1AutoStatus = () => {
    const attempted = currentMatch?.auto_climb_level1 || currentMatch?.auto_climb_fail;
    if (!attempted) return "none";
    return currentMatch?.auto_climb_level1 ? "success" : "fail";
  };

  const l3Status = getClimbStatus(3);
  const l2Status = getClimbStatus(2);
  const l1Status = getClimbStatus(1);
  const l1AutoStatus = getL1AutoStatus();

  const FuelBarChart = () => {
    const barWidth = 90;
    const chartHeight = 225;
    const chartPadding = { top: 10, right: 5, bottom: 15, left: 40 };
    const totalChartWidth = 100;

    const scored = (currentMatch?.auto_fuel_scored || 0) + (currentMatch?.tele_fuel_scored || 0);
    const passed = (currentMatch?.auto_fuel_passed || 0) + (currentMatch?.tele_fuel_passed || 0);

    const maxValue = Math.max(scored + passed, 10);
    const yAxisMax = Math.ceil(maxValue / 10) * 10 || 10;
    const yAxisStep = yAxisMax / 5;

    const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
    const x = 8;
    let currentY = chartHeight - chartPadding.bottom;
    const bars: JSX.Element[] = [];

    if (scored > 0) {
      const height = (scored / yAxisMax) * plotHeight;
      currentY -= height;
      const isTopSegment = passed === 0;

      if (isTopSegment) {
        bars.push(
          <React.Fragment key="scored">
            <Rect x={x} y={currentY + 8} width={barWidth} height={height - 8} fill="#FFA500" />
            <Rect x={x} y={currentY} width={barWidth} height={16} fill="#FFA500" rx={8} ry={8} />
          </React.Fragment>
        );
      } else {
        bars.push(
          <Rect key="scored" x={x} y={currentY} width={barWidth} height={height} fill="#FFA500" />
        );
      }
    }

    if (passed > 0) {
      const height = (passed / yAxisMax) * plotHeight;
      bars.push(
        <React.Fragment key="passed">
          <Rect x={x} y={currentY - height + 8} width={barWidth} height={height - 8} fill="#FFD700" />
          <Rect x={x} y={currentY - height} width={barWidth} height={16} fill="#FFD700" rx={8} ry={8} />
        </React.Fragment>
      );
    }

    return (
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: chartPadding.left, height: chartHeight }}>
          <Svg width={chartPadding.left} height={chartHeight}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const value = yAxisMax - i * yAxisStep;
              const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;
              return (
                <SvgText key={i} x={chartPadding.left - 20} y={y + 5} fontSize="12" fill="#000" textAnchor="end">
                  {Math.round(value)}
                </SvgText>
              );
            })}
          </Svg>
        </View>

        <View style={styles.chartContainer}>
          <Svg width={totalChartWidth + chartPadding.right} height={chartHeight}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;
              return (
                <Line key={i} x1={0} y1={y} x2={totalChartWidth + chartPadding.right} y2={y} stroke="#e0e0e0" strokeWidth="1" />
              );
            })}
            {bars}
          </Svg>
        </View>
      </View>
    );
  };




  const ClimbRow = ({ status }: { status: "success" | "fail" | "none" }) => (
    <View style={styles.climbRow}>
      <Pressable
        disabled
        style={[
          styles.climbChoiceButton,
          styles.climbSuccessButton,
          status === "success" && styles.climbChoiceSelected,
          status === "none" && styles.climbNone,
        ]}
      >
        <Text style={styles.climbChoiceText}>Success</Text>
      </Pressable>
      <Pressable
        disabled
        style={[
          styles.climbChoiceButton,
          styles.climbFailButton,
          status === "fail" && styles.climbChoiceSelected,
          status === "none" && styles.climbNone,
        ]}
      >
        <Text style={styles.climbChoiceText}>Fail</Text>
      </Pressable>
    </View>
  );

  return (
    <ScrollView>
      <View style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <BackButton buttonName="Home Page" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={styles.teamnumber}>{currentMatch?.team_number}</Text>
          <Text style={styles.title}>MATCH DATA</Text>
        </View>
        <Text style={styles.miniSubtitle}>Match Number: {currentMatch?.match_number}</Text>

        <Text style={styles.subtitle}>Fuel</Text>
        <View style={styles.line}></View>
        <View style={styles.fuelRow}>
          <FuelBarChart />

          <View style={styles.fuelStats}>
            <Text style={styles.fuelTotalText}>Total Fuel: {totalFuelInteractions}</Text>
            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFA500" }]} />
              <Text style={styles.fuelStatText}>Scored: {totalFuelScored}</Text>
            </View>
            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFD700" }]} />
              <Text style={styles.fuelStatText}>Passed: {totalFuelPassed}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.subtitle}>Climb</Text>
        <View style={styles.line}></View>
        <View style={styles.climbPanel}>
          <View style={styles.climbPanelLeft}>
            <Image source={require("@/assets/images/Climb4x.png")} style={styles.ladderImageSmall} />
          </View>
          <View style={styles.climbPanelRight}>
            <ClimbRow status={l3Status} />
            <ClimbRow status={l2Status} />
            <ClimbRow status={l1Status} />
          </View>
        </View>

        <View style={styles.l1AutoContainer}>
          <Text style={styles.subtitle}>Auto</Text>
           <View style={styles.line}></View>
          <View style={styles.l1AutoButtonRow}>
            <Pressable
              disabled
              style={[
                styles.l1AutoButton,
                styles.climbSuccessButton,
                l1AutoStatus === "success" && styles.climbChoiceSelected,
                l1AutoStatus === "none" && styles.climbNone
              ]}
            >
              <Text style={styles.climbChoiceText}>Success</Text>
            </Pressable>
            <Pressable
              disabled
              style={[
                styles.l1AutoButton,
                styles.climbFailButton,
                l1AutoStatus === "fail" && styles.climbChoiceSelected,
                l1AutoStatus === "none" && styles.climbNone,
              ]}
            >
              <Text style={styles.climbChoiceText}>Fail</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.subtitle}>Starting Position</Text>
        <View style={styles.line}></View>
        <View style={styles.buttonRow}>
          <Pressable
            disabled
            style={[
              styles.positionButton,
              currentMatch?.starting_position === "outpost" && styles.selectedPositionButton,
              styles.disabledPositionButton,
            ]}
          >
            <Text style={styles.positionButtonText}>Outpost</Text>
          </Pressable>
          <Pressable
            disabled
            style={[
              styles.positionButton,
              currentMatch?.starting_position === "tower" && styles.selectedPositionButton,
              styles.disabledPositionButton,
            ]}
          >
            <Text style={styles.positionButtonText}>Tower</Text>
          </Pressable>
          <Pressable
            disabled
            style={[
              styles.positionButton,
              currentMatch?.starting_position === "depot" && styles.selectedPositionButton,
              styles.disabledPositionButton,
            ]}
          >
            <Text style={styles.positionButtonText}>Depot</Text>
          </Pressable>
        </View>

               <Text style={styles.subtitle}>Quick Tags</Text>
               <View style={styles.line}></View>
               {(() => {
                 const quickTags = computeQuickTagStats(matchReports);
                 const tags = [
                   { name: 'Disabled', count: quickTags.disabledCount },
                   { name: 'No Show', count: quickTags.noShowCount },
                   { name: 'Defense', count: quickTags.defenseCount },
                   { name: 'Malfunction', count: quickTags.malfunctionCount }
                 ];
 
                 const sorted = [...tags].sort((a, b) => b.count - a.count);
                 const uniqueCounts = [...new Set(sorted.map(t => t.count))];
                 const allZero = tags.every(t => t.count === 0);
                 const isAllTie = uniqueCounts.length === 1 && !allZero;
                 const isTopTwoTie = uniqueCounts.length === 2 && 
                   sorted.filter(t => t.count === sorted[0].count).length === 2;
                 const isTopThreeTie = uniqueCounts.length === 2 && 
                   sorted.filter(t => t.count === sorted[0].count).length === 3;
                 const isBottomThreeTie = uniqueCounts.length === 2 && 
                   sorted.filter(t => t.count === sorted[3].count).length === 3;
 
                 const getTagStyle = (name: string) => {
                   const tag = tags.find(t => t.name === name);
                   
                   // Individual tag has zero count - make it gray
                   if (tag && tag.count === 0) {
                     return styles.quickTagBoxGray;
                   }
                   
                   // All tags are zero
                   if (allZero) {
                     return styles.quickTagBoxGray;
                   }
                   
                   // All non-zero tags tied
                   if (isAllTie) {
                     return styles.quickTagBox;
                   }
 
                   if (isTopThreeTie) {
                     if (sorted.slice(0, 3).some(t => t.name === name)) {
                       return styles.quickTagBoxDarkBlue;
                     }
                     return styles.quickTagBox;
                   }
 
                   if (isBottomThreeTie) {
                     if (name === sorted[0].name) {
                       return styles.quickTagBoxDarkBlue;
                     }
                     return styles.quickTagBox;
                   }
 
                   if (isTopTwoTie) {
                     if (name === sorted[0].name || name === sorted[1].name) {
                       return styles.quickTagBoxDarkBlue;
                     }
                     return styles.quickTagBox;
                   }
 
                   // No ties - assign colors by rank
                   if (name === sorted[0].name) return styles.quickTagBoxNavyBlue;
                   if (name === sorted[1].name) return styles.quickTagBoxDarkBlue;
                   if (name === sorted[2].name) return styles.quickTagBox;
                   if (name === sorted[3].name) return styles.quickTagBox;
                   
                   return styles.quickTagBox;
                 };
 
                 return (
                   <View style={styles.quickTagsContainer}>
                     <View style={styles.column}>
                       <View style={getTagStyle('Disabled')}>
                         <Text style={styles.quickTagText}>Disabled: {quickTags.disabledCount}</Text>
                       </View>
                       <View style={getTagStyle('Defense')}>
                         <Text style={styles.quickTagText}>Defense: {quickTags.defenseCount}</Text>
                       </View>
                     </View>
                     <View style={styles.column}>
                       <View style={getTagStyle('No Show')}>
                         <Text style={styles.quickTagText}>No Show: {quickTags.noShowCount}</Text>
                       </View>
                       <View style={getTagStyle('Malfunction')}>
                         <Text style={styles.quickTagText}>Malfunction: {quickTags.malfunctionCount}</Text>
                       </View>
                     </View>
                   </View>
                 );
               })()}

        <Text style={styles.subtitle}>Driver Rating</Text>
        <View style={styles.line}></View>
        <View style={styles.ratingRow}>
          {ratings.map((rating) => (
            <Pressable
              key={rating}
              disabled
              style={[
                styles.ratingButton,
                driverRating === rating && styles.ratingButtonActive,
                styles.disabledRatingButton,
              ]}
            >
              <Text
                style={[
                  styles.ratingButtonText,
                  driverRating === rating && styles.ratingButtonTextActive,
                ]}
              >
                {rating}
              </Text>
            </Pressable>
          ))}
        </View>


            {/* Match Comments Section */}
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.subtitle}>Comments</Text>
              <View style={styles.line}></View>

              {currentMatch?.match_comments && currentMatch.match_comments.trim() !== '' ? (
                <View style={styles.commentCard}>
                  <Text style={styles.commentText}>
                    {currentMatch.match_comments}
                  </Text>
                  <Text style={styles.commentSubmitter}>
                    - {currentMatch.submitter_username}, {new Date(currentMatch.submitted_at).toLocaleDateString()}
                  </Text>
                </View>
              ) : (
                <View style = {styles.commentCard}>
                  <Text style={styles.commentText}>
                  No comments available
                  </Text>
                </View>
              )}
            </View>

        <ErrorModal
          visible={showError}
          message={errorMessage}
          onDismiss={() => setShowError(false)}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 25,
    paddingTop: 10,
    paddingBottom: 50,
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
  },
  teamnumber: {
    fontFamily: "Koulen",
    fontSize: 40,
    color: "black",
    textAlign: "left",
    marginRight: 10,
  },
  miniSubtitle: {
    fontFamily: "Inter",
    fontSize: 20,
    color: "#000",
    marginTop: -10,
    justifyContent: "center",
  },
  dropdownButton: {
    height: 45,
    width: "100%",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: "#fff",
  },
  dropdownContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dropdownArrow: {
    fontSize: 18,
    color: "#000",
  },
  dropdownButtonText: {
    fontSize: 14,
    color: "#000",
  },
  dropdownContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 100,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    maxHeight: 200,
    top: "100%",
  },
  option: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  optionText: {
    fontSize: 14,
    color: "#333",
  },
  noResultsText: {
    textAlign: "center",
    padding: 15,
    fontSize: 16,
    color: "#999",
  },
  chartContainer: {
    marginVertical: 10,
    borderRadius: 8,
  },
  fuelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 10,
  },
  fuelStats: {
    flex: 1,
    justifyContent: "center",
    paddingLeft: 6,
  },
  fuelTotalText: {
    fontFamily: "InterBold",
    fontSize: 22,
    textAlign: "left",
    color: "#000000",
    marginBottom: 12,
  },
  fuelStatLine: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10,
    marginHorizontal: 10,
  },
  fuelDot: {
    width: 25,
    height: 25,
    borderRadius: 15,
    marginRight: 10,
  },
  fuelStatText: {
    fontFamily: "Inter",
    fontSize: 23,
    textAlign: "left",
    color: "#000000",
    flexShrink: 1,
  },
  climbPanel: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 16,
  },
  climbPanelLeft: {
    width: 90,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  ladderImageSmall: {
    width: 80,
    height: 170,
    resizeMode: "contain",
  },
  climbPanelRight: {
    flex: 1,
    justifyContent: "space-between",
    gap: 14,
    paddingTop: 8,
  },
  climbRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  climbChoiceButton: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  climbSuccessButton: {
    backgroundColor: "#0071BC",
  },
  climbFailButton: {
    backgroundColor: "#0071BC",
  },
  climbChoiceSelected: {
    backgroundColor: "#041347",
  },
  climbNone: {
    backgroundColor: "#BDBDBD",
  },
  climbChoiceText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#F5FAFA",
  },
  l1AutoContainer: {
    width: '100%',
    marginBottom: 16,
  },
  l1AutoButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  l1AutoButton: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 8,
  },
  positionButton: {
    flex: 1,
    backgroundColor: "#0071BC",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    marginHorizontal: 5,
  },
  selectedPositionButton: {
    backgroundColor: "#041347",
  },
  disabledPositionButton: {
    opacity: 0.9,
  },
  positionButtonText: {
    fontFamily: "InterBold",
    color: "#F5FAFA",
    fontSize: 14,
  },
  ratingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 10,
  },
  ratingButton: {
    flex: 1,
    backgroundColor: "#0071BC",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    marginHorizontal: 5,
  },
  ratingButtonActive: {
    backgroundColor: "#041347",
  },
  ratingButtonText: {
    fontFamily: "InterBold",
    color: "#F5FAFA",
    fontSize: 16,
  },
  ratingButtonTextActive: {
    color: "#F5FAFA",
  },
  disabledRatingButton: {
    opacity: 0.9,
  },
  subtitle: {
    fontFamily: "InterBold",
    color: "#0071BC",
    fontSize: 30,
    marginTop: 10,
  },
  line: {
    width: '100%',
    height: 2,
    backgroundColor: '#000',
    marginTop: 1,
    marginBottom: 15,
    borderRadius: 5,
  },
  commentBox: {
    width: '100%',
    minHeight: 60,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ccc',
    marginTop: 3,
    marginBottom: 20,
  },
  commentText: {
    fontFamily: "Inter",
    fontSize: 18,
    color: "#000",
  },
  column: {
    width: "49%",
    marginBottom: 5,
    alignItems: "center",
  },
  quickTagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  quickTagBox: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#4FB2F4",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxDarkBlue: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0071BC",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#F5FAFA",
  },
    quickTagBoxNavyBlue: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#041347",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxGray: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#BDBDBD",
    borderRadius: 10,
    marginBottom: 5,
  },
    commentCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
  },
  commentHeader: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#0071BC',
    marginBottom: 5,
  },
  commentSubmitter: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
});

export default MatchData;
