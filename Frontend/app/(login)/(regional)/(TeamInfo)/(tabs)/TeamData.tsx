import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  ScrollView,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Pressable,
  Dimensions,
  RefreshControl,
} from "react-native";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { useFonts } from "expo-font";
import BackButton from "@/app/backButton";
import { supabase } from "@/lib/supabase";
import Svg, { Rect, Text as SvgText, Line } from "react-native-svg";
import AppCache from "@/data/cache";
import { tbaService } from "@/data/tbaService";

interface MatchReport {
  id: number;
  submitter_username: string;
  submitted_at: string;
  report_type: "match";
  team_number: number;
  regional_code: string;
  match_number: number;
  starting_position: string;
  auto_fuel_scored: number;
  auto_fuel_passed: number;
  auto_climb_level1: boolean;
  auto_climb_fail: boolean;
  tele_fuel_scored: number;
  tele_fuel_passed: number;
  tele_climb_level1: boolean;
  tele_climb_level2: boolean;
  tele_climb_level3: boolean;
  tele_climb_fail1: boolean;
  tele_climb_fail2: boolean;
  tele_climb_fail3: boolean;
  driver_rating: number;
  was_disabled: boolean;
  was_no_show: boolean;
  played_defense: boolean;
  had_malfunction: boolean;
  match_comments: string;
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
  starting_position: string | null;
}

const TeamData = () => {
  const router = useRouter();
  const { team } = useGlobalSearchParams<{ team: string }>();

  const [matchReports, setMatchReports] = useState<MatchReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teamStats, setTeamStats] = useState<Team | null>(null);
  const [teamComments, setTeamComments] = useState<MatchReport[]>([]);
  const [regional, setRegional] = useState<string>("");
  const [teamNickname, setTeamNickname] = useState<string>("");
  const screenWidth = Dimensions.get("window").width;

  const [allMatchReports, setAllMatchReports] = useState<MatchReport[]>([]);
  const [allianceTeamsByMatch, setAllianceTeamsByMatch] = useState<
    Record<number, number[]>
  >({});
  const [eventOPRs, setEventOPRs] = useState<Record<string, number>>({});

  const [activeLegend, setActiveLegend] = useState<boolean[]>([
    true,
    true,
    true,
    true,
    true,
    true,
  ]);

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const fetchTeamNickname = useCallback(async (teamNum: number) => {
    try {
      const teamData = await tbaService.getTeam(teamNum);
      setTeamNickname(teamData.nickname);
    } catch (fetchError) {
      console.error("Error fetching team nickname:", fetchError);
      setTeamNickname("");
    }
  }, []);

  const calculateTeamStats = (reports: MatchReport[]) => {
    if (reports.length > 0) {
      const totalFuelScored = reports.reduce(
        (acc, match) =>
          acc + (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0),
        0
      );

      const totalFuelPassed = reports.reduce(
        (acc, match) =>
          acc + (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0),
        0
      );

      const avgFuelScored = totalFuelScored / reports.length;
      const avgFuelPassed = totalFuelPassed / reports.length;

      setTeamStats({
        avg_total_fuel_scored: avgFuelScored,
        avg_total_fuel_passed: avgFuelPassed,
      } as Team);
    } else {
      setTeamStats(null);
    }
  };

  const loadMatchData = useCallback(async (regionalOverride?: string) => {
    const regionalToUse = regionalOverride ?? regional;
    setLoading(true);
    setError(null);

    try {
      const { data, error: supabaseError } = await supabase
        .from("match_reports")
        .select("*")
        .eq("team_number", Number(team))
        .eq("regional_code", regionalToUse)
        .order("match_number", { ascending: true });

      if (supabaseError) {
        console.error("Error loading match reports:", supabaseError);
        setError("Failed to load match data");
        return;
      }

      if (data && data.length > 0) {
        setMatchReports(data);
        calculateTeamStats(data);

        const withComments = data.filter(
          (match) => match.match_comments && match.match_comments.trim() !== ""
        );
        setTeamComments(withComments);
      } else {
        setError("No match data found for this team");
        setTeamStats(null);
        setTeamComments([]);
      }
    } catch (err) {
      console.error("Error:", err);
      setError("An unexpected error occurred");
      setTeamStats(null);
      setTeamComments([]);
    } finally {
      setLoading(false);
    }
  }, [team, regional]);

  useEffect(() => {
    const loadRegional = async () => {
      const cache = await AppCache.getData();
      if (cache?.regional) {
        setRegional(cache.regional);
      }
    };

    loadRegional();
  }, []);

  const onRefresh = useCallback(async () => {
  setRefreshing(true);
  try {
    const cache = await AppCache.getData();
    const currentRegional = cache?.regional ?? regional;
      if(cache?.regional) {
        setRegional(cache.regional);
      }
    await Promise.allSettled([
      fetchTeamNickname(Number(team)),
      loadMatchData(currentRegional),
    ])
  } finally {
    setRefreshing(false);
  }
}, [team, regional, fetchTeamNickname, loadMatchData])

  useEffect(() => {
    if (team && regional) {
      loadMatchData();
    }
  }, [team, regional, loadMatchData]);

  useEffect(() => {
    if (team) {
      fetchTeamNickname(Number(team));
    }
  }, [team, fetchTeamNickname]);

  useEffect(() => {
    const fetchAllMatchReports = async () => {
      const { data, error: supabaseError } = await supabase
        .from("match_reports")
        .select("*")
        .eq("report_type", "match")
        .eq("regional_code", regional);

      if (supabaseError) {
        console.error(supabaseError);
      } else {
        setAllMatchReports(data || []);
      }
    };

    if (regional) {
      fetchAllMatchReports();
    }
  }, [regional]);

  useEffect(() => {
    const fetchAllianceAndOPRs = async () => {
      if (!regional || !team || matchReports.length === 0) return;

      try {
        const [matches, oprData] = await Promise.all([
          tbaService.getEventMatches(regional),
          tbaService.getEventOPRs(regional),
        ]);

        const teamKey = `frc${team}`;
        const newAllianceTeamsByMatch: Record<number, number[]> = {};

        matchReports.forEach((matchReport) => {
          const tbaMatch = matches.find(
            (m) =>
              m.comp_level === "qm" &&
              m.match_number === matchReport.match_number
          );

          if (!tbaMatch) return;

          const isRed = tbaMatch.alliances.red.team_keys.includes(teamKey);
          const allianceKey = isRed ? "red" : "blue";

          newAllianceTeamsByMatch[matchReport.match_number] =
            tbaMatch.alliances[allianceKey].team_keys.map((k) =>
              Number(k.replace("frc", ""))
            );
        });

        setAllianceTeamsByMatch(newAllianceTeamsByMatch);
        setEventOPRs(oprData?.oprs || {});
      } catch (fetchError) {
        console.error("Error fetching alliance teams / OPRs:", fetchError);
        setAllianceTeamsByMatch({});
        setEventOPRs({});
      }
    };

    fetchAllianceAndOPRs();
  }, [regional, team, matchReports]);

  const computeClimbStats = (reports: MatchReport[]) => {
    const totalMatches = reports.length || 1;

    const successes = {
      l3: reports.filter((r) => !!r.tele_climb_level3).length,
      l2: reports.filter((r) => !!r.tele_climb_level2).length,
      l1: reports.filter((r) => !!r.tele_climb_level1).length,
    };

    const fails = {
      l3: reports.filter((r) => !!r.tele_climb_fail3).length,
      l2: reports.filter((r) => !!r.tele_climb_fail2).length,
      l1: reports.filter((r) => !!r.tele_climb_fail1).length,
    };

    const attempts = {
      l3: successes.l3 + fails.l3,
      l2: successes.l2 + fails.l2,
      l1: successes.l1 + fails.l1,
    };

    const accuracy = {
      l3: attempts.l3 ? Math.round((successes.l3 / attempts.l3) * 100) : null,
      l2: attempts.l2 ? Math.round((successes.l2 / attempts.l2) * 100) : null,
      l1: attempts.l1 ? Math.round((successes.l1 / attempts.l1) * 100) : null,
    };

    return { totalMatches, successes, attempts, accuracy };
  };

  const computeStartingPositionStats = (reports: MatchReport[]) => {
    const outpostCount = reports.filter((r) => r.starting_position === "outpost").length;
    const towerCount = reports.filter((r) => r.starting_position === "tower").length;
    const depotCount = reports.filter((r) => r.starting_position === "depot").length;

    return { outpostCount, towerCount, depotCount };
  };

  const computeQuickTagStats = (reports: MatchReport[]) => {
    const disabledCount = reports.filter((r) => r.was_disabled).length;
    const noShowCount = reports.filter((r) => r.was_no_show).length;
    const defenseCount = reports.filter((r) => r.played_defense).length;
    const malfunctionCount = reports.filter((r) => r.had_malfunction).length;

    return { disabledCount, noShowCount, defenseCount, malfunctionCount };
  };

  const avgDriverRating =
    matchReports.length > 0
      ? matchReports.reduce((sum, match) => sum + (match.driver_rating || 0), 0) /
        matchReports.length
      : 0;

  const toggleLegend = (index: number) => {
    const activeCount = activeLegend.filter((active) => active).length;
    if (activeCount === 1 && activeLegend[index]) return;

    const newActiveLegend = [...activeLegend];
    newActiveLegend[index] = !newActiveLegend[index];
    setActiveLegend(newActiveLegend);
  };

  if (!fontLoaded) {
    return (
      <View style={styles.container}>
        <Text>Loading fonts...</Text>
      </View>
    );
  }

  const legend = [
    { label: "Tele Scored", color: "#FFA500" },
    { label: "Auto Scored", color: "#FFB84D" },
    { label: "Tele Passed", color: "#FFD700" },
    { label: "Auto Passed", color: "#FFE699" },
    { label: "Climb Success", color: "#0071BC" },
    { label: "Climb Fail", color: "#4FB2F4" },
  ];

  const CustomBarChart = () => {
    const barWidth = 60;
    const barSpacing = 20;
    const chartHeight = 300;
    const chartPadding = { top: 20, right: 20, bottom: 40, left: 40 };
    const autoL1IconOffset = 70; // Adjust this pixel value to position icons above/below bars

    // Filter matches based on climb legend settings
    const filteredMatchReports = matchReports.filter((match) => {
      const hasAutoClimb = match.auto_climb_level1 || match.auto_climb_fail;
      const hasTeleClimb = match.tele_climb_level1 || match.tele_climb_level2 || match.tele_climb_level3 || match.tele_climb_fail1 || match.tele_climb_fail2 || match.tele_climb_fail3;
      const hasAnyClimb = hasAutoClimb || hasTeleClimb;

      if (!hasAnyClimb) return true; // Show matches with no climbs always

      const isClimbSuccess = 
        (match.auto_climb_level1) || 
        (match.tele_climb_level1 || match.tele_climb_level2 || match.tele_climb_level3);
      
      const isClimbFail = 
        (match.auto_climb_fail) || 
        (match.tele_climb_fail1 || match.tele_climb_fail2 || match.tele_climb_fail3);

      const showSuccess = activeLegend[4];
      const showFail = activeLegend[5];

      // If both are selected, show all matches
      if (showSuccess && showFail) return true;
      // If only success is selected, show successful climbs
      if (showSuccess && !showFail) return isClimbSuccess;
      // If only fail is selected, show failed climbs
      if (!showSuccess && showFail) return isClimbFail;
      // If neither selected, hide climbs
      return false;
    });

    const availableWidth =
      screenWidth - chartPadding.left - chartPadding.right - 50;
    const calculatedBarsWidth = filteredMatchReports.length * (barWidth + barSpacing);
    const barsWidth = Math.max(calculatedBarsWidth, availableWidth);
    const needsScroll = filteredMatchReports.length > 4;

    const maxValue = Math.max(
      ...filteredMatchReports.map((match) => {
        let total = 0;
        if (activeLegend[0]) total += match.tele_fuel_scored || 0;
        if (activeLegend[1]) total += match.auto_fuel_scored || 0;
        if (activeLegend[2]) total += match.tele_fuel_passed || 0;
        if (activeLegend[3]) total += match.auto_fuel_passed || 0;
        return total;
      }),
      1
    );

    const iconHeight = 60; 
    const yAxisMax = Math.ceil((maxValue + iconHeight) / 10) * 10; 
    const yAxisStep = yAxisMax / 5;

    const computeReportScore = (report: MatchReport) => {
      const fuel =
        (report.auto_fuel_scored || 0) + (report.tele_fuel_scored || 0);
      const autoClimb = report.auto_climb_level1 ? 15 : 0;
      const teleClimb1 = report.tele_climb_level1 ? 10 : 0;
      const teleClimb2 = report.tele_climb_level2 ? 20 : 0;
      const teleClimb3 = report.tele_climb_level3 ? 30 : 0;

      return fuel + autoClimb + teleClimb1 + teleClimb2 + teleClimb3;
    };

    const ChartContent = () => (
      <View
        style={{
          width: barsWidth + chartPadding.right,
          height: chartHeight + iconHeight,
          position: "relative",
        }}
      >
        <Svg
          width={barsWidth + chartPadding.right}
          height={chartHeight + iconHeight}
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const y =
              chartPadding.top +
              (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;

            return (
              <Line
                key={i}
                x1={0}
                y1={y}
                x2={barsWidth + chartPadding.right}
                y2={y}
                stroke="#e0e0e0"
                strokeWidth="1"
              />
            );
          })}

          {filteredMatchReports.map((match, index) => {
            const x = index * (barWidth + barSpacing);

            const autoScored = match.auto_fuel_scored || 0;
            const teleScored = match.tele_fuel_scored || 0;
            const autoPassed = match.auto_fuel_passed || 0;
            const telePassed = match.tele_fuel_passed || 0;

            let currentY = chartHeight - chartPadding.bottom;
            const bars: React.ReactNode[] = [];
            const plotHeight =
              chartHeight - chartPadding.top - chartPadding.bottom;

            if (activeLegend[0] && teleScored > 0) {
              const height = (teleScored / yAxisMax) * plotHeight;
              currentY -= height;

              const isTopSegment =
                (!activeLegend[1] || autoScored === 0) &&
                (!activeLegend[2] || telePassed === 0) &&
                (!activeLegend[3] || autoPassed === 0);

              if (isTopSegment) {
                const roundRadius = Math.min(8, height * 0.5);
                const capHeight = roundRadius * 2;

                bars.push(
                  <React.Fragment key={`tele-scored-${index}`}>
                    <Rect
                      x={x}
                      y={currentY + roundRadius}
                      width={barWidth}
                      height={Math.max(0, height - roundRadius)}
                      fill={legend[0].color}
                    />
                    <Rect
                      x={x}
                      y={currentY}
                      width={barWidth}
                      height={capHeight}
                      fill={legend[0].color}
                      rx={roundRadius}
                      ry={roundRadius}
                    />
                  </React.Fragment>
                );
              } else {
                bars.push(
                  <Rect
                    key={`tele-scored-${index}`}
                    x={x}
                    y={currentY}
                    width={barWidth}
                    height={height}
                    fill={legend[0].color}
                  />
                );
              }
            }

            if (activeLegend[1] && autoScored > 0) {
              const height = (autoScored / yAxisMax) * plotHeight;
              currentY -= height;

              const isTopSegment =
                (!activeLegend[2] || telePassed === 0) &&
                (!activeLegend[3] || autoPassed === 0);

              if (isTopSegment) {
                const roundRadius = Math.min(8, height * 0.5);
                const capHeight = roundRadius * 2;

                bars.push(
                  <React.Fragment key={`auto-scored-${index}`}>
                    <Rect
                      x={x}
                      y={currentY + roundRadius}
                      width={barWidth}
                      height={Math.max(0, height - roundRadius)}
                      fill={legend[1].color}
                    />
                    <Rect
                      x={x}
                      y={currentY}
                      width={barWidth}
                      height={capHeight}
                      fill={legend[1].color}
                      rx={roundRadius}
                      ry={roundRadius}
                    />
                  </React.Fragment>
                );
              } else {
                bars.push(
                  <Rect
                    key={`auto-scored-${index}`}
                    x={x}
                    y={currentY}
                    width={barWidth}
                    height={height}
                    fill={legend[1].color}
                  />
                );
              }
            }

            if (activeLegend[2] && telePassed > 0) {
              const height = (telePassed / yAxisMax) * plotHeight;
              currentY -= height;

              const isTopSegment = !activeLegend[3] || autoPassed === 0;

              if (isTopSegment) {
                const roundRadius = Math.min(8, height * 0.5);
                const capHeight = roundRadius * 2;

                bars.push(
                  <React.Fragment key={`tele-passed-${index}`}>
                    <Rect
                      x={x}
                      y={currentY + roundRadius}
                      width={barWidth}
                      height={Math.max(0, height - roundRadius)}
                      fill={legend[2].color}
                    />
                    <Rect
                      x={x}
                      y={currentY}
                      width={barWidth}
                      height={capHeight}
                      fill={legend[2].color}
                      rx={roundRadius}
                      ry={roundRadius}
                    />
                  </React.Fragment>
                );
              } else {
                bars.push(
                  <Rect
                    key={`tele-passed-${index}`}
                    x={x}
                    y={currentY}
                    width={barWidth}
                    height={height}
                    fill={legend[2].color}
                  />
                );
              }
            }

            if (activeLegend[3] && autoPassed > 0) {
              const height = (autoPassed / yAxisMax) * plotHeight;
              const roundRadius = Math.min(8, height * 0.5);
              const capHeight = roundRadius * 2;

              bars.push(
                <React.Fragment key={`auto-passed-${index}`}>
                  <Rect
                    x={x}
                    y={currentY - height + roundRadius}
                    width={barWidth}
                    height={Math.max(0, height - roundRadius)}
                    fill={legend[3].color}
                  />
                  <Rect
                    x={x}
                    y={currentY - height}
                    width={barWidth}
                    height={capHeight}
                    fill={legend[3].color}
                    rx={roundRadius}
                    ry={roundRadius}
                  />
                </React.Fragment>
              );

              currentY -= height;
            }

            const allianceTeamsForMatch =
              allianceTeamsByMatch[match.match_number] || [];

            const scouterAllianceTotal = allMatchReports
              .filter(
                (report) =>
                  report.match_number === match.match_number &&
                  allianceTeamsForMatch.includes(report.team_number)
              )
              .reduce((sum, report) => sum + computeReportScore(report), 0);

            const allianceOPRTotal = allianceTeamsForMatch.reduce(
  (sum, teamNumber) => {
    const raw = eventOPRs[`frc${teamNumber}`] ?? 0;
    return sum + Math.max(0, raw);
  },
  0
);

            const teamScouterScore = computeReportScore(match);
            const rawTeamOPR = eventOPRs[`frc${match.team_number}`] ?? 0;
            const teamOPR = Math.max(0, rawTeamOPR);

          let relScore: number | null = null;

if (allianceTeamsForMatch.length === 0) {
  relScore = 0;
} else if (allianceOPRTotal === 0 && scouterAllianceTotal === 0) {
  relScore = 100;
} else if (scouterAllianceTotal === 0) {
  relScore = teamScouterScore === 0 ? 100 : 0;
} else if (allianceOPRTotal === 0) {
  relScore = 0;
} else {
  const allianceMultiplier = allianceOPRTotal / scouterAllianceTotal;
  const expectedTeamFromScout = teamScouterScore * allianceMultiplier;

  if (expectedTeamFromScout <= 0 || teamOPR <= 0) {
    relScore = expectedTeamFromScout === 0 && teamOPR === 0 ? 100 : 0;
  } else {
    relScore = Math.round(
      Math.min(
        expectedTeamFromScout / teamOPR,
        teamOPR / expectedTeamFromScout
      ) * 100
    );
  }
}

            return (
              <React.Fragment key={index}>
                {bars}
                <SvgText
                  x={x + barWidth / 2}
                  y={chartHeight - chartPadding.bottom + 20}
                  fontSize="12"
                  fill="#000"
                  textAnchor="middle"
                >
                  {`Q ${match.match_number}`}
                </SvgText>
                <SvgText
                  x={x + barWidth / 2}
                  y={chartHeight - chartPadding.bottom + 34}
                  fontSize="11"
                  fill="#999"
                  textAnchor="middle"
                >
                  {relScore !== null ? `${relScore}%` : "N/A"}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>

        {filteredMatchReports.map((match, index) => {
          const x = index * (barWidth + barSpacing);
          const iconSize = 35;
          const iconSpacing = 5; // spacing between stacked icons

          const autoL1Attempted = match.auto_climb_level1 || match.auto_climb_fail;
          const teleL3Attempted = match.tele_climb_level3 || match.tele_climb_fail3;
          const teleL2Attempted = match.tele_climb_level2 || match.tele_climb_fail2;
          const teleL1Attempted = match.tele_climb_level1 || match.tele_climb_fail1;
          const anyTeleAttempted = teleL3Attempted || teleL2Attempted || teleL1Attempted;

          if (!autoL1Attempted && !anyTeleAttempted) return null;

          const autoScored = match.auto_fuel_scored || 0;
          const teleScored = match.tele_fuel_scored || 0;
          const autoPassed = match.auto_fuel_passed || 0;
          const telePassed = match.tele_fuel_passed || 0;

          let barHeight = 0;
          if (activeLegend[0]) {
            barHeight +=
              (teleScored / yAxisMax) *
              (chartHeight - chartPadding.top - chartPadding.bottom);
          }
          if (activeLegend[1]) {
            barHeight +=
              (autoScored / yAxisMax) *
              (chartHeight - chartPadding.top - chartPadding.bottom);
          }
          if (activeLegend[2]) {
            barHeight +=
              (telePassed / yAxisMax) *
              (chartHeight - chartPadding.top - chartPadding.bottom);
          }
          if (activeLegend[3]) {
            barHeight +=
              (autoPassed / yAxisMax) *
              (chartHeight - chartPadding.top - chartPadding.bottom);
          }

          const barTop =
            iconHeight +
            chartPadding.top +
            (chartHeight - chartPadding.top - chartPadding.bottom) -
            barHeight;

          const icons = [];

          // Determine tele icon if attempted
          let teleImagePath = null;
          if (anyTeleAttempted) {
            if (teleL3Attempted) {
              teleImagePath = match.tele_climb_level3
                ? require("@/assets/images/t3_success.png")
                : require("@/assets/images/t3_fail.png");
            } else if (teleL2Attempted) {
              teleImagePath = match.tele_climb_level2
                ? require("@/assets/images/t2_success.png")
                : require("@/assets/images/t2_fail.png");
            } else if (teleL1Attempted) {
              teleImagePath = match.tele_climb_level1
                ? require("@/assets/images/t1_success.png")
                : require("@/assets/images/t1_fail.png");
            }
          }

          // Determine auto icon if attempted
          let autoImagePath = null;
          if (autoL1Attempted) {
            autoImagePath = match.auto_climb_level1
              ? require("@/assets/images/a1_success.png")
              : require("@/assets/images/a1_fail.png");
          }

          // Position icons: tele on top, auto below if both exist
          let autoIconTop = barTop - iconSize - autoL1IconOffset;
          let teleIconTop = autoIconTop - iconSize - iconSpacing;

          // If only auto, position it where tele would be
          if (autoImagePath && !teleImagePath) {
            autoIconTop = barTop - iconSize - autoL1IconOffset;
          }
          // If only tele, position it where tele should be (already correct)
          if (teleImagePath && !autoImagePath) {
            teleIconTop = barTop - iconSize - autoL1IconOffset;
          }

          return (
            <React.Fragment key={`climb-icons-${index}`}>
              {teleImagePath && (
                <Image
                  source={teleImagePath}
                  style={{
                    position: "absolute",
                    left: x + (barWidth - iconSize) / 2,
                    top: teleIconTop,
                    width: iconSize,
                    height: iconSize,
                    opacity: 0.8,
                  }}
                  resizeMode="contain"
                />
              )}
              {autoImagePath && (
                <Image
                  source={autoImagePath}
                  style={{
                    position: "absolute",
                    left: x + (barWidth - iconSize) / 2,
                    top: autoIconTop,
                    width: iconSize,
                    height: iconSize,
                    opacity: 0.8,
                  }}
                  resizeMode="contain"
                />
              )}
            </React.Fragment>
          );
        })}

        {filteredMatchReports.map((match, index) => {
          const x = index * (barWidth + barSpacing);

          return (
            <Pressable
              key={`press-${index}`}
              onPress={() => {
                router.push(
                  `../MatchData?team=${team}&matchNumber=${match.match_number}`
                );
              }}
              style={{
                position: "absolute",
                left: x,
                top: 0,
                width: barWidth,
                height: chartHeight + iconHeight,
              }}
            />
          );
        })}
      </View>
    );

    return (
      <View style={{ flexDirection: "row" }}>
        <View
          style={{ width: chartPadding.left, height: chartHeight + iconHeight }}
        >
          <Svg width={chartPadding.left} height={chartHeight + iconHeight}>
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
                  fontSize="10"
                  fill="#000"
                  textAnchor="end"
                >
                  {Math.round(value)}
                </SvgText>
              );
            })}
          </Svg>
        </View>

        {needsScroll ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <ChartContent />
          </ScrollView>
        ) : (
          <View style={{ marginRight: 20 }}>
            <ChartContent />
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView
      refreshControl={
        <RefreshControl refreshing={refreshing}
        onRefresh={() => {
          onRefresh();
        }}
        />
      }
    >
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <Text style={styles.title}>{team} TEAM DATA</Text>
        {teamNickname && <Text style={styles.matchesPlayed}>{teamNickname}</Text>}

        {loading && (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0071BC" />
            <Text style={styles.text}>Loading match data...</Text>
          </View>
        )}

        {error && <Text style={[styles.text, { color: "red" }]}>{error}</Text>}

        {!loading && !error && matchReports.length > 0 && (
          <>
            <Text style={styles.subtitle}>Overall</Text>
            <View style={styles.line} />

            <View style={{ height: 415, overflow: 'hidden', marginBottom: '-30%' }}>
              <CustomBarChart />
            </View>

            <View style={styles.legendContainer}>
              <View style={styles.legendRow}>
                <TouchableOpacity
                  style={styles.legendItem}
                  onPress={() => toggleLegend(0)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[0]
                          ? legend[0].color
                          : "transparent",
                        borderColor: legend[0].color,
                        borderWidth: 2,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[0] ? 1 : 0.5 },
                    ]}
                  >
                    {legend[0].label}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.legendItem}
                  onPress={() => toggleLegend(1)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[1]
                          ? legend[1].color
                          : "transparent",
                        borderColor: legend[1].color,
                        borderWidth: 2,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[1] ? 1 : 0.5 },
                    ]}
                  >
                    {legend[1].label}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.legendRow}>
                <TouchableOpacity
                  style={styles.legendItem}
                  onPress={() => toggleLegend(2)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[2]
                          ? legend[2].color
                          : "transparent",
                        borderColor: legend[2].color,
                        borderWidth: 2,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[2] ? 1 : 0.5 },
                    ]}
                  >
                    {legend[2].label}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.legendItem}
                  onPress={() => toggleLegend(3)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[3]
                          ? legend[3].color
                          : "transparent",
                        borderColor: legend[3].color,
                        borderWidth: 2,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[3] ? 1 : 0.5 },
                    ]}
                  >
                    {legend[3].label}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.legendRow}>
                <TouchableOpacity
                  style={styles.legendItem}
                  onPress={() => toggleLegend(4)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[4]
                          ? legend[4].color
                          : "transparent",
                        borderColor: legend[4].color,
                        borderWidth: 2,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[4] ? 1 : 0.5 },
                    ]}
                  >
                    {legend[4].label}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.legendItem}
                  onPress={() => toggleLegend(5)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[5]
                          ? legend[5].color
                          : "transparent",
                        borderColor: legend[5].color,
                        borderWidth: 2,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[5] ? 1 : 0.5 },
                    ]}
                  >
                    {legend[5].label}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.subtitle}>Fuel</Text>
            <View style={styles.line} />
            <View style={styles.fuelContainer}>
              <Text style={styles.textComment}>
                Average Scored:{" "}
                <Text style={[styles.textComment, { fontFamily: "InterBold" }]}>
                  {(teamStats?.avg_total_fuel_scored ?? 0).toFixed(2)}
                </Text>
              </Text>
              <Text style={styles.textComment}>
                Average Passed:{" "}
                <Text style={[styles.textComment, { fontFamily: "InterBold" }]}>
                  {(teamStats?.avg_total_fuel_passed ?? 0).toFixed(2)}
                </Text>
              </Text>
              <Text style={styles.textComment}>
                Average Total:{" "}
                <Text style={[styles.textComment, { fontFamily: "InterBold" }]}>
                  {(
                    (teamStats?.avg_total_fuel_passed ?? 0) +
                    (teamStats?.avg_total_fuel_scored ?? 0)
                  ).toFixed(2)}
                </Text>
              </Text>
            </View>

            <Text style={styles.subtitle}>Climb</Text>
            <View style={styles.line} />

            {(() => {
              const stats = computeClimbStats(matchReports);
              return (
                <View style={styles.climbContainer}>
                  <Image
                    source={require("@/assets/images/Climb4x.png")}
                    style={styles.ladderImage}
                  />

                  <View style={styles.climbStatsContainer}>
                    <View style={styles.climbHeaderRow}>
                      <Text style={styles.climbHeader}>Accuracy</Text>
                      <View style={styles.climbDivider} />
                      <Text style={styles.climbHeader}>Attempts</Text>
                    </View>

                    <View style={styles.climbStatRow}>
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.accuracy.l3 !== null ? `${stats.accuracy.l3}%` : "N/A"}
                        </Text>
                      </View>
                      <View style={styles.climbDivider} />
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.successes.l3}/{stats.attempts.l3}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.climbStatRow}>
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.accuracy.l2 !== null ? `${stats.accuracy.l2}%` : "N/A"}
                        </Text>
                      </View>
                      <View style={styles.climbDivider} />
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.successes.l2}/{stats.attempts.l2}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.climbStatRow}>
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.accuracy.l1 !== null ? `${stats.accuracy.l1}%` : "N/A"}
                        </Text>
                      </View>
                      <View style={styles.climbDividerShort} />
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.successes.l1}/{stats.attempts.l1}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })()}

            <Text style={styles.subtitle}>Starting Position</Text>
            <View style={styles.line} />
            {(() => {
              const startingPosition = computeStartingPositionStats(matchReports);

              return (
                <View style={styles.buttonRow}>
                  {(() => {
                    const positions = [
                      { name: "Outpost", count: startingPosition.outpostCount },
                      { name: "Tower", count: startingPosition.towerCount },
                      { name: "Depot", count: startingPosition.depotCount },
                    ];
                    const sorted = [...positions].sort((a, b) => b.count - a.count);
                    const uniqueCounts = [...new Set(sorted.map((p) => p.count))];

                    const isThreeWayTie = uniqueCounts.length === 1;
                    const isTopTwoTie =
                      uniqueCounts.length === 2 &&
                      sorted.filter((p) => p.count === sorted[0].count).length === 2;
                    const isBottomTwoTie =
                      uniqueCounts.length === 2 &&
                      sorted.filter((p) => p.count === sorted[2].count).length === 2;

                    const getButtonStyle = (name: string) => {
                      let position = new Map<string, number>();
                      position.set(positions[0].name, positions[0].count);
                      position.set(positions[1].name, positions[1].count);
                      position.set(positions[2].name, positions[2].count);
                      let positionKey = new Map<string, [number, number]>();
                      positionKey.set(positions[0].name, [1, 2]);
                      positionKey.set(positions[1].name, [0, 2]);
                      positionKey.set(positions[2].name, [0, 1]);
                      const key = positionKey.get(name);
                      if(position.get(name) === 0)
                        return styles.positionButtonGray;

                      if(positions[0].count === positions[1].count && positions[1].count === positions[2].count)
                        return styles.positionButton;

                      if(key != undefined && ((positions[key[0]].count === positions[key[1]].count && positions[key[0]].count > position.get(name)!) ||
                        (position.get(name) === positions[key[0]].count && position.get(name)! < positions[key[1]].count) || 
                        (position.get(name) === positions[key[1]].count && position.get(name)! < positions[key[0]].count))
                      )
                        return styles.positionButton;

                      if(key != undefined && (positions[key[0]].count === positions[key[1]].count && positions[key[0]].count < position.get(name)! ||
                        (position.get(name) === positions[key[0]].count && position.get(name)! > positions[key[1]].count) || 
                        (position.get(name) === positions[key[1]].count && position.get(name)! > positions[key[0]].count))
                      )
                        return styles.positionButtonDarkBlue;
                      if(key != undefined && (position.get(name)! > positions[key[0]].count && position.get(name)! > positions[key[1]].count))
                        return styles.positionButtonNavyBlue;
                      
                      if(key != undefined && (position.get(name)! < positions[key[0]].count && position.get(name)! < positions[key[1]].count))
                        return styles.positionButton;
                      return styles.positionButtonDarkBlue;
                      // if (isThreeWayTie) {
                      //   if (sorted[0].count === 0) return styles.positionButtonGray;
                      //   return styles.positionButtonDarkBlue;
                      // }

                      // if (isTopTwoTie) {
                      //   if (sorted[1].count === 0) {
                      //     if (name === sorted[0].name) return styles.positionButtonDarkBlue;
                      //     if (name === sorted[1].name) return styles.positionButtonDarkBlue;
                      //     return styles.positionButtonGray;
                      //   }
                      //   if (name === sorted[0].name || name === sorted[1].name) {
                      //     return styles.positionButtonDarkBlue;
                      //   }
                      //   return styles.positionButtonGray;
                      // }

                      // if (isBottomTwoTie) {
                      //   console.log("t2")
                      //   if (sorted[1].count === 0) {
                      //     if (name === sorted[0].name) return styles.positionButtonDarkBlue;
                      //     return styles.positionButtonGray;
                      //   }
                      //   if (name === sorted[0].name) return styles.positionButtonDarkBlue;
                      //   return styles.positionButton;
                      // }

                      // if (sorted[2].count === 0) {
                      //   if (name === sorted[0].name) return styles.positionButtonNavyBlue;
                      //   if (name === sorted[1].name) return styles.positionButtonDarkBlue;
                      //   return styles.positionButtonGray;
                      // }

                      // if (name === sorted[0].name) return styles.positionButtonNavyBlue;
                      // if (name === sorted[1].name) return styles.positionButtonDarkBlue;
                      // return styles.positionButton;
                    };

                    return (
                      <>
                        <View style={getButtonStyle("Outpost")}>
                          <Text style={styles.positionButtonText}>
                            Outpost: {startingPosition.outpostCount}
                          </Text>
                        </View>
                        <View style={getButtonStyle("Tower")}>
                          <Text style={styles.positionButtonText}>
                            Tower: {startingPosition.towerCount}
                          </Text>
                        </View>
                        <View style={getButtonStyle("Depot")}>
                          <Text style={styles.positionButtonText}>
                            Depot: {startingPosition.depotCount}
                          </Text>
                        </View>
                      </>
                    );
                  })()}
                </View>
              );
            })()}

            <Text style={styles.subtitle}>Quick Tags</Text>
            <View style={styles.line} />
            {(() => {
              const quickTags = computeQuickTagStats(matchReports);
              const tags = [
                { name: "Disabled", count: quickTags.disabledCount },
                { name: "No Show", count: quickTags.noShowCount },
                { name: "Defense", count: quickTags.defenseCount },
                { name: "Malfunction", count: quickTags.malfunctionCount },
              ];

              const sorted = [...tags].sort((a, b) => b.count - a.count);
              const uniqueCounts = [...new Set(sorted.map((t) => t.count))];
              const allZero = tags.every((t) => t.count === 0);
              const isAllTie = uniqueCounts.length === 1 && !allZero;
              const isTopTwoTie =
                uniqueCounts.length === 2 &&
                sorted.filter((t) => t.count === sorted[0].count).length === 2;
              const isTopThreeTie =
                uniqueCounts.length === 2 &&
                sorted.filter((t) => t.count === sorted[0].count).length === 3;
              const isBottomThreeTie =
                uniqueCounts.length === 2 &&
                sorted.filter((t) => t.count === sorted[3].count).length === 3;

              const getTagStyle = (name: string) => {
                const tag = tags.find((t) => t.name === name);

                if (tag && tag.count === 0) return styles.quickTagBoxGray;
                if (allZero) return styles.quickTagBoxGray;
                if (isAllTie) return styles.quickTagBox;

                if (isTopThreeTie) {
                  if (sorted.slice(0, 3).some((t) => t.name === name)) {
                    return styles.quickTagBoxDarkBlue;
                  }
                  return styles.quickTagBox;
                }

                if (isBottomThreeTie) {
                  if (name === sorted[0].name) return styles.quickTagBoxDarkBlue;
                  return styles.quickTagBox;
                }

                if (isTopTwoTie) {
                  if (name === sorted[0].name || name === sorted[1].name) {
                    return styles.quickTagBoxDarkBlue;
                  }
                  return styles.quickTagBox;
                }

                if (name === sorted[0].name) return styles.quickTagBoxNavyBlue;
                if (name === sorted[1].name) return styles.quickTagBoxDarkBlue;
                return styles.quickTagBox;
              };

              return (
                <View style={styles.quickTagsContainer}>
                  <View style={styles.column}>
                    <View style={getTagStyle("Disabled")}>
                      <Text style={styles.quickTagText}>
                        Disabled: {quickTags.disabledCount}
                      </Text>
                    </View>
                    <View style={getTagStyle("Defense")}>
                      <Text style={styles.quickTagText}>
                        Defense: {quickTags.defenseCount}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.column}>
                    <View style={getTagStyle("No Show")}>
                      <Text style={styles.quickTagText}>
                        No Show: {quickTags.noShowCount}
                      </Text>
                    </View>
                    <View style={getTagStyle("Malfunction")}>
                      <Text style={styles.quickTagText}>
                        Malfunction: {quickTags.malfunctionCount}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })()}

           <Text style={styles.subtitle}>Driver Rating</Text>
                <View style={styles.line} />
                <Text style={styles.textComment}>
                  Average Rating:{" "}
                  <Text style={[styles.textComment, { fontFamily: "InterBold" }]}>
                    {avgDriverRating.toFixed(2)}
                  </Text>
                </Text>

                {(() => {
                  const DriverRatingChart = () => {
                    const barWidth = 60;
                    const barSpacing = 20;
                    const chartHeight = 200;
                    const chartPadding = {
                      top: 20,
                      right: 20,
                      bottom: 20,
                      left: 40,
                    };

                    const availableWidth =
                      screenWidth - chartPadding.left - chartPadding.right - 50;
                    const calculatedBarsWidth =
                      matchReports.length * (barWidth + barSpacing);
                    const barsWidth = Math.max(calculatedBarsWidth, availableWidth);

                    const needsScroll = matchReports.length > 4;
                    const yAxisMax = 5;

                    const ChartContent = () => (
                      <View
                        style={{
                          width: barsWidth + chartPadding.right,
                          height: chartHeight,
                          position: "relative",
                        }}
                      >
                        {/* SVG drawing layer */}
                        <Svg
                          width={barsWidth + chartPadding.right}
                          height={chartHeight}
                          style={{ position: "absolute", top: 0, left: 0 }}
                        >
                          {[0, 1, 2, 3, 4, 5].map((i) => {
                            const y =
                              chartPadding.top +
                              (i *
                                (chartHeight -
                                  chartPadding.top -
                                  chartPadding.bottom)) /
                                5;

                            return (
                              <Line
                                key={i}
                                x1={0}
                                y1={y}
                                x2={barsWidth + chartPadding.right}
                                y2={y}
                                stroke="#e0e0e0"
                                strokeWidth="1"
                              />
                            );
                          })}

                          {matchReports.map((match, index) => {
                            const x = index * (barWidth + barSpacing);
                            const rating = match.driver_rating || 0;
                            const height =
                              (rating / yAxisMax) *
                              (chartHeight -
                                chartPadding.top -
                                chartPadding.bottom);
                            const currentY =
                              chartHeight - chartPadding.bottom - height;

                            const color =
                              rating === 5
                                ? "#041347"
                                : rating === 4
                                ? "#053f86ff"
                                : rating === 3
                                ? "#0071BC"
                                : rating === 2
                                ? "#3494d5ff"
                                : "#4FB2F4";

                            return (
                              <React.Fragment key={index}>
                                {rating > 0 && (
                                  <>
                                    <Rect
                                      x={x}
                                      y={currentY + 8}
                                      width={barWidth}
                                      height={height - 8}
                                      fill={color}
                                    />
                                    <Rect
                                      x={x}
                                      y={currentY}
                                      width={barWidth}
                                      height={16}
                                      fill={color}
                                      rx={8}
                                      ry={8}
                                    />
                                  </>
                                )}

                                <SvgText
                                  x={x + barWidth / 2}
                                  y={chartHeight - chartPadding.bottom +19}
                                  fontSize="12"
                                  fill="#000"
                                  textAnchor="middle"
                                >
                                  {`Q ${match.match_number}`}
                                </SvgText>
                              </React.Fragment>
                            );
                          })}
                        </Svg>

                        {/* Pressable overlay layer */}
                        {matchReports.map((match, index) => {
                          const x = index * (barWidth + barSpacing);

                          return (
                            <Pressable
                              key={`driver-press-${index}`}
                              onPress={() =>
                                router.push(
                                  `../MatchData?team=${team}&matchNumber=${match.match_number}`
                                )
                              }
                              style={{
                                position: "absolute",
                                left: x,
                                top: 0,
                                width: barWidth,
                                height: chartHeight,
                              }}
                            />
                          );
                        })}
                      </View>
                    );

                    return (
                      <View style={{ flexDirection: "row" }}>
                        <View style={{ width: chartPadding.left, height: chartHeight, marginTop: -10 }}>
                          <Svg width={chartPadding.left} height={chartHeight}>
                            {[0, 1, 2, 3, 4, 5].map((i) => {
                              const value = yAxisMax - i;
                              const y =
                                chartPadding.top +
                                (i *
                                  (chartHeight -
                                    chartPadding.top -
                                    chartPadding.bottom)) /
                                  5;

                              return (
                                <SvgText
                                  key={i}
                                  x={chartPadding.left - 20}
                                  y={y + 15}
                                  fontSize="12"
                                  fill="#000"
                                  textAnchor="end"
                                >
                                  {value}
                                </SvgText>
                              );
                            })}
                          </Svg>
                        </View>

                        {needsScroll ? (
                          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <ChartContent />
                          </ScrollView>
                        ) : (
                          <View style={{ marginRight: 20 }}>
                            <ChartContent />
                          </View>
                        )}
                      </View>
                    );
                  };

                  return <DriverRatingChart />;
                })()}


            <View style={{ marginBottom: 10 }}>
              <Text style={styles.subtitle}>Comments</Text>
              <View style={styles.line} />

            {teamComments.map((match) => (
              <TouchableOpacity
                key={match.id}
                onPress={() => router.push(`../MatchData?team=${team}&matchNumber=${match.match_number}`)}
                activeOpacity={0.7}
              >
                <View style={styles.commentCard}>
                  <Text style={styles.commentHeader}>
                    Match {match.match_number}
                  </Text>
                  <Text style={styles.commentText}>{match.match_comments}</Text>
                  <Text style={styles.commentSubmitter}>
                    - {match.submitter_username},{" "}
                    {new Date(match.submitted_at).toLocaleDateString()}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
            </View>
          </>
        )}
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
  line: {
    width: "100%",
    height: 2,
    backgroundColor: "#000",
    marginTop: "-5%",
    marginBottom: "5%",
    borderRadius: 5,
  },
  icon: {
    width: 25,
    height: 25,
  },
  fuelContainer: {
    flex: 1,
    justifyContent: "flex-start",
    marginTop: "-2%",
    marginBottom: "2%",
  },
  climbContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
    marginTop: "3%",
    marginBottom: 16,
  },
  positionButtonText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#fff",
  },
  positionButton: {
    backgroundColor: "#4FB2F4",
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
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
    rowGap: "1%",
  },
  quickTagBox: {
    width: "100%",
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#4FB2F4",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#F5FAFA",
  },
  Smallsubtitle: {
    fontFamily: "InterBold",
    fontSize: 16,
    textAlign: "left",
    color: "#0071BC",
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 15,
  },
  positionButtonNavyBlue: {
    backgroundColor: "#041347",
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
  },
  positionButtonDarkBlue: {
    backgroundColor: "#0071BC",
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
  },
  positionButtonGray: {
    backgroundColor: "#BDBDBD",
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
  },
  quickTagBoxNavyBlue: {
    width: "100%",
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#041347",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxDarkBlue: {
    width: "100%",
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0071BC",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxGray: {
    width: "100%",
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#BDBDBD",
    borderRadius: 10,
    marginBottom: 5,
  },
  ladderImage: {
    width: 100,
    height: 200,
    resizeMode: "contain",
  },
  climbStatsContainer: {
    flex: 1,
    justifyContent: "space-around",
    height: 200,
    marginTop: "-8%",
  },
  climbHeaderRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: "5%",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#0071BC",
  },
  climbHeader: {
    flex: 1,
    textAlign: "center",
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#000",
  },
  climbDivider: {
    width: 1,
    backgroundColor: "#0071BC",
    height: "140%",
  },
  climbDividerShort: {
    width: 1,
    backgroundColor: "#0071BC",
    height: "80%",
  },
  climbStatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  climbLevelLabel: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#0071BC",
    width: 30,
  },
  climbStatBox: {
    flex: 1,
    backgroundColor: "#ffffff00",
    borderRadius: 8,
    paddingVertical: 18,
    paddingHorizontal: 12,
    minWidth: 10,
    alignItems: "center",
  },
  climbStatValue: {
    fontFamily: "InterBold",
    fontSize: 22,
    color: "#000",
  },
  climbStatLabel: {
    fontFamily: "InterBold",
    fontSize: 11,
    color: "#666",
    marginTop: 2,
  },
  centerContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 30,
  },
  chartContainer: {
    marginVertical: 10,
    borderRadius: 8,
  },
  textComment: {
    fontFamily: "InterBold",
    fontSize: 25,
    textAlign: "left",
    marginLeft: "1%",
    color: "#000000",
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
  },
  matchesPlayed: {
    fontFamily: "InterBold",
    fontSize: 20,
    color: "#000",
    textAlign: "left",
    marginTop: "-5%",
  },
  subtitle: {
    fontFamily: "InterBold",
    fontSize: 30,
    color: "#0071BC",
    textAlign: "left",
    marginBottom: 20,
    marginTop: 10,
  },
  text: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#0071BC",
    marginVertical: 10,
  },
  legendContainer: {
    flexDirection: "column",
    marginBottom: 15,
    marginTop: 0,
    gap: 10,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 5,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  legendCircle: {
    width: 22,
    height: 22,
    borderRadius: 12,
    marginRight: 8,
  },
  legendText: {
    fontSize: 18,
    color: "#000",
    fontFamily: "InterBold",
    flex: 1,
  },
  matchListContainer: {
    marginTop: 10,
    marginBottom: 20,
  },
  matchCard: {
    backgroundColor: "#f8f8f8",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: "#0071BC",
  },
  matchTitle: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#0071BC",
    marginBottom: 8,
  },
  matchDetail: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#000",
    marginBottom: 2,
  },
  fuelSection: {
    marginTop: 4,
    marginBottom: 4,
  },
  sectionHeader: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#0071BC",
  },
  totalSection: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#ddd",
  },
  totalText: {
    fontFamily: "InterBold",
    fontSize: 15,
    color: "#000",
  },
  commentCard: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: "#BDBDBD",
  },
  commentHeader: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#0071BC",
    marginBottom: 5,
  },
  commentText: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#000",
    lineHeight: 20,
  },
  commentSubmitter: {
    fontFamily: "InterBold",
    fontSize: 12,
    color: "#666",
  },
});

export default TeamData;