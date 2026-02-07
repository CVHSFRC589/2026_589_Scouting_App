import React, { useRef, useState, useEffect } from "react";
import {
  View,
  ScrollView,
  Text,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Animated,
  Dimensions,
  Image,
  ActivityIndicator,
} from "react-native";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import { inputStyles } from "@/styles/common";
import { useFonts } from "expo-font";
import BackButton from "@/app/backButton";
import { supabase } from "@/lib/supabase";
import Svg, { Rect, Text as SvgText, Line } from "react-native-svg";

interface MatchReport {
  id: number;
  submitter_username: string;
  submitted_at: string;
  team_number: number;
  match_number: number;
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
  was_disabled: boolean;
  was_no_show: boolean;
  played_defense: boolean;
  had_malfunction: boolean;
  
}

const matchData = () => {
  const router = useRouter();
  const params = useLocalSearchParams();

  const screenWidth = Dimensions.get("window").width;
  const trackWidth = screenWidth * 0.8;

  const options = ["Qualification Matches"];

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  // const [isDropdownVisible, setDropdownVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [teamNumber, setTeamNumber] = useState<number>(0);
  const [allMatches, setAllMatches] = useState<MatchReport[]>([]);
  const [currentMatch, setCurrentMatch] = useState<MatchReport | null>(null);
  const [selectedMatchNumber, setSelectedMatchNumber] = useState<number | null>(null);

  const [match, setMatch] = useState<MatchReport>({
    id: 0,
    team_number: 99999,
    submitter_username: "Unknown",
    submitted_at: "#/##/####",
    match_number: 80,
    starting_position: "tower",
    auto_fuel_scored: 6,
    auto_fuel_passed: 2,
    tele_fuel_scored: 18,
    tele_fuel_passed: 7,

    auto_climb_level1: true,
    auto_climb_fail: false,

    tele_climb_level1: false,
    tele_climb_level2: true,
    tele_climb_level3: false,

    tele_climb_fail1: false,
    tele_climb_fail2: false,
    tele_climb_fail3: false,

    match_comments: "No comments available",
    driver_rating: 3,
    was_disabled: false,
    was_no_show: false,
    played_defense: false,
    had_malfunction: false,
  });


  const driverRating = match.driver_rating;
  const ratings: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

  // Fetch match data from Supabase
  // Add this function before useEffect
const fetchAllMatches = async (teamNum: number) => {
  try {
    setLoading(true);
    
    const { data, error } = await supabase
      .from('match_reports')
      .select('*')
      .eq('team_number', teamNum)
      .order('match_number', { ascending: true });

    if (error) {
      console.error('Error fetching matches:', error);
      alert('Error loading matches: ' + error.message);
      return;
    }

    if (!data || data.length === 0) {
      alert('No match data found for Team ' + teamNum);
      setAllMatches([]);
      setCurrentMatch(null);
      return;
    }

    setAllMatches(data);
    
    const initialMatchNumber = params.matchNumber ? Number(params.matchNumber) : data[0].match_number;
    const initialMatch = data.find(m => m.match_number === initialMatchNumber) || data[0];
    
    setCurrentMatch(initialMatch);
    setSelectedMatchNumber(initialMatch.match_number);
    
  } catch (err) {
    console.error('Failed to fetch matches:', err);
    alert('Failed to load match data');
  } finally {
    setLoading(false);
  }
};

// Replace the existing useEffect with this:
useEffect(() => {
  const teamNum = params.team ? Number(params.team) : 0;
  setTeamNumber(teamNum);
  
  if (teamNum > 0) {
    fetchAllMatches(teamNum);
  }
}, [params.team, params.matchNumber]);

  useEffect(() => {
    const teamNumber = params.teamNumber ? Number(params.teamNumber) : 4;
    const matchNumber = params.matchNumber ? Number(params.matchNumber) : 4;
    
    fetchAllMatches(teamNumber);
  }, [params.teamNumber, params.matchNumber]);
  const mapStartingPosition = (position: string | number | null): 0 | 50 | 100 | null => {
  if (position === 'Outpost' || position === 0 || position === '0') return 0;
  if (position === 'Tower' || position === 50 || position === '50') return 50;
  if (position === 'Depot' || position === 100 || position === '100') return 100;
  return null;
};
const matchComments = currentMatch?.match_comments || "No comments available";
const startingPosition = mapStartingPosition(currentMatch?.starting_position || null);
const totalFuelScored = (currentMatch?.auto_fuel_scored || 0) + (currentMatch?.tele_fuel_scored || 0);
const totalFuelPassed = (currentMatch?.auto_fuel_passed || 0) + (currentMatch?.tele_fuel_passed || 0);

  // const toggleDropdown = () => {
  //   setDropdownVisible((v) => !v);
  //   setSearchQuery("");
  // };

  // const handleSelect = async (item: string) => {
  //   setSelectedValue(item);
  //   setDropdownVisible(false);
  // };

  if (!fontLoaded || loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#0071BC" />
        <Text style={{ marginTop: 10 }}>Loading match data...</Text>
      </View>
    );
  }
  const totalFuelInteractions = totalFuelScored + totalFuelPassed;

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
    const attempted =
      currentMatch?.tele_climb_level1 ||
      currentMatch?.tele_climb_fail1;
    if (!attempted) return "none";
    const success = currentMatch?.tele_climb_level1;
    return success ? "success" : "fail";
  };

  // Get L1 Auto status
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
    const barWidth = 100;
    const chartHeight = 225;
    const chartPadding = { top: 10, right: 10, bottom: 15, left: 40 };

    const scored =
      (currentMatch?.auto_fuel_scored || 0) + (currentMatch?.tele_fuel_scored || 0);
    const passed =
      (currentMatch?.auto_fuel_passed || 0) + (currentMatch?.tele_fuel_passed || 0);

    const maxValue = Math.max(scored + passed, 10);
    const yAxisMax = Math.ceil(maxValue / 10) * 10 || 10;
    const yAxisStep = yAxisMax / 5;

    const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
    const x = 0;
    let currentY = chartHeight - chartPadding.bottom;
    const bars: JSX.Element[] = [];
    const computeQuickTagStats = (reports: MatchReport[]) => {
      const disabledCount = reports.filter(r => r.was_disabled).length;
      const noShowCount = reports.filter(r => r.was_no_show).length;
      const defenseCount = reports.filter(r => r.played_defense).length;
      const malfunctionCount = reports.filter(r => r.had_malfunction).length;
      return {disabledCount, noShowCount, defenseCount, malfunctionCount};
    }
    if (scored > 0) {
      const height = (scored / yAxisMax) * plotHeight;
      currentY -= height;
      const isTopSegment = passed === 0;

      if (isTopSegment) {
        bars.push(
          <React.Fragment key="scored">
            <Rect
              x={x+5}
              y={currentY + 8}
              width={barWidth}
              height={height - 8}
              fill="#FFA500"
            />
            <Rect
              x={x+5}
              y={currentY}
              width={barWidth}
              height={16}
              fill="#FFA500"
              rx={8}
              ry={8}
            />
          </React.Fragment>
        );
      } else {
        bars.push(
          <Rect
            key="scored"
            x={x+5}
            y={currentY}
            width={barWidth}
            height={height}
            fill="#FFA500"
          />
        );
      }
    }

    if (passed > 0) {
      const height = (passed / yAxisMax) * plotHeight;

      bars.push(
        <React.Fragment key="passed">
          <Rect
            x={x+5}
            y={currentY - height + 8}
            width={barWidth}
            height={height - 8}
            fill="#FFD700"
          />
          <Rect
            x={x+5}
            y={currentY - height}
            width={barWidth}
            height={16}
            fill="#FFD700"
            rx={8}
            ry={8}
          />
        </React.Fragment>
      );

      currentY -= height;
    }

    return (
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: chartPadding.left, height: chartHeight }}>
          <Svg width={chartPadding.left} height={chartHeight}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const value = yAxisMax - i * yAxisStep;
              const y =
                chartPadding.top +
                (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;

              return (
                <SvgText
                  key={i}
                  x={chartPadding.left - 20}
                  y={y + 15}
                  fontSize="12"
                  fill="#000"
                  textAnchor="end"
                >
                  {Math.round(value)}
                </SvgText>
              );
            })}
          </Svg>
        </View>

        <View style={styles.chartContainer}>
          <Svg width={barWidth + chartPadding.right} height={chartHeight}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const y =
                chartPadding.top +
                (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;

              return (
                <Line
                  key={i}
                  x1={0}
                  y1={y}
                  x2={barWidth + chartPadding.right}
                  y2={y}
                  stroke="#e0e0e0"
                  strokeWidth="1"
                />
              );
            })}

            {bars}
          </Svg>
        </View>
      </View>
    );
  };

  const ClimbRow = ({
    status,
  }: {
    status: "success" | "fail" | "none";
  }) => (
    <View style={styles.climbRow}>
      <Pressable
        disabled
        style={[
          styles.climbChoiceButton,
          styles.climbSuccessButton,
          status === "success" && styles.climbChoiceSelected,
          //status === "none" && styles.climbFailButton,
          status === "none" && styles.climbNone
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
          //status === "none" && styles.climbFailButton,
          status === "none" && styles.climbNone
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
        <View style={{ flexDirection: 'row', alignItems: 'center'}}>
          <Text style={styles.teamnumber}>{currentMatch?.team_number}</Text>
          <Text style={styles.title}>MATCH DATA</Text>
        </View>
        <Text style={styles.miniSubtitle}>Match Number: {currentMatch?.match_number}</Text>

        {/* <View style={{ position: "relative" }}>
          <TouchableOpacity style={styles.dropdownButton} onPress={toggleDropdown}>
          <View style={styles.dropdownContent}>
            <Text style={styles.dropdownButtonText}>
              {selectedMatchNumber ? `Match ${selectedMatchNumber}` : "Select Match"}
            </Text>
            <Text style={styles.dropdownArrow}>{isDropdownVisible ? "∧" : "∨"}</Text>
          </View>
        </TouchableOpacity> */}
        
{/* 
        {isDropdownVisible && (
          <View style={styles.dropdownContainer}>
            <TextInput
              style={inputStyles.searchInput}
              placeholder="Search match number..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              keyboardType="numeric"
            />
            <FlatList
              data={allMatches.filter(m => m.match_number.toString().includes(searchQuery))}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.option}
                  onPress={() => {
                    setCurrentMatch(item);
                    setSelectedMatchNumber(item.match_number);
                    setDropdownVisible(false);
                  }}
                >
                  <Text style={styles.optionText}>Match {item.match_number}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={() => (
                <Text style={styles.noResultsText}>No matches found</Text>
              )}
            />
          </View>
        )} */}
        {/* </View> */}

        <Text style={styles.subtitle}>Fuel</Text>
        <View style={styles.line}></View>
        <View style={styles.fuelRow}>
          <FuelBarChart />

          <View style={styles.fuelStats}>
            <Text style={styles.fuelTotalText}>Total - {totalFuelInteractions}</Text>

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
            <Image
              source={require("@/assets/images/Climb.png")}
              style={styles.ladderImageSmall}
            />
          </View>
          <View style={styles.climbPanelRight}>
            <ClimbRow status={l3Status} />
            <ClimbRow status={l2Status} />
            <ClimbRow status={l1Status} />
          </View>
        </View>

        {/* L1 Auto Section */}
        <View style={styles.l1AutoContainer}>
          <Text style={styles.fuelStatText}>Auto</Text>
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
        const noTags = !currentMatch?.was_disabled && !currentMatch?.played_defense && !currentMatch?.was_no_show && !currentMatch?.had_malfunction;
        
        return (
          <View style={styles.quickTagsContainer}>
            <View style={styles.column}>
              <View style={[
                styles.quickTagBox,
                noTags && styles.quickTagBoxGray,
                currentMatch?.was_disabled && styles.quickTagBoxDarkBlue,
              ]}>           
                <Text style={styles.quickTagText}>Disabled</Text>
              </View>
              <View style={[
                styles.quickTagBox,
                noTags && styles.quickTagBoxGray,
                currentMatch?.played_defense && styles.quickTagBoxDarkBlue,
              ]}>           
                <Text style={styles.quickTagText}>Defense</Text>
              </View>
            </View>
            <View style={styles.column}>
              <View style={[
                styles.quickTagBox,
                noTags && styles.quickTagBoxGray,
                currentMatch?.was_no_show && styles.quickTagBoxDarkBlue,
              ]}>           
                <Text style={styles.quickTagText}>No Show</Text>
              </View>
              <View style={[
                styles.quickTagBox,
                noTags && styles.quickTagBoxGray,
                currentMatch?.had_malfunction && styles.quickTagBoxDarkBlue,
              ]}>           
                <Text style={styles.quickTagText}>Malfunction</Text>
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

        <Text style={styles.subtitle}>Comments</Text>
        <View style={styles.line}></View>
          <View style={styles.commentCard}>
          <Text style={styles.commentText}>{matchComments}</Text>
          {matchComments !== "No comments available" && currentMatch?.submitter_username && (
            <Text style={styles.commentSubmitter}>
              - {currentMatch.submitter_username}, {new Date(currentMatch.submitted_at || "").toLocaleDateString()}
            </Text>
          )}
        </View>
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
    fontSize: 30,
    textAlign: "left",
    color: "#000000",
    marginBottom: 12,
  },
  fuelStatLine: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10,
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
  climbLevelLabel: {
    width: 28,
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#000",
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
    fontFamily: "InterBold",
    fontSize: 16,
    backgroundColor: "#BDBDBD",
  },
  climbChoiceText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#F5FAFA",
  },

  // L1 Auto styles
  l1AutoContainer: {
    width: '100%',
    marginBottom: 16,
  },
  l1AutoLabel: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#000",
    marginBottom: 8,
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
    marginBottom: "5%",
    borderRadius: 5,
  },

  input: {
    width: "100%",
    height: 45,
    borderColor: "gray",
    borderWidth: 1,
    marginLeft: 6,
    textAlign: "left",
    marginBottom: 10,
    marginTop: 3,
    borderRadius: 8,
  },
  quickTagBoxGray: {
    backgroundColor: "#BDBDBD",
  },
  commentCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
  },
  commentText: {
    fontFamily: 'Inter',
    fontSize: 18,
    color: '#000',
    lineHeight: 20,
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
    rowGap: '1%',
  },
   quickTagBox: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0071BC",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxDarkBlue: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#041347",
    borderRadius: 10,
    marginBottom: 5,
  },
   quickTagText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#F5FAFA",
  },
  commentSubmitter: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#666',
  },
});

export default matchData;