import React, { useEffect, useState } from "react";
import { View, ScrollView, Text, StyleSheet, TouchableOpacity, Dimensions, ActivityIndicator } from "react-native";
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

const TeamData = () => {
  const router = useRouter();
  const { team } = useGlobalSearchParams<{ team: string }>();
  
  const [matchReports, setMatchReports] = useState<MatchReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      } else {
        setError('No match data found for this team');
      }
    } catch (err) {
      console.error('Error:', err);
      setError('An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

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
  // Custom Bar Chart Component
const CustomBarChart = () => {
  const barWidth = 60;
  const barSpacing = 20;
  const chartHeight = 350;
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

      {/* Scrollable bars area */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.chartContainer}>
          <Svg width={barsWidth + chartPadding.right} height={chartHeight}>
            {/* Grid lines */}
            {[0, 1, 2, 3, 4, 5].map(i => {
              const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom) / 5) -10;
              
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
  centerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 30,
  },
  chartContainer: {
    marginVertical: 10,
    borderRadius: 8,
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
});

export default TeamData;