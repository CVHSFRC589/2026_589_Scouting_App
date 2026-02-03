import React, { useEffect, useState } from "react";
import { View, ScrollView, Text, StyleSheet, TouchableOpacity, Dimensions, ActivityIndicator, Image, Pressable } from "react-native";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { useFonts } from "expo-font";
import BackButton from "@/app/backButton";
import { supabase } from "@/lib/supabase";
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';

interface MatchReport {
  id: number;
  submitter_username: string;
  submitted_at: string;
  report_type: 'match';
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
  const [error, setError] = useState<string | null>(null);
  const [teamStats, setTeamStats] = useState<Team | null>(null);
  const [teamComments, setTeamComments] = useState<MatchReport[]>([]);

  // Legend state: [fuel scored active, fuel passed active]
  const [activeLegend, setActiveLegend] = useState<boolean[]>([true, true]);

  const screenWidth = Dimensions.get('window').width;

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  useEffect(() => {
    if (team) {
      loadMatchData();
    }
  }, [team]);

  const loadMatchData = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase
        .from('match_reports')
        .select('*')
        .eq('team_number', Number(team))
        .order('match_number', { ascending: true });

      if (error) {
        console.error('Error loading match reports:', error);
        setError('Failed to load match data');
        return;
      }

      if (data && data.length > 0) {
        setMatchReports(data);
        calculateTeamStats(data);
        
        // Filter and set comments
        const withComments = data.filter(match => 
          match.match_comments && match.match_comments.trim() !== ''
        );
        setTeamComments(withComments);
        
        // Debug: Check what comments we got
        console.log('Total matches:', data.length);
        console.log('Matches with comments:', withComments.length);
        console.log('Comment data:', withComments);
      } else {
        setError('No match data found for this team');
        setTeamStats(null);
        setTeamComments([]);
      }
    } catch (err) {
      console.error('Error:', err);
      setError('An unexpected error occurred');
      setTeamStats(null);
      setTeamComments([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateTeamStats = (reports: MatchReport[]) => {
    if (reports.length > 0) {
      const totalFuelScored = reports.reduce((acc, match) => acc + (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0), 0);
      const totalFuelPassed = reports.reduce((acc, match) => acc + (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0), 0);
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

  // New: compute climb success/attempt counts and accuracy per level
  const computeClimbStats = (reports: MatchReport[]) => {
    const totalMatches = reports.length || 1;

    const successes = {
      l3: reports.filter(r => !!r.tele_climb_level3).length,
      l2: reports.filter(r => !!r.tele_climb_level2).length,
      l1: reports.filter(r => !!r.tele_climb_level1 || !!r.auto_climb_level1).length,
    };

    const fails = {
      l3: reports.filter(r => !!r.tele_climb_fail3).length,
      l2: reports.filter(r => !!r.tele_climb_fail2).length,
      l1: reports.filter(r => !!r.tele_climb_fail1 || !!r.auto_climb_fail).length,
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
    const totalMatches = reports.length
    const outpostCount = reports.filter(r => r.starting_position === 'outpost').length;
    const towerCount = reports.filter(r => r.starting_position === 'tower').length;
    const depotCount = reports.filter(r => r.starting_position === 'depot').length;

    return {outpostCount, towerCount, depotCount} 
  }
  
  const computeQuickTagStats = (reports: MatchReport[]) => {
    const disabledCount = reports.filter(r => r.was_disabled).length;
    const noShowCount = reports.filter(r => r.was_no_show).length;
    const defenseCount = reports.filter(r => r.played_defense).length;
    const malfunctionCount = reports.filter(r => r.had_malfunction).length;

<<<<<<< HEAD
    return {disabledCount, noShowCount, defenseCount, malfunctionCount};
  }
  
  const avgDriverRating = matchReports.length > 0 ?
    matchReports.reduce((sum, match) => sum + (match.driver_rating || 0), 0) / matchReports.length : 0;

=======
  return {disabledCount, noShowCount, defenseCount, malfunctionCount};
}
const avgDriverRating = matchReports.length > 0 ?
matchReports.reduce((sum, match) => sum + (match.driver_rating || 0), 0) / matchReports.length : 0;
  
>>>>>>> dc55e98cd9e24d4ecdd6c05ae03ff4b2645cb29d
  const toggleLegend = (index: number) => {
    // Prevent toggling off the last active item
    const activeCount = activeLegend.filter(active => active).length;
    if (activeCount === 1 && activeLegend[index]) {
      return;
    }

    const newActiveLegend = [...activeLegend];
    newActiveLegend[index] = !newActiveLegend[index];
    setActiveLegend(newActiveLegend);
  };
  const goToMatch = (matchNumber: number) => {
  router.push(`../(tabs)/MatchData?team=${team}&matchNumber=${matchNumber}`);
};

  if (!fontLoaded) {
    return (
      <View style={styles.container}>
        <Text>Loading fonts...</Text>
      </View>
    );
  }

  const legend = [
    { label: "Total Fuel Scored", color: "#FFA500" },
    { label: "Total Fuel Passed", color: "#FFD700" },
  ];

  // Custom Bar Chart Component
  const CustomBarChart = () => {
    const barWidth = 60;
    const barSpacing = 20;
    const chartHeight = 300;
    const chartPadding = { top: 20, right: 20, bottom: 40, left: 40 };
    const barsWidth = matchReports.length * (barWidth + barSpacing);

    // Calculate max value for scaling
    const maxValue = Math.max(
      ...matchReports.map(match => {
        let total = 0;
        if (activeLegend[0]) total += (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0);
        if (activeLegend[1]) total += (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0);
        return total;
      })
    );

    // Round up to nearest 10 for cleaner Y-axis
    const yAxisMax = Math.ceil(maxValue / 10) * 10 || 10;
    const yAxisStep = yAxisMax / 5;

<<<<<<< HEAD
    return (
      <View style={{ flexDirection: 'row' }}>
        {/* Fixed Y-axis */}
        <View style={{ width: chartPadding.left, height: chartHeight }}>
          <Svg width={chartPadding.left} height={chartHeight}>
            {[0, 1, 2, 3, 4, 5].map(i => {
              const value = yAxisMax - (i * yAxisStep);
              const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom) / 5);
              
              return (
                <SvgText
                  key={i}
                  x={chartPadding.left - 20}
                  y={y+15}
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

        {/* Scrollable bars area */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chartContainer}>
            <Svg width={barsWidth + chartPadding.right} height={chartHeight}>
              {/* Grid lines */}
              {[0, 1, 2, 3, 4, 5].map(i => {
                const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom) / 5);
                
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

              {/* Bars */}
              {matchReports.map((match, index) => {
                const x = index * (barWidth + barSpacing);
                const totalScored = (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0);
                const totalPassed = (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0);

                let currentY = chartHeight - chartPadding.bottom;
                const bars = [];

                // Draw fuel scored (bottom bar, darker yellow)
                if (activeLegend[0] && totalScored > 0) {
                  const height = (totalScored / yAxisMax) * (chartHeight - chartPadding.top - chartPadding.bottom);
                  currentY -= height;
                  const isTopSegment = !activeLegend[1] || totalPassed === 0;

                  if (isTopSegment) {
                    bars.push(
                      <React.Fragment key={`scored-${index}`}>
                        <Rect
                          x={x}
                          y={currentY + 8}
                          width={barWidth}
                          height={height - 8}
                          fill={legend[0].color}
                        />
                        <Rect
                          x={x}
                          y={currentY}
                          width={barWidth}
                          height={16}
                          fill={legend[0].color}
                          rx={8}
                          ry={8}
                        />
                      </React.Fragment>
                    );
                  } else {
                    bars.push(
                      <Rect
                        key={`scored-${index}`}
                        x={x}
                        y={currentY}
                        width={barWidth}
                        height={height}
                        fill={legend[0].color}
                      />
                    );
                  }
                }

                // Draw fuel passed (top bar, lighter yellow)
                if (activeLegend[1] && totalPassed > 0) {
                  const height = (totalPassed / yAxisMax) * (chartHeight - chartPadding.top - chartPadding.bottom);
                  
                  bars.push(
                    <React.Fragment key={`passed-${index}`}>
                      <Rect
                        x={x}
                        y={currentY - height + 8}
                        width={barWidth}
                        height={height - 8}
                        fill={legend[1].color}
                      />
                      <Rect
                        x={x}
                        y={currentY - height}
                        width={barWidth}
                        height={16}
                        fill={legend[1].color}
                        rx={8}
                        ry={8}
                      />
                    </React.Fragment>
                  );
                  
                  currentY -= height;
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
                      Q{match.match_number}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </Svg>
          </View>
        </ScrollView>
      </View>
    );
  };
=======
  return (
    <View style={{ flexDirection: 'row' }}>
      {/* Fixed Y-axis */}
      <View style={{ width: chartPadding.left, height: chartHeight }}>
        <Svg width={chartPadding.left} height={chartHeight}>
          {[0, 1, 2, 3, 4, 5].map(i => {
            const value = yAxisMax - (i * yAxisStep);
            const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom) / 5);
            
            return (
              <SvgText
                key={i}
                x={chartPadding.left - 20}
                y={y+15}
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

      {/* Scrollable bars area */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
  <View
    style={{
      width: barsWidth + chartPadding.right,
      height: chartHeight,
      position: "relative",
    }}
  >
    {/* SVG GRAPH */}
    <Svg
      width={barsWidth + chartPadding.right}
      height={chartHeight}
      style={{ position: "absolute", top: 0, left: 0 }}
    >
      {/* Grid lines */}
      {[0, 1, 2, 3, 4, 5].map(i => {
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

      {/* Bars */}
      {/* Bars (rounded like before) */}
{matchReports.map((match, index) => {
  const x = index * (barWidth + barSpacing);
  const totalScored = (match.auto_fuel_scored || 0) + (match.tele_fuel_scored || 0);
  const totalPassed = (match.auto_fuel_passed || 0) + (match.tele_fuel_passed || 0);

  let currentY = chartHeight - chartPadding.bottom;
  const bars: JSX.Element[] = [];

  // Draw fuel scored (bottom segment)
  if (activeLegend[0] && totalScored > 0) {
    const height =
      (totalScored / yAxisMax) *
      (chartHeight - chartPadding.top - chartPadding.bottom);

    currentY -= height;

    const isTopSegment = !activeLegend[1] || totalPassed === 0;

    if (isTopSegment) {
      // scored is the TOP segment -> rounded top
      bars.push(
        <React.Fragment key={`scored-${index}`}>
          <Rect
            x={x}
            y={currentY + 8}
            width={barWidth}
            height={Math.max(0, height - 8)}
            fill={legend[0].color}
          />
          <Rect
            x={x}
            y={currentY}
            width={barWidth}
            height={16}
            fill={legend[0].color}
            rx={8}
            ry={8}
          />
        </React.Fragment>
      );
    } else {
      // scored is NOT top -> square top
      bars.push(
        <Rect
          key={`scored-${index}`}
          x={x}
          y={currentY}
          width={barWidth}
          height={height}
          fill={legend[0].color}
        />
      );
    }
  }

  // Draw fuel passed (top segment)
  if (activeLegend[1] && totalPassed > 0) {
    const height =
      (totalPassed / yAxisMax) *
      (chartHeight - chartPadding.top - chartPadding.bottom);

    bars.push(
      <React.Fragment key={`passed-${index}`}>
        <Rect
          x={x}
          y={currentY - height + 8}
          width={barWidth}
          height={Math.max(0, height - 8)}
          fill={legend[1].color}
        />
        <Rect
          x={x}
          y={currentY - height}
          width={barWidth}
          height={16}
          fill={legend[1].color}
          rx={8}
          ry={8}
        />
      </React.Fragment>
    );

    currentY -= height;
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
        Q{match.match_number}
      </SvgText>
    </React.Fragment>
  );
})}
</Svg>
{matchReports.map((match, index) => {
  const x = index * (barWidth + barSpacing);

  return (
    <Pressable
      key={`press-${index}`}
      onPress={() => {
        console.log("BAR PRESSED → team:", team, "match:", match.match_number);
        router.push(
          `../(tabs)/MatchData?teamNumber=${team}&matchNumber=${match.match_number}`
        );
      }}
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
</ScrollView>

    </View>
  );
};
>>>>>>> dc55e98cd9e24d4ecdd6c05ae03ff4b2645cb29d

  return (
    <ScrollView>
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <Text style={styles.title}>{team} TEAM DATA</Text>
        <Text style={styles.matchesPlayed}>
          Matches Played: {matchReports.length}
        </Text>

        {loading && (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0071BC" />
            <Text style={styles.text}>Loading match data...</Text>
          </View>
        )}
        
        {error && <Text style={[styles.text, { color: 'red' }]}>{error}</Text>}

        {!loading && !error && matchReports.length > 0 && (
          <>
            <Text style={styles.subtitle}>Overall</Text>
            <View style={styles.line}></View>

            {/* Legend with toggle */}
            <View style={styles.legendContainer}>
              {legend.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.legendItem}
                  onPress={() => toggleLegend(index)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.legendCircle,
                      {
                        backgroundColor: activeLegend[index] ? item.color : 'transparent',
                        borderColor: item.color,
                        borderWidth: 2,
                      }
                    ]}
                  />
                  <Text 
                    style={[
                      styles.legendText,
                      { opacity: activeLegend[index] ? 1 : 0.5 }
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <CustomBarChart />
            
            <Text style={styles.subtitle}>Fuel</Text>
            <View style={styles.line}></View>
            <View style={styles.fuelContainer}>
              <Text style={styles.textComment}>Average Scored:
                {' '}
                <Text style={[styles.textComment, { fontFamily: 'InterBold'}]}>
                  {(teamStats?.avg_total_fuel_scored ?? 0).toFixed(2)}
                </Text>
              </Text>
              <Text style={styles.textComment}>Average Passed:
                {' '}
                <Text style={[styles.textComment, { fontFamily: 'InterBold'}]}>
                  {(teamStats?.avg_total_fuel_passed ?? 0).toFixed(2)}
                </Text>
              </Text>
              <Text style={styles.textComment}>Average Total:
                {' '}
                <Text style={[styles.textComment, { fontFamily: 'InterBold'}]}>
                  {((teamStats?.avg_total_fuel_passed ?? 0) + (teamStats?.avg_total_fuel_scored ?? 0)).toFixed(2)}
                </Text>
              </Text>
            </View>
            
            <Text style={styles.subtitle}>Climb</Text>
            <View style={styles.line}></View>
            {/* Fresh climb section with ladder and aligned stats */}
            {(() => {
              const stats = computeClimbStats(matchReports);
              return (
                <View style={styles.climbContainer}>
                  {/* Ladder image on left */}
                  <Image 
                    source={require("@/assets/images/Climb.png")} 
                    style={styles.ladderImage}
                  />
                  
                  {/* Stats aligned to rungs on right */}
                  <View style={styles.climbStatsContainer}>
                    {/* Header row */}
                    <View style={styles.climbHeaderRow}>
                      <Text style={styles.climbHeader}>Accuracy</Text>
                      <View style={styles.climbDivider} />
                      <Text style={styles.climbHeader}>Proportion</Text>
                    </View>
                    
                    {/* L3 */}
                    <View style={styles.climbStatRow}>
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.accuracy.l3 !== null ? `${stats.accuracy.l3}%` : "N/A"}
                        </Text>
                      </View>
                      <View style={styles.climbDivider} />
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.successes.l3}/{stats.totalMatches}
                        </Text>
                      </View>
                    </View>

                    {/* L2 */}
                    <View style={styles.climbStatRow}>
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.accuracy.l2 !== null ? `${stats.accuracy.l2}%` : "N/A"}
                        </Text>
                      </View>
                      <View style={styles.climbDivider} />
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.successes.l2}/{stats.totalMatches}
                        </Text>
                      </View>
                    </View>

                    {/* L1 */}
                    <View style={styles.climbStatRow}>
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.accuracy.l1 !== null ? `${stats.accuracy.l1}%` : "N/A"}
                        </Text>
                      </View>
                      <View style={styles.climbDividerShort} />
                      <View style={styles.climbStatBox}>
                        <Text style={styles.climbStatValue}>
                          {stats.successes.l1}/{stats.totalMatches}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })()}
            
            <Text style={styles.subtitle}>Starting Position</Text>
            <View style={styles.line}></View>
            {(() => {
              const startingPosition = computeStartingPositionStats(matchReports);
              return (
                <>
                  <View style={styles.buttonRow}>
                  {(() => {
                    const positions = [
                      { name: 'Outpost', count: startingPosition.outpostCount },
                      { name: 'Tower', count: startingPosition.towerCount },
                      { name: 'Depot', count: startingPosition.depotCount }
                    ];

                    const sorted = [...positions].sort((a, b) => b.count - a.count);

                    const uniqueCounts = [...new Set(sorted.map(p => p.count))];
                    const isThreeWayTie = uniqueCounts.length === 1;
                    const isTopTwoTie = uniqueCounts.length === 2 && 
                    sorted.filter(p => p.count === sorted[0].count).length === 2;
                    const isBottomTwoTie = uniqueCounts.length === 2 && 
                    sorted.filter(p => p.count === sorted[2].count).length === 2;

                    const getButtonStyle = (name: string) => {
                      if (isThreeWayTie) {
                        if(sorted[0].count === 0){
                        return styles.positionButtonGray;
                      }
                        return styles.positionButtonDarkBlue; 
                      }

                      if (isTopTwoTie) {
                      if(sorted[1].count === 0){
                        if (name === sorted[0].name) return styles.positionButtonDarkBlue;
                        if (name === sorted[1].name) return styles.positionButtonDarkBlue;
                        return styles.positionButtonGray;
                      }
                      if (name === sorted[0].name || name === sorted[1].name) {
                        return styles.positionButtonDarkBlue;
                      }
                      return styles.positionButton;
                    }

                    if (isBottomTwoTie) {
                      if(sorted[1].count === 0){
                        if (name === sorted[0].name) return styles.positionButtonDarkBlue; 
                        return styles.positionButtonGray;
                      }
                      if (name === sorted[0].name) {
                        return styles.positionButtonDarkBlue;
                      }
                      return styles.positionButton;
                    }

                      if(sorted[2].count === 0){
                        if (name === sorted[0].name) return styles.positionButtonNavyBlue;
                        if (name === sorted[1].name) return styles.positionButtonDarkBlue;
                        return styles.positionButtonGray;
                      }
                      if (name === sorted[0].name) return styles.positionButtonNavyBlue;
                      if (name === sorted[1].name) return styles.positionButtonDarkBlue;
                      return styles.positionButton;
                    };

                    return (
                      <>
                        <View style={getButtonStyle('Outpost')}>
                          <Text style={styles.positionButtonText}>Outpost: {startingPosition.outpostCount}</Text>
                        </View>
                        <View style={getButtonStyle('Tower')}>
                          <Text style={styles.positionButtonText}>Tower: {startingPosition.towerCount}</Text>
                        </View>
                        <View style={getButtonStyle('Depot')}>
                          <Text style={styles.positionButtonText}>Depot: {startingPosition.depotCount}</Text>
                        </View>
                      </>
                    );
                  })()}
                </View>
                </>
              );
            })()}
            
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
            <Text style={styles.textComment}>Average Rating:
              {' '}
              <Text style={[styles.textComment, { fontFamily: 'InterBold'}]}>
                {avgDriverRating.toFixed(2)}
              </Text>
            </Text>

            {/* Driver Rating Bar Chart */}
            {(() => {
              const DriverRatingChart = () => {
                const barWidth = 60;
                const barSpacing = 20;
                const chartHeight = 250;
                const chartPadding = { top: 20, right: 20, bottom: 40, left: 40 };
                const barsWidth = matchReports.length * (barWidth + barSpacing);

                // Y-axis max is always 5 for driver rating
                const yAxisMax = 5;
                const yAxisStep = 1;

                return (
                  <View style={{ flexDirection: 'row' }}>
                    {/* Fixed Y-axis */}
                    <View style={{ width: chartPadding.left, height: chartHeight }}>
                      <Svg width={chartPadding.left} height={chartHeight}>
                        {[0, 1, 2, 3, 4, 5].map(i => {
                          const value = yAxisMax - i;
                          const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom) / 5);
                          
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

                    {/* Scrollable bars area */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.chartContainer}>
                        <Svg width={barsWidth + chartPadding.right} height={chartHeight}>
                          {/* Grid lines */}
                          {[0, 1, 2, 3, 4, 5].map(i => {
                            const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom) / 5);
                            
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

                          {/* Bars */}
                          {matchReports.map((match, index) => {
                            const x = index * (barWidth + barSpacing);
                            const rating = match.driver_rating || 0;
                            const height = (rating / yAxisMax) * (chartHeight - chartPadding.top - chartPadding.bottom);
                            const currentY = chartHeight - chartPadding.bottom - height;

                            return (
                              <React.Fragment key={index}>
                                {rating > 0 && (
                                  <>
                                    {/* Bottom part (no rounding) */}
                                    <Rect
                                      x={x}
                                      y={currentY + 8}
                                      width={barWidth}
                                      height={height - 8}
                                      fill="#0071BC"
                                    />
                                    {/* Top part (rounded) */}
                                    <Rect
                                      x={x}
                                      y={currentY}
                                      width={barWidth}
                                      height={16}
                                      fill="#0071BC"
                                      rx={8}
                                      ry={8}
                                    />
                                  </>
                                )}
                                {/* X-axis label */}
                                <SvgText
                                  x={x + barWidth / 2}
                                  y={chartHeight - chartPadding.bottom + 20}
                                  fontSize="12"
                                  fill="#000"
                                  textAnchor="middle"
                                >
                                  Q{match.match_number}
                                </SvgText>
                              </React.Fragment>
                            );
                          })}
                        </Svg>
                      </View>
                    </ScrollView>
                  </View>
                );
              };

              return <DriverRatingChart />;
            })()}

            {/* Match Comments Section */}
            <View style={{ marginTop: 30, marginBottom: 10 }}>
              <Text style={styles.subtitle}>Comments</Text>
              <View style={styles.line}></View>

              {teamComments.length > 0 ? (
                teamComments.map((match) => (
                  <View key={match.id} style={styles.commentCard}>
                    <Text style={styles.commentHeader}>
                      Match {match.match_number}
                    </Text>
                    <Text style={styles.commentText}>
                      {match.match_comments}
                    </Text>
                    <Text style={styles.commentSubmitter}>
                      - {match.submitter_username} • {new Date(match.submitted_at).toLocaleDateString()}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.textComment, { color: '#666', fontSize: 16 }]}>
                  No comments available for this team
                </Text>
              )}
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
    width: '100%',
    height: 2,
    backgroundColor: '#000',
    marginTop: "-5%",
    marginBottom: "5%",
    borderRadius: 5,
  },
  fuelContainer: {
    flex: 1,
    justifyContent: "flex-start",
    marginTop: "-2%",
    marginBottom: "2%",
  },
  climbContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    marginTop: "3%",
    marginBottom: 16,
  },
  positionButtonText: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#fff',
  },
  positionButton: {
    backgroundColor: '#4FB2F4',
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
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
    rowGap: '1%',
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
  quickTagText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#F5FAFA",
  },
  Smallsubtitle: {
    fontFamily: 'InterBold',
    fontSize: 16,
    textAlign: 'left',
    color: '#0071BC',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 15,
  },
  positionButtonNavyBlue: {
    backgroundColor: '#041347',
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 5,
  },
  positionButtonDarkBlue: {
    backgroundColor: '#0071BC',
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 5,
  },
  positionButtonGray: {
    backgroundColor: '#BDBDBD',
    flex: 1,
    height: 45,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 5,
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
  quickTagBoxDarkBlue: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0071BC",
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
  ladderImage: {
    width: 100,
    height: 200,
    resizeMode: 'contain',
  },
  climbStatsContainer: {
    flex: 1,
    justifyContent: 'space-around',
    height: 200,
    marginTop: "-8%",
  },
  climbHeaderRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: "5%",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#0071BC',
  },
  climbHeader: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'Inter',
    fontSize: 16,
    color: '#000',
  },
  climbDivider: {
    width: 1,
    backgroundColor: '#0071BC',
    height: '140%',
  },
  climbDividerShort: {
    width: 1,
    backgroundColor: '#0071BC',
    height: '80%',
  },
  climbStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  climbLevelLabel: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#0071BC',
    width: 30,
  },
  climbStatBox: {
    flex: 1,
    backgroundColor: '#ffffff00',
    borderRadius: 8,
    paddingVertical: 18,
    paddingHorizontal: 12,
    minWidth: 10,
    alignItems: 'center',
  },
  climbStatValue: {
    fontFamily: 'InterBold',
    fontSize: 22,
    color: '#000',
  },
  climbStatLabel: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  centerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 30,
  },
  chartContainer: {
    marginVertical: 10,
    borderRadius: 8,
  },
  textComment: {
    fontFamily: "Inter",
    fontSize: 25,
    textAlign: "left",
    color: "#000000",
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
  },
  matchesPlayed: {
    fontFamily: 'InterBold',
    fontSize: 20,
    color: '#000',
    textAlign: 'left',
    marginTop: "-3%",
  },
  subtitle: {
    fontFamily: 'Koulen',
    fontSize: 36,
    color: '#0071BC',
    textAlign: "left",
    marginBottom: 10,
  },
  text: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#0071BC',
    marginVertical: 10,
  },
  legendContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: 'center',
    marginBottom: 15,
    gap: 20,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  legendCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: 8,
  },
  legendText: {
    fontSize: 14,
    color: "#000",
    fontFamily: 'Inter',
  },
  matchListContainer: {
    marginTop: 10,
    marginBottom: 20,
  },
  matchCard: {
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#0071BC',
  },
  matchTitle: {
    fontFamily: 'InterBold',
    fontSize: 18,
    color: '#0071BC',
    marginBottom: 8,
  },
  matchDetail: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#000',
    marginBottom: 2,
  },
  fuelSection: {
    marginTop: 4,
    marginBottom: 4,
  },
  sectionHeader: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#0071BC',
  },
  totalSection: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  totalText: {
    fontFamily: 'InterBold',
    fontSize: 15,
    color: '#000',
  },
  matchComments: {
    fontFamily: 'Inter',
    fontSize: 13,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  commentCard: {
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#0071BC',
  },
  commentHeader: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#0071BC',
    marginBottom: 5,
  },
  commentText: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#000',
    lineHeight: 20,
    marginBottom: 5,
  },
  commentSubmitter: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
});

export default TeamData;