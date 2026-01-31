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

type MatchData = {
  teamNumber: number;
  matchNumber: number;

  auto_starting_position: 0 | 50 | 100 | null;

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

  driverRating: 1 | 2 | 3 | 4 | 5 | null;
};

const matchData = () => {
  const router = useRouter();
  const params = useLocalSearchParams();

  const screenWidth = Dimensions.get("window").width;
  const trackWidth = screenWidth * 0.8;

  const options = ["Qualification Matches"];

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [isDropdownVisible, setDropdownVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [match, setMatch] = useState<MatchData>({
    teamNumber: 99999,
    matchNumber: 80,

    auto_starting_position: 50,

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

    driverRating: 4,
  });

  const auto_starting_position = match.auto_starting_position;

  const driverRating = match.driverRating;
  const ratings: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

  // Fetch match data from Supabase
  const fetchMatchData = async (teamNumber: number, matchNumber: number) => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('team_number', teamNumber)
        .eq('match_number', matchNumber)
        .eq('report_type', 'match');

      if (error) {
        console.error('Error fetching match data:', error);
        alert('Error loading match data: ' + error.message);
        return;
      }

      if (!data || data.length === 0) {
        alert('No match data found for Team ' + teamNumber + ', Match ' + matchNumber);
        return;
      }

      const matchData = data[0];

      if (matchData) {
        console.log('Fetched match data:', matchData);
        console.log('Auto starting position:', matchData.auto_starting_position);
        console.log('Type of starting position:', typeof matchData.auto_starting_position);
        
        setMatch({
          // Then in setMatch:
          auto_starting_position: mapStartingPosition(matchData.auto_starting_position),
          teamNumber: matchData.team_number,
          matchNumber: matchData.match_number,
           auto_fuel_scored: matchData.auto_fuel_scored || 0,
          // ... rest
          auto_fuel_passed: matchData.auto_fuel_passed || 0,
          tele_fuel_scored: matchData.tele_fuel_scored || 0,
          tele_fuel_passed: matchData.tele_fuel_passed || 0,
          auto_climb_level1: matchData.auto_climb_level1 || false,
          auto_climb_fail: matchData.auto_climb_fail || false,
          tele_climb_level1: matchData.tele_climb_level1 || false,
          tele_climb_level2: matchData.tele_climb_level2 || false,
          tele_climb_level3: matchData.tele_climb_level3 || false,
          tele_climb_fail1: matchData.tele_climb_fail1 || false,
          tele_climb_fail2: matchData.tele_climb_fail2 || false,
          tele_climb_fail3: matchData.tele_climb_fail3 || false,
          driverRating: matchData.driver_rating,
        });
      }
    } catch (err) {
      console.error('Failed to fetch match data:', err);
      alert('Failed to load match data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const teamNumber = params.teamNumber ? Number(params.teamNumber) : 4;
    const matchNumber = params.matchNumber ? Number(params.matchNumber) : 4;
    
    fetchMatchData(teamNumber, matchNumber);
  }, [params.teamNumber, params.matchNumber]);
  const mapStartingPosition = (position: string | number | null): 0 | 50 | 100 | null => {
  if (position === 'Outpost' || position === 0 || position === '0') return 0;
  if (position === 'Tower' || position === 50 || position === '50') return 50;
  if (position === 'Depot' || position === 100 || position === '100') return 100;
  return null;
};

  const toggleDropdown = () => {
    setDropdownVisible((v) => !v);
    setSearchQuery("");
  };

  const handleSelect = async (item: string) => {
    setSelectedValue(item);
    setDropdownVisible(false);
  };

  if (!fontLoaded || loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#0071BC" />
        <Text style={{ marginTop: 10 }}>Loading match data...</Text>
      </View>
    );
  }

  const totalFuelScored =
    (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0);
  const totalFuelPassed =
    (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0);
  const totalFuelInteractions = totalFuelScored + totalFuelPassed;

  const getClimbStatus = (level: 1 | 2 | 3) => {
    if (level === 3) {
      const attempted = match.tele_climb_level3 || match.tele_climb_fail3;
      if (!attempted) return "none";
      return match.tele_climb_level3 ? "success" : "fail";
    }
    if (level === 2) {
      const attempted = match.tele_climb_level2 || match.tele_climb_fail2;
      if (!attempted) return "none";
      return match.tele_climb_level2 ? "success" : "fail";
    }
    const attempted =
      match.tele_climb_level1 ||
      match.tele_climb_fail1;
    if (!attempted) return "none";
    const success = match.tele_climb_level1;
    return success ? "success" : "fail";
  };

  // Get L1 Auto status
  const getL1AutoStatus = () => {
    const attempted = match.auto_climb_level1 || match.auto_climb_fail;
    if (!attempted) return "none";
    return match.auto_climb_level1 ? "success" : "fail";
  };

  const l3Status = getClimbStatus(3);
  const l2Status = getClimbStatus(2);
  const l1Status = getClimbStatus(1);
  const l1AutoStatus = getL1AutoStatus();

  const FuelBarChart = () => {
    const barWidth = 100;
    const chartHeight = 350;
    const chartPadding = { top: 20, right: 20, bottom: 40, left: 40 };

    const scored =
      (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0);
    const passed =
      (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0);

    const maxValue = Math.max(scored + passed, 10);
    const yAxisMax = Math.ceil(maxValue / 10) * 10 || 10;
    const yAxisStep = yAxisMax / 5;

    const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
    const x = 0;
    let currentY = chartHeight - chartPadding.bottom;
    const bars: JSX.Element[] = [];

    if (scored > 0) {
      const height = (scored / yAxisMax) * plotHeight;
      currentY -= height;
      const isTopSegment = passed === 0;

      if (isTopSegment) {
        bars.push(
          <React.Fragment key="scored">
            <Rect
              x={x}
              y={currentY + 8}
              width={barWidth}
              height={height - 8}
              fill="#FFA500"
            />
            <Rect
              x={x}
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
            x={x}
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
            x={x}
            y={currentY - height + 8}
            width={barWidth}
            height={height - 8}
            fill="#FFD700"
          />
          <Rect
            x={x}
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
                  y={y + 5}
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
    label,
    status,
  }: {
    label: "L3" | "L2" | "L1";
    status: "success" | "fail" | "none";
  }) => (
    <View style={styles.climbRow}>
      <Text style={styles.climbLevelLabel}>{label}</Text>
      <Pressable
        disabled
        style={[
          styles.climbChoiceButton,
          styles.climbSuccessButton,
          status === "success" && styles.climbChoiceSelected,
          status === "none" && styles.climbFailButton,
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
          status === "none" && styles.climbFailButton,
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
          <Text style={styles.teamnumber}>{match.teamNumber}</Text>
          <Text style={styles.title}>MATCH DATA</Text>
        </View>
        <Text style={styles.miniSubtitle}>Match Number: {match.matchNumber}</Text>

        <View style={{ position: "relative" }}>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={toggleDropdown}
          >
            <View style={styles.dropdownContent}>
              <Text style={styles.dropdownButtonText}>
                {selectedValue || "Select Competition"}
              </Text>
              <Text style={styles.dropdownArrow}>
                {isDropdownVisible ? "∧" : "∨"}
              </Text>
            </View>
          </TouchableOpacity>

          {isDropdownVisible && (
            <View style={styles.dropdownContainer}>
              <TextInput
                style={inputStyles.searchInput}
                placeholder="Search..."
                value={searchQuery}
                onChangeText={(text: string) => setSearchQuery(text)}
              />
              <FlatList
                data={options.filter((option) =>
                  option.toLowerCase().includes(searchQuery.toLowerCase())
                )}
                keyExtractor={(item: string, index: number) => index.toString()}
                renderItem={({ item }: { item: string }) => (
                  <TouchableOpacity
                    style={styles.option}
                    onPress={async () => {
                      await handleSelect(item);
                    }}
                  >
                    <Text style={styles.optionText}>{item}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={() => (
                  <Text style={styles.noResultsText}>No results found</Text>
                )}
              />
            </View>
          )}
        </View>

        <Text style={styles.subtitle}>Fuel</Text>
        <View style={styles.line}></View>
        <View style={styles.fuelRow}>
          <FuelBarChart />

          <View style={styles.fuelStats}>
            <Text style={styles.fuelTotalText}>Total Fuel: {totalFuelInteractions}</Text>

            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFA500" }]} />
              <Text style={styles.fuelStatText}>Fuel Scored: {totalFuelScored}</Text>
            </View>

            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFD700" }]} />
              <Text style={styles.fuelStatText}>Fuel Passed: {totalFuelPassed}</Text>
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
            <ClimbRow label="L3" status={l3Status} />
            <ClimbRow label="L2" status={l2Status} />
            <ClimbRow label="L1" status={l1Status} />
          </View>
        </View>

        {/* L1 Auto Section */}
        <View style={styles.l1AutoContainer}>
          <Text style={styles.l1AutoLabel}>Auto</Text>
          <View style={styles.l1AutoButtonRow}>
            <Pressable
              disabled
              style={[
                styles.l1AutoButton,
                styles.climbSuccessButton,
                l1AutoStatus === "success" && styles.climbChoiceSelected,
                l1AutoStatus === "none" && { opacity: 0.5 },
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
                l1AutoStatus === "none" && styles.climbFailButton,
              ]}
            >
              <Text style={styles.climbChoiceText}>Fail</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.subtitle}>Starting Position</Text>
        <View style={styles.buttonRow}>
          <Pressable
            disabled
            style={[
              styles.positionButton,
              match.auto_starting_position === 0 && styles.selectedPositionButton,
              styles.disabledPositionButton,
            ]}
          >
            <Text style={styles.positionButtonText}>Outpost</Text>
          </Pressable>

          <Pressable
            disabled
            style={[
              styles.positionButton,
              match.auto_starting_position === 50 && styles.selectedPositionButton,
              styles.disabledPositionButton,
            ]}
          >
            <Text style={styles.positionButtonText}>Tower</Text>
          </Pressable>

          <Pressable
            disabled
            style={[
              styles.positionButton,
              match.auto_starting_position === 100 && styles.selectedPositionButton,
              styles.disabledPositionButton,
            ]}
          >
            <Text style={styles.positionButtonText}>Depot</Text>
          </Pressable>
        </View>

        <Text style={styles.subtitle}>Driver Rating</Text>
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
        <View style={inputStyles.input} />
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
    fontFamily: "InterBold",
    fontSize: 20,
    color: "#000",
    justifyContent: "center",
    marginTop: 10,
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
    marginBottom: 8,
  },
  fuelDot: {
    width: 15,
    height: 15,
    borderRadius: 10,
    marginRight: 10,
  },
  fuelStatText: {
    fontFamily: "InterBold",
    fontSize: 18,
    textAlign: "left",
    color: "#000000",
    padding: 0,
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
});

export default matchData;