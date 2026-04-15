import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  ScrollView,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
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
  const params = useLocalSearchParams();

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [, setMatchReports] = useState<MatchReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setTeamNumber] = useState<number>(0);
  const [, setAllMatches] = useState<MatchReport[]>([]);
  const [currentMatch, setCurrentMatch] = useState<MatchReport | null>(null);
  const [, setSelectedMatchNumber] = useState<number | null>(null);
  const [, setTeamComments] = useState<MatchReport[]>([]);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [regional, setRegional] = useState<string>('');
  const [tagDisabled, setTagDisabled] = useState<boolean>(false);
  const [tagNoShow, setTagNoShow] = useState<boolean>(false);
  const [tagDefense, setTagDefense] = useState<boolean>(false);
  const [tagMalfunction, setTagMalfunction] = useState<boolean>(false);
  const [isEditingTags, setIsEditingTags] = useState(false);
  const [isSavingTags, setIsSavingTags] = useState(false);

  useEffect(() => {
  const loadRegional = async () => {
    const cache = await AppCache.getData();
    if (cache?.regional) setRegional(cache.regional);
  };
  loadRegional();
}, []);



  const fetchAllMatches = useCallback(async (teamNum: number, regionalCode: string) => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('match_reports')
        .select('*')
        .eq('team_number', teamNum)
        .eq('regional_code', regional)
        .order('match_number', { ascending: true });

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
      
      const commentsData = data.filter(match => 
        match.match_comments && match.match_comments.trim() !== ''
      );
      setTeamComments(commentsData);
      
      const initialMatchNumber = params.matchNumber ? Number(params.matchNumber) : data[0].match_number;
      const initialMatch = data.find(m => m.match_number === initialMatchNumber) || data[0];
      
      setCurrentMatch(initialMatch);
      setTagDisabled(initialMatch?.was_disabled || false);
      setTagNoShow(initialMatch?.was_no_show || false);
      setTagDefense(initialMatch?.played_defense || false);
      setTagMalfunction(initialMatch?.had_malfunction || false);
      setSelectedMatchNumber(initialMatch.match_number);
      setLoading(false);
      
    } catch (err) {
      console.error('Failed to fetch matches:', err);
      setErrorMessage('Failed to load match data: ' + (err instanceof Error ? err.message : 'Unknown error'));
      setShowError(true);
      setLoading(false);
    }
  }, [regional, params.matchNumber]);

  useEffect(() => {
  const teamNum = params.team ? Number(params.team) : 0;
  setTeamNumber(teamNum);

  if (teamNum > 0 && regional) {
    fetchAllMatches(teamNum, regional);
  } else {
    setLoading(false);
  }
}, [params.team, params.matchNumber, fetchAllMatches, regional]);

  const toggleQuickTag = useCallback(async (tagType: 'disabled' | 'noshow' | 'defense' | 'malfunction') => {
    if (!currentMatch || !isEditingTags) return;
    setIsSavingTags(true);

    try {
      const updateData: any = {};
      let newValue: boolean;

      if (tagType === 'disabled') {
        newValue = !tagDisabled;
        updateData.was_disabled = newValue;
        setTagDisabled(newValue);
      } else if (tagType === 'noshow') {
        newValue = !tagNoShow;
        updateData.was_no_show = newValue;
        setTagNoShow(newValue);
      } else if (tagType === 'defense') {
        newValue = !tagDefense;
        updateData.played_defense = newValue;
        setTagDefense(newValue);
      } else if (tagType === 'malfunction') {
        newValue = !tagMalfunction;
        updateData.had_malfunction = newValue;
        setTagMalfunction(newValue);
      }

      const { error } = await supabase
        .from('match_reports')
        .update(updateData)
        .eq('id', currentMatch.id);

      if (error) {
        console.error(`Error updating ${tagType}:`, error);
        setErrorMessage(`Failed to update ${tagType}`);
        setShowError(true);
        // Revert the change
        if (tagType === 'disabled') setTagDisabled(!tagDisabled);
        else if (tagType === 'noshow') setTagNoShow(!tagNoShow);
        else if (tagType === 'defense') setTagDefense(!tagDefense);
        else if (tagType === 'malfunction') setTagMalfunction(!tagMalfunction);
      }
    } catch (err) {
      console.error(`Error toggling ${tagType}:`, err);
      setErrorMessage(`Error updating ${tagType}`);
      setShowError(true);
    } finally {
      setIsSavingTags(false);
    }
  }, [currentMatch, tagDisabled, tagNoShow, tagDefense, tagMalfunction, isEditingTags]);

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

  
  const autoScored = currentMatch?.auto_fuel_scored || 0;
  const teleScored = currentMatch?.tele_fuel_scored || 0;
  const autoPassed = currentMatch?.auto_fuel_passed || 0;
  const telePassed = currentMatch?.tele_fuel_passed || 0;

  const maxValue = autoScored + teleScored + autoPassed + telePassed;
  const yAxisMax = Math.ceil(maxValue / 10) * 10 || 10;
  const yAxisStep = yAxisMax / 5;

  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const x = 8;
  let currentY = chartHeight - chartPadding.bottom;
  const bars: JSX.Element[] = [];

  
  if (teleScored > 0) {
    const height = (teleScored / yAxisMax) * plotHeight;
    currentY -= height;
    const isTopSegment = autoScored === 0 && telePassed === 0 && autoPassed === 0;

    if (isTopSegment) {
      const roundRadius = Math.min(8, height * 0.5);
      const capHeight = roundRadius * 2;
      
      bars.push(
        <React.Fragment key="tele-scored">
          <Rect x={x} y={currentY + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFA500" />
          <Rect x={x} y={currentY} width={barWidth} height={capHeight} fill="#FFA500" rx={roundRadius} ry={roundRadius} />
        </React.Fragment>
      );
    } else {
      bars.push(
        <Rect key="tele-scored" x={x} y={currentY} width={barWidth} height={height} fill="#FFA500" />
      );
    }
  }

  
  if (autoScored > 0) {
    const height = (autoScored / yAxisMax) * plotHeight;
    currentY -= height;
    const isTopSegment = telePassed === 0 && autoPassed === 0;

    if (isTopSegment) {
      const roundRadius = Math.min(8, height * 0.5);
      const capHeight = roundRadius * 2;
      
      bars.push(
        <React.Fragment key="auto-scored">
          <Rect x={x} y={currentY + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFB84D" />
          <Rect x={x} y={currentY} width={barWidth} height={capHeight} fill="#FFB84D" rx={roundRadius} ry={roundRadius} />
        </React.Fragment>
      );
    } else {
      bars.push(
        <Rect key="auto-scored" x={x} y={currentY} width={barWidth} height={height} fill="#FFB84D" />
      );
    }
  }
  
  if (telePassed > 0) {
    const height = (telePassed / yAxisMax) * plotHeight;
    currentY -= height;
    const isTopSegment = autoPassed === 0;

    if (isTopSegment) {
      const roundRadius = Math.min(8, height * 0.5);
      const capHeight = roundRadius * 2;
      
      bars.push(
        <React.Fragment key="tele-passed">
          <Rect x={x} y={currentY + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFD700" />
          <Rect x={x} y={currentY} width={barWidth} height={capHeight} fill="#FFD700" rx={roundRadius} ry={roundRadius} />
        </React.Fragment>
      );
    } else {
      bars.push(
        <Rect key="tele-passed" x={x} y={currentY} width={barWidth} height={height} fill="#FFD700" />
      );
    }
  }

  
  if (autoPassed > 0) {
    const height = (autoPassed / yAxisMax) * plotHeight;
    
    const roundRadius = Math.min(8, height * 0.5);
    const capHeight = roundRadius * 2;
    
    bars.push(
      <React.Fragment key="auto-passed">
        <Rect x={x} y={currentY - height + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFE699" />
        <Rect x={x} y={currentY - height} width={barWidth} height={capHeight} fill="#FFE699" rx={roundRadius} ry={roundRadius} />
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
              <SvgText key={i} x={chartPadding.left - 15} y={y + 5} fontSize="12" fill="#000" textAnchor="end">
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0 }}>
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
              <View style={[styles.fuelDot, { backgroundColor: "#FFE699" }]} />
                <Text style={styles.fuelStatText}>Auto Passed: {currentMatch?.auto_fuel_passed || 0}</Text>
              </View>
            
            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFD700" }]} />
                <Text style={styles.fuelStatText}>Tele Passed: {currentMatch?.tele_fuel_passed || 0}</Text>
              </View>
            
            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFB84D" }]} />
                <Text style={styles.fuelStatText}>Auto Scored: {currentMatch?.auto_fuel_scored || 0}</Text>
              </View>
            
            <View style={styles.fuelStatLine}>
              <View style={[styles.fuelDot, { backgroundColor: "#FFA500" }]} />
                <Text style={styles.fuelStatText}>Tele Scored: {currentMatch?.tele_fuel_scored || 0}</Text>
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

        <Text style={styles.subtitle}>Auto L1</Text>
        <View style={styles.line}></View>
        <View style={styles.l1AutoPanel}>
          <View style={styles.l1AutoPanelRight}>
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

        <Text style={styles.subtitle}>Driver Rating</Text>
        <View style={styles.line}></View>
        <View style={styles.driverRatingRow}>
          {[1, 2, 3, 4, 5].map((rating) => (
            <Pressable
              key={rating}
              disabled
              style={[
                styles.driverRatingButton,
                currentMatch?.driver_rating === rating
                  ? styles.driverRatingButtonActive
                  : styles.driverRatingButtonInactive,
              ]}
            >
              <Text style={styles.driverRatingButtonText}>{rating}</Text>
            </Pressable>
          ))}
        </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.subtitle}>Quick Tags</Text>
              <TouchableOpacity
                onPress={() => {
                  if (isEditingTags) {
                    setIsEditingTags(false);
                  } else {
                    setIsEditingTags(true);
                  }
                }}
                style={styles.editButton}
              >
                <Image
                  source={require("../../../../assets/images/editpencil4x.png")}
                  style={styles.editButtonImage}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.line}></View>
            {(() => {
              const allZero = !tagDisabled && !tagNoShow && !tagDefense && !tagMalfunction;

              const getTagStyle = (isActive: boolean) => {
                if (allZero) {
                  return styles.quickTagBoxGray;
                }
                return isActive ? styles.quickTagBoxNavyBlue : styles.quickTagBoxDarkBlue;
              };

              return (
                <>
                <View style={styles.quickTagsContainer}>
                  <View style={styles.column}>
                    <Pressable
                      onPress={() => toggleQuickTag('disabled')}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tagDisabled)}
                    >
                      <Text style={styles.quickTagText}>Disabled</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => toggleQuickTag('defense')}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tagDefense)}
                    >
                      <Text style={styles.quickTagText}>Defense</Text>
                    </Pressable>
                  </View>
                  <View style={styles.column}>
                    <Pressable
                      onPress={() => toggleQuickTag('noshow')}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tagNoShow)}
                    >
                      <Text style={styles.quickTagText}>No Show</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => toggleQuickTag('malfunction')}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tagMalfunction)}
                    >
                      <Text style={styles.quickTagText}>Malfunction</Text>
                    </Pressable>
                  </View>
                </View>
                {isEditingTags && (
                <View style={styles.editButtonsContainer}>
                  <TouchableOpacity
                    style={styles.cancelEditButton}
                    onPress={() => {
                      setIsEditingTags(false);
                    }}
                    disabled={isSavingTags}
                  >
                    <Text style={styles.cancelEditButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveEditButton, isSavingTags && { opacity: 0.6 }]}
                    onPress={() => {
                      setIsEditingTags(false);
                    }}
                    disabled={isSavingTags}
                  >
                    <Text style={styles.saveEditButtonText}>
                      {isSavingTags ? 'Saving...' : 'Save Changes'}
                    </Text>
                  </TouchableOpacity>
                </View>
                )}
                </>
              );
            })()}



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
    color: "#000",
  },
  noResultsText: {
    textAlign: "center",
    padding: 15,
    fontSize: 16,
    color: "#BDBDBD",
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
    fontSize: 20,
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
    fontSize: 15,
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
  ladderImageSmall: {
    width: 80,
    height: 170,
    resizeMode: "contain",
  },
  climbPanelLeft: {
    width: 90,
    alignItems: "center",
    justifyContent: "flex-start",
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
    height: '8%',
    minHeight: 40,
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
    color: "#FFF",
  },
  l1AutoPanel: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 16,
  },
  l1AutoPanelLeft: {
    width: 90,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  l1AutoPanelRight: {
    flex: 1,
    justifyContent: "center",
  },
  l1IconSuccess: {
    opacity: 1,
    tintColor: "#0071BC",
  },
  l1IconFail: {
    opacity: 0.5,
    tintColor: "#D32F2F",
  },
  l1AutoContainer: {
    width: '100%',
    marginBottom: 16,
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
  },
  driverRatingButtonInactive: {
  backgroundColor: "#0071BC",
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
    color: "#FFF",
    fontSize: 14,
  },
  driverRatingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 10,
  },
  driverRatingButton: {
    flex: 1,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  driverRatingButtonActive: {
    backgroundColor: "#041347",
  },
  driverRatingButtonText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#FFF",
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
    color: "#FFF",
    fontSize: 16,
  },
  ratingButtonTextActive: {
    color: "#FFF",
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
    borderColor: '#BDBDBD',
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
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'transparent',
    marginLeft: 10,
    marginRight: 10,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonImage: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },
  editButtonsContainer: {
    flexDirection: 'row',
    gap: '4%',
    marginVertical: '6%',
  },
  saveEditButton: {
    flex: 1,
    height: 35,
    backgroundColor: '#00BCF0',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveEditButtonText: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#fff',
  },
  cancelEditButton: {
    flex: 1,
    height: 35,
    backgroundColor: '#BDBDBD',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelEditButtonText: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#fff',
  },
});

export default MatchData;