import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, StyleSheet, Modal, TouchableOpacity, Dimensions, TextInput, Image, ActivityIndicator } from "react-native";
import { inputStyles } from "@/styles/common";
import { supabase } from '@/lib/supabase';
import LeaderboardView from '../../../../components/RobotLeaderboard'; 
import AppCache from "@/data/cache";
import { tbaService, TBARankings, TBAOPRs, TBATeamSimple } from '@/data/tbaService';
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
  can_bump: boolean | null;
  can_trench: boolean | null;
  pit_no_climb: boolean | null;
  robot_photo_url: string | null;
  pit_comments: string | null;
  matches_scouted: number;
  avg_total_fuel_scored: number;
  avg_total_fuel_passed: number;
  avg_auto_fuel: number;
  avg_tele_fuel: number;
  auto_l1_accuracy: number | null;
  tele_l1_accuracy: number | null;
  tele_l2_accuracy: number | null;
  tele_l3_accuracy: number | null;
  avg_driver_rating: number;
  last_updated: string;
}

const Leaderboard = () => { 
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(true);
  const [showFields, setShowFields] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [filtered, setFiltered] = useState<Team[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [regionalCode, setRegionalCode] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<string>("Ranking");
  const [sortField, setSortField] = useState<keyof Team | 'opr' | 'dpr' | 'rank'>("rank");
  const [tbaRankings, setTbaRankings] = useState<TBARankings | null>(null);
  const [tbaOPRs, setTbaOPRs] = useState<TBAOPRs | null>(null);

  const [items] = useState<{ label: string; value: keyof Team | 'opr' | 'dpr' | 'rank' }[]>([
    { label: "Ranking", value: "rank" },
    { label: "Total Tele Fuel", value: "avg_auto_fuel" },
    { label: "Total Auto Fuel", value: "avg_tele_fuel" },
    { label: "Total Fuel Scored", value: "avg_total_fuel_scored" },
    { label: "Total Fuel Passed", value: "avg_total_fuel_passed" },
    { label: "Offensive Power Rating", value: "opr" },
    { label: "Defensive Power Rating", value: "dpr" },
  ]);

  // FIX #1: Wrap loadRegionalCode in useCallback and include in dependencies
  const loadRegionalCode = useCallback(async () => {
    try {
      const cache = await AppCache.getData();
      if (cache?.regional) {
        console.log('Loaded regional from cache:', cache.regional);
        setRegionalCode(cache.regional);
      } else {
        console.log('No regional in cache, loading all teams');
        loadTeams('');
      }
    } catch (error) {
      console.error('Error loading regional code:', error);
      loadTeams('');
    }
  }, []); // Empty deps since AppCache.getData is stable

  useEffect(() => {
    loadRegionalCode();
  }, [loadRegionalCode]);

  // FIX #2: Wrap loadTeams in useCallback with proper dependencies
  const loadTeams = useCallback(async (regional: string) => {
    setLoading(true);
    setErrorMessage("");
    console.log('Loading teams for regional:', regional);
    
    try {
      if (!regional) {
        // No regional selected, just load from Supabase
        console.log('No regional code, loading from Supabase only');
        const { data, error } = await supabase.from('teams').select('*');
        if (error) {
          console.error('Supabase error:', error);
          setErrorMessage(`Database error: ${error.message}`);
          setLoading(false);
          return;
        }
        console.log('Loaded teams from Supabase:', data?.length);
        
        // Map teams to ensure nickname field
        const mappedTeams: Team[] = (data || []).map(team => ({
          ...team,
          nickname: team.nickname || team.team_name || team.name || `Team ${team.team_number}`,
        }));
        
        setTeams(mappedTeams);
        setLoading(false);
        return;
      }

      // Check if this is Demo mode
      if (regional === 'Demo') {
        console.log('Demo mode: Loading from Supabase only');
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

        console.log('Loaded Demo teams from Supabase:', demoTeams?.length);
        console.log('First Demo team raw data:', demoTeams?.[0]); // Debug log to see what fields are available
        
        // For Demo, we don't have TBA rankings or OPRs
        setTbaRankings(null);
        setTbaOPRs(null);
        
        // Map Demo teams to ensure nickname field is populated from various possible field names
        const mappedDemoTeams: Team[] = (demoTeams || []).map(team => {
          const nickname = team.nickname || team.team_name || team.name || `Team ${team.team_number}`;
          console.log(`Team ${team.team_number} nickname: ${nickname} (from fields: nickname=${team.nickname}, team_name=${team.team_name}, name=${team.name})`);
          return {
            ...team,
            nickname: nickname,
          };
        });
        
        console.log('Mapped Demo teams:', mappedDemoTeams.map(t => ({ num: t.team_number, nickname: t.nickname })));
        setTeams(mappedDemoTeams);
        setLoading(false);
        return;
      }

      // Normal flow: Use TBA for real regionals
      console.log('Fetching TBA data for event:', regional);
      
      // Load TBA data in parallel
      const [tbaTeams, rankings, oprs] = await Promise.all([
        tbaService.getEventTeams(regional).catch(err => {
          console.error('Error fetching teams from TBA:', err);
          throw err;
        }),
        tbaService.getEventRankings(regional).catch(err => {
          console.log('Rankings not available:', err.message);
          return null;
        }),
        tbaService.getEventOPRs(regional).catch(err => {
          console.log('OPRs not available:', err.message);
          return null;
        }),
      ]);

      console.log('TBA Teams loaded:', tbaTeams?.length);
      console.log('Rankings loaded:', rankings ? 'Yes' : 'No');
      console.log('OPRs loaded:', oprs ? 'Yes' : 'No');

      if (!tbaTeams || tbaTeams.length === 0) {
        console.log('No teams returned from TBA');
        setErrorMessage(`No teams found for event ${regional}. The event may not exist yet in The Blue Alliance.`);
        setTeams([]);
        setTbaRankings(null);
        setTbaOPRs(null);
        setLoading(false);
        return;
      }

      setTbaRankings(rankings);
      setTbaOPRs(oprs);

      // Load scouting data from Supabase for these teams
      const teamNumbers = tbaTeams.map(t => t.team_number);
      console.log('Fetching scouting data for teams:', teamNumbers.slice(0, 5), '...');
      
      const { data: scoutingData, error: scoutError } = await supabase
        .from('teams')
        .select('*')
        .eq('regional_code', regional)
        .in('team_number', teamNumbers);

      if (scoutError) {
        console.error('Error loading scouting data:', scoutError);
      } else {
        console.log('Scouting data loaded for teams:', scoutingData?.length);
      }

      // Merge TBA data with Supabase scouting data
      const mergedTeams: Team[] = tbaTeams.map(tbaTeam => {
        const scoutData = scoutingData?.find(s => s.team_number === tbaTeam.team_number);
        return {
          team_number: tbaTeam.team_number,
          nickname: tbaTeam.nickname,
          city: tbaTeam.city,
          state_prov: tbaTeam.state_prov,
          country: tbaTeam.country,
          regional_code: regional,
          // Default values for required fields if no scouting data
          has_pit_data: scoutData?.has_pit_data || false,
          vision_system: scoutData?.vision_system || null,
          drivetrain_type: scoutData?.drivetrain_type || null,
          fuel_capacity: scoutData?.fuel_capacity || null,
          ground_intake: scoutData?.ground_intake || null,
          outpost_intake: scoutData?.outpost_intake || null,
          can_climb_l1: scoutData?.can_climb_l1 || null,
          can_climb_l2: scoutData?.can_climb_l2 || null,
          can_climb_l3: scoutData?.can_climb_l3 || null,
          can_bump: scoutData?.can_bump || null,
          can_trench: scoutData?.can_trench || null,
          pit_no_climb: scoutData?.pit_no_climb || null,
          robot_photo_url: scoutData?.robot_photo_url || null,
          pit_comments: scoutData?.pit_comments || null,
          matches_scouted: scoutData?.matches_scouted || 0,
          avg_total_fuel_scored: scoutData?.avg_total_fuel_scored || 0,
          avg_total_fuel_passed: scoutData?.avg_total_fuel_passed || 0,
          avg_auto_fuel: scoutData?.avg_auto_fuel || 0,
          avg_tele_fuel: scoutData?.avg_tele_fuel || 0,
          auto_l1_accuracy: scoutData?.auto_l1_accuracy || null,
          tele_l1_accuracy: scoutData?.tele_l1_accuracy || null,
          tele_l2_accuracy: scoutData?.tele_l2_accuracy || null,
          tele_l3_accuracy: scoutData?.tele_l3_accuracy || null,
          avg_driver_rating: scoutData?.avg_driver_rating || 0,
          last_updated: scoutData?.last_updated || new Date().toISOString(),
        };
      });

      console.log('Merged teams:', mergedTeams.length);
      setTeams(mergedTeams);
    } catch (err: any) {
      console.error('Unexpected error loading teams:', err);
      setErrorMessage(`Error: ${err.message || 'Failed to load teams'}`);
    } finally {
      setLoading(false);
    }
  }, []); // Empty deps - this function doesn't depend on any component state/props

  useEffect(() => {
    if (regionalCode) {
      console.log('Regional code changed to:', regionalCode);
      loadTeams(regionalCode);
    }
  }, [regionalCode, loadTeams]);

  // FIX #3: Wrap sortTeams in useCallback with proper dependencies
  const sortTeams = useCallback((teamsToSort: Team[], field: keyof Team | 'opr' | 'dpr' | 'rank'): Team[] => {
    return [...teamsToSort].sort((a, b) => {
      // Sort by TBA ranking
      if (field === 'rank') {
        const aRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${a.team_number}`);
        const bRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${b.team_number}`);
        if (aRanking && bRanking) return aRanking.rank - bRanking.rank;
        if (aRanking) return -1;
        if (bRanking) return 1;
        return a.team_number - b.team_number;
      }

      // Sort by team number (fallback to TBA ranking if available)
      if (field === 'team_number') {
        const aRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${a.team_number}`);
        const bRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${b.team_number}`);
        if (aRanking && bRanking) return aRanking.rank - bRanking.rank;
        if (aRanking) return -1;
        if (bRanking) return 1;
        return a.team_number - b.team_number;
      }

      // Sort by OPR
      if (field === 'opr') {
        const aOPR = tbaOPRs?.oprs[`frc${a.team_number}`];
        const bOPR = tbaOPRs?.oprs[`frc${b.team_number}`];
        if (aOPR !== undefined && bOPR !== undefined) return bOPR - aOPR;
        if (aOPR !== undefined) return -1;
        if (bOPR !== undefined) return 1;
        return a.team_number - b.team_number;
      }

      // Sort by DPR
      if (field === 'dpr') {
        const aDPR = tbaOPRs?.dprs[`frc${a.team_number}`];
        const bDPR = tbaOPRs?.dprs[`frc${b.team_number}`];
        if (aDPR !== undefined && bDPR !== undefined) return aDPR - bDPR;
        if (aDPR !== undefined) return -1;
        if (bDPR !== undefined) return 1;
        return a.team_number - b.team_number;
      }

      // Sort by team fields
      const aValue = a[field as keyof Team];
      const bValue = b[field as keyof Team];
      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;
      if (typeof aValue === 'number' && typeof bValue === 'number') return bValue - aValue;
      if (typeof aValue === 'string' && typeof bValue === 'string') return aValue.localeCompare(bValue);
      return 0;
    });
  }, [tbaRankings, tbaOPRs]); // Dependencies used inside sortTeams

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
  }, [searchQuery, teams, sortField, sortTeams]); // Added sortTeams to dependencies

  const updateSorting = (label: string, value: keyof Team | 'opr' | 'dpr' | 'rank') => {
    setSelectedValue(label);
    setSortField(value);
    setModalVisible(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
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
            keyboardType="numeric"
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