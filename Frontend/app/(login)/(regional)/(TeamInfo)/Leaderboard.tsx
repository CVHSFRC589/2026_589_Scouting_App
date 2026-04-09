import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, StyleSheet, Modal, TouchableOpacity, Dimensions, TextInput, Image, ActivityIndicator, RefreshControl, } from "react-native";
import { inputStyles } from "@/styles/common";
import { supabase } from '@/lib/supabase';
import LeaderboardView from '../../../../components/RobotLeaderboard'; 
import AppCache from "@/data/cache";
import { tbaService, TBARankings, TBAOPRs } from '@/data/tbaService';
import BackButton from '../../../backButton';

interface Team {
  team_number: number;
  nickname: string;
  city: string | null;
  state_prov: string | null;
  country: string | null;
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
  avg_auto_fuel: number;
  avg_tele_fuel: number;
  climb_success_rate: number;
  auto_l1_accuracy: number | null;
  tele_l1_accuracy: number | null;
  tele_l2_accuracy: number | null;
  tele_l3_accuracy: number | null;
  avg_driver_rating: number;
  last_updated: string;
}

const Leaderboard = () => { 
  const [showLeaderboard] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [filtered, setFiltered] = useState<Team[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [regionalCode, setRegionalCode] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);
  
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<string>("Ranking");
  const [sortField, setSortField] = useState<keyof Team | 'opr' | 'dpr' | 'rank'>("rank");
  const [tbaRankings, setTbaRankings] = useState<TBARankings | null>(null);
  const [tbaOPRs, setTbaOPRs] = useState<TBAOPRs | null>(null);

  const [items] = useState<{ label: string; value: keyof Team | 'opr' | 'dpr' | 'rank' }[]>([
    { label: "Ranking", value: "rank" },
    { label: "Numerical Order", value: "team_number" },
    { label: "Average Tele Fuel", value: "avg_tele_fuel" },
    { label: "Average Auto Fuel", value: "avg_auto_fuel" },
    { label: "Average Fuel Scored", value: "avg_total_fuel_scored" },
    { label: "Average Fuel Passed", value: "avg_total_fuel_passed" },
    { label: "Climb Accuracy", value: "climb_success_rate" },
    { label: "Offensive Power Rating", value: "opr" },
    { label: "Defensive Power Rating", value: "dpr" },
  ]);

  const loadTeams = useCallback(async (regional: string) => {
    setLoading(true);
    setErrorMessage("");
    
    try {
      if (!regional) {
        const { data, error } = await supabase.from('teams').select('*');
        if (error) {
          console.error('Supabase error:', error);
          setErrorMessage(`Database error: ${error.message}`);
          setLoading(false);
          return;
        }
        
        const mappedTeams: Team[] = (data || []).map(team => ({
          ...team,
          nickname: team.nickname || team.team_name || team.name || `Team ${team.team_number}`,
        }));
        
        setTeams(mappedTeams);
        setLoading(false);
        return;
      }

      // ── DEMO MODE ──────────────────────────────────────────────────────────
      if (regional === 'Demo') {
        const { data: demoTeams, error: demoError } = await supabase
          .from('teams')
          .select('*')
          .eq('regional_code', 'Demo');

        if (demoError) {
          console.error('Supabase error:', demoError);
          setErrorMessage(`Database error: ${demoError.message}`);
          setLoading(false);
          return;
        }

        setTbaRankings(null);
        setTbaOPRs(null);

        // Fetch real TBA nicknames for every demo team
        const tbaTeamData = await Promise.all(
          (demoTeams || []).map(team =>
            tbaService.getTeam(team.team_number).catch(() => null)
          )
        );

        const mappedDemoTeams: Team[] = (demoTeams || []).map((team, i) => {
          const tbaTeam = tbaTeamData[i];
          const nickname =
            tbaTeam?.nickname ||
            team.nickname ||
            team.team_name ||
            team.name ||
            `Team ${team.team_number}`;
          // console.log(`Team ${team.team_number} nickname resolved to: "${nickname}"`);
          return {
            ...team,
            nickname,
          };
        });

        setTeams(mappedDemoTeams);
        setLoading(false);
        return;
      }
      // ── END DEMO MODE ──────────────────────────────────────────────────────

      // console.log('Fetching TBA data for event:', regional);
      
      const [tbaTeams, rankings, oprs] = await Promise.all([
        tbaService.getEventTeams(regional).catch(err => {
          console.error('Error fetching teams from TBA:', err);
          throw err;
        }),
        tbaService.getEventRankings(regional).catch(err => {
          // console.log('Rankings not available:', err.message);
          return null;
        }),
        tbaService.getEventOPRs(regional).catch(err => {
          // console.log('OPRs not available:', err.message);
          return null;
        }),
      ]);

      if (!tbaTeams || tbaTeams.length === 0) {
        // console.log('No teams returned from TBA');
        setErrorMessage(`No teams found for event ${regional}. The event may not exist yet in The Blue Alliance.`);
        setTeams([]);
        setTbaRankings(null);
        setTbaOPRs(null);
        setLoading(false);
        return;
      }

      setTbaRankings(rankings);
      setTbaOPRs(oprs);

      const teamNumbers = tbaTeams.map(t => t.team_number);
      
      const { data: scoutingData, error: scoutError } = await supabase
        .from('teams')
        .select('*')
        .eq('regional_code', regional)
        .in('team_number', teamNumbers);

      if (scoutError) {
        console.error('Error loading scouting data:', scoutError);
      } else {
        // console.log('Scouting data loaded for teams:', scoutingData?.length);
      }

      const mergedTeams: Team[] = tbaTeams.map(tbaTeam => {
        const scoutData = scoutingData?.find(s => s.team_number === tbaTeam.team_number);
        return {
          team_number: tbaTeam.team_number,
          nickname: tbaTeam.nickname,
          city: tbaTeam.city,
          state_prov: tbaTeam.state_prov,
          country: tbaTeam.country,
          regional_code: regional,
          has_pit_data: scoutData?.has_pit_data || false,
          vision_system: scoutData?.vision_system || null,
          drivetrain_type: scoutData?.drivetrain_type || null,
          fuel_capacity: scoutData?.fuel_capacity || null,
          ground_intake: scoutData?.ground_intake || null,
          outpost_intake: scoutData?.outpost_intake || null,
          can_climb_l1: scoutData?.can_climb_l1 || null,
          can_climb_l2: scoutData?.can_climb_l2 || null,
          can_climb_l3: scoutData?.can_climb_l3 || null,
          pit_no_climb: scoutData?.pit_no_climb || null,
          can_bump: scoutData?.can_bump || null,
          can_trench: scoutData?.can_trench || null,
          robot_photo_url: scoutData?.robot_photo_url || null,
          pit_comments: scoutData?.pit_comments || null,
          matches_scouted: scoutData?.matches_scouted || 0,
          avg_total_fuel_scored: scoutData?.avg_total_fuel_scored || 0,
          avg_total_fuel_passed: scoutData?.avg_total_fuel_passed || 0,
          avg_auto_fuel: scoutData?.avg_auto_fuel || 0,
          avg_tele_fuel: scoutData?.avg_tele_fuel || 0,
          climb_success_rate: scoutData?.climb_success_rate || 0,
          auto_l1_accuracy: scoutData?.auto_l1_accuracy || null,
          tele_l1_accuracy: scoutData?.tele_l1_accuracy || null,
          tele_l2_accuracy: scoutData?.tele_l2_accuracy || null,
          tele_l3_accuracy: scoutData?.tele_l3_accuracy || null,
          avg_driver_rating: scoutData?.avg_driver_rating || 0,
          last_updated: scoutData?.last_updated || new Date().toISOString(),
        };
      });

      // console.log('Merged teams:', mergedTeams.length);
      setTeams(mergedTeams);
    } catch (err: any) {
      console.error('Unexpected error loading teams:', err);
      setErrorMessage(`Error: ${err.message || 'Failed to load teams'}`);
    } finally {
      setLoading(false);
    }
  }, [])

  const loadRegionalCode = useCallback(async () => {
    try {
      const cache = await AppCache.getData();
      if (cache?.regional) {
        // console.log('Loaded regional from cache:', cache.regional);
        setRegionalCode(cache.regional);
      } else {
        // console.log('No regional in cache, loading all teams');
        loadTeams('');
      }
    } catch (error) {
      console.error('Error loading regional code:', error);
      loadTeams('');
    }
  }, [loadTeams]);

  useEffect(() => {
    loadRegionalCode();
  }, [loadRegionalCode]);

  useEffect(() => {
    if (regionalCode) {
      // console.log('Regional code changed to:', regionalCode);
      loadTeams(regionalCode);
    }
  }, [regionalCode, loadTeams]);

  const sortTeams = useCallback((teamsToSort: Team[], field: keyof Team | 'opr' | 'dpr' | 'rank'): Team[] => {
    return [...teamsToSort].sort((a, b) => {
      if (field === 'rank') {
        const aRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${a.team_number}`);
        const bRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${b.team_number}`);
        if (aRanking && bRanking) return aRanking.rank - bRanking.rank;
        if (aRanking) return -1;
        if (bRanking) return 1;
        return a.team_number - b.team_number;
      }

        if (field === 'team_number') {
          return a.team_number - b.team_number;
        }


      if (field === 'opr') {
        const aOPR = tbaOPRs?.oprs[`frc${a.team_number}`];
        const bOPR = tbaOPRs?.oprs[`frc${b.team_number}`];
        if (aOPR !== undefined && bOPR !== undefined) return bOPR - aOPR;
        if (aOPR !== undefined) return -1;
        if (bOPR !== undefined) return 1;
        return a.team_number - b.team_number;
      }

      if (field === 'dpr') {
        const aDPR = tbaOPRs?.dprs[`frc${a.team_number}`];
        const bDPR = tbaOPRs?.dprs[`frc${b.team_number}`];
        if (aDPR !== undefined && bDPR !== undefined) return aDPR - bDPR;
        if (aDPR !== undefined) return -1;
        if (bDPR !== undefined) return 1;
        return a.team_number - b.team_number;
      }

      const aValue = a[field as keyof Team];
      const bValue = b[field as keyof Team];
      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;
      if (typeof aValue === 'number' && typeof bValue === 'number') return bValue - aValue;
      if (typeof aValue === 'string' && typeof bValue === 'string') return aValue.localeCompare(bValue);
      return 0;
    });
  }, [tbaRankings, tbaOPRs]);

  const handleSearch = (query: string): void => {
    setSearchQuery(query);
  };

  useEffect(() => {
    let result = teams;
    if (searchQuery) {
      result = teams.filter((team) => 
        team.team_number.toString().includes(searchQuery) ||
        team.nickname?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    result = sortTeams(result, sortField);
    setFiltered(result);
  }, [searchQuery, teams, sortField, sortTeams]);

  const updateSorting = (label: string, value: keyof Team | 'opr' | 'dpr' | 'rank') => {
    setSelectedValue(label);
    setSortField(value);
    setModalVisible(false);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const cache = await AppCache.getData();
      const currentRegional = cache?.regional ?? regionalCode;
      if(cache?.regional) {
        setRegionalCode(cache.regional);
      }
      await Promise.all([
        loadTeams(currentRegional),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [regionalCode, loadTeams])

  return (
    <ScrollView 
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing}
          onRefresh={() => {
            onRefresh();
          }}
        />
    }
    >
      <BackButton buttonName="Home Page" />
      <Text style={styles.title}>Leaderboard</Text>
      
      <View style={styles.navigationBar}>
        <View style={[inputStyles.inputContainer, { width: '49%', height: 35 }]}>
          <View style={styles.imagebox}>
            <Image
              source={require('../../../../assets/images/search.png')}
              style={styles.icon}
            />
          </View>
          <TextInput
            style={inputStyles.inputInContainer}
            placeholder="Search Team"
            onChangeText={handleSearch}
            maxLength={5}
            value={searchQuery}
          />
        </View>
        <TouchableOpacity
          style={styles.dropdownButton}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.selectedText}>{selectedValue} {''}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {items.map(({ label, value }) => (
              <TouchableOpacity
                style={styles.modalItem}
                key={value}
                onPress={() => updateSorting(label, value)}
              >
                <Text style={[
                  styles.modalItemText,
                  selectedValue === label && styles.modalItemTextActive
                ]}>
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={styles.modalCloseButton}
            >
              <Text style={styles.buttonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {loading ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#0071bc" />
          <Text style={{ marginTop: 10 }}>Loading teams from The Blue Alliance...</Text>
          <Text style={{ marginTop: 5, fontSize: 12, color: '#666' }}>Event: {regionalCode}</Text>
        </View>
      ) : errorMessage ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ color: '#ff0000', textAlign: 'center', marginBottom: 10 }}>
            {errorMessage}
          </Text>
          <Text style={{ fontSize: 12, color: '#666', textAlign: 'center' }}>
            Event code: {regionalCode}
          </Text>
          <Text style={{ fontSize: 12, color: '#666', textAlign: 'center', marginTop: 10 }}>
            Make sure the event exists in The Blue Alliance and the event key is correct.
          </Text>
        </View>
      ) : (
        <LeaderboardView 
          sortedStats={filtered} 
          showLeaderboard={showLeaderboard}
          isLoading={loading}
          tbaRankings={tbaRankings}
          tbaOPRs={tbaOPRs}
        />
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-start',
    padding: 25,
  },
  buttonText: {
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: 0.25,
    color: 'white',
    fontFamily: 'InterBold',
  },
  dropdownButton: {
    backgroundColor: "#0071bc",
    borderRadius: 10,
    width: '49%',
    height: 35,
    justifyContent: 'center',
    alignItems: "center",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  modalContainer: {
    backgroundColor: "#fff",
    width: "70%",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 15,
  },
  title: {
    fontFamily: 'Koulen',
    fontSize: 45,
    alignSelf: 'flex-start',
    marginTop: "-5%",
    marginBottom: "-7%",
  },
  modalItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#ccc",
  },
  modalItemText: {
    fontSize: 18,
    textAlign: "center",
    fontFamily: 'Inter',
    paddingVertical: 5,
  },
  modalItemTextActive: {
    color: '#0071bc',
    fontWeight: 'bold',
  },
  modalCloseButton: {
    marginTop: 20,
    backgroundColor: "#0071bc",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  selectedText: {
    fontSize: 12,
    color: 'white',
    fontFamily: 'InterBold',
  },
  navigationBar: {
    justifyContent: 'center',
    alignItems: 'center',
    width: Dimensions.get('window').width + 6,
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderColor: '#0071bc',
    borderWidth: 3,
    flexDirection: 'row',
    gap: '2%',
    marginTop: 20,
  },
  icon: {
    width: 25,
    height: 25,
  },
  imagebox: {
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#0071bc',
    height: 35,
    width: 35,
    marginLeft: -12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default Leaderboard;