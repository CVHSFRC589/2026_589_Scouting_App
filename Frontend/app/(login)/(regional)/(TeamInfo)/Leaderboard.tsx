import BackButton from '../../../backButton';
import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, StyleSheet, Modal, TouchableOpacity, Dimensions, TextInput, Image, ActivityIndicator } from "react-native";
import { inputStyles } from "@/styles/common";
import { supabase } from '@/lib/supabase';
import LeaderboardView from '../../../../components/RobotLeaderboard'; 
import AppCache from "@/data/cache";
import { tbaService, TBATeamSimple, TBAOPRs, TBARankings } from '@/data/tbaService';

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
  can_bump: boolean | null;
  can_trench: boolean | null;
  robot_photo_url: string | null;
  pit_comments: string | null;
  matches_scouted: number;
  avg_auto_fuel: number;
  avg_tele_fuel: number;
  avg_driver_rating: number;
  climb_success_rate: number;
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

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<string>("Ranking");
  const [sortField, setSortField] = useState<keyof Team | 'opr' | 'dpr'>("team_number");  const [tbaRankings, setTbaRankings] = useState<TBARankings | null>(null);
  const [tbaOPRs, setTbaOPRs] = useState<TBAOPRs | null>(null);

  const [items] = useState<Array<{ label: string; value: keyof Team | 'opr' | 'dpr' }>>([
  { label: "Ranking", value: "team_number" },
  { label: "Avg Auto Fuel", value: "avg_auto_fuel" },
  { label: "Avg Tele Fuel", value: "avg_tele_fuel" },
  { label: "Avg Driver Rating", value: "avg_driver_rating" },
  { label: "Climb Success Rate", value: "climb_success_rate" },
  { label: "Offensive Power Rating", value: "opr" },
  { label: "Defensive Power Rating", value: "dpr" },
  ]);

  // Load regional code from cache
  useEffect(() => {
    loadRegionalCode();
  }, []);

  const loadRegionalCode = async () => {
    try {
      const cache = await AppCache.getData();
      console.log('Cache data:', cache);
      if (cache?.regional) {
        setRegionalCode(cache.regional);
      } else {
        console.log('No regional code, loading all teams');
        loadTeams('');
      }
    } catch (error) {
      console.error('Error loading regional code:', error);
      loadTeams('');
    }
  };
  useEffect(() => {
  if (!regionalCode) return;

  const loadTBAData = async () => {
    try {
      const [rankings, oprs] = await Promise.all([
        tbaService.getEventRankings(regionalCode),
        tbaService.getEventOPRs(regionalCode),
      ]);
      setTbaRankings(rankings);
      setTbaOPRs(oprs);
    } catch (error) {
      console.error('Failed to load TBA data:', error);
    }
  };

  loadTBAData();
}, [regionalCode]);

  // Load teams when regional code changes
  useEffect(() => {
    if (regionalCode) {
      console.log('Regional code set:', regionalCode);
      loadTeams(regionalCode);
    }
  }, [regionalCode]);

const loadTeams = async (regional: string) => {
  setLoading(true);
  console.log('Loading teams for regional:', regional);
  
  try {
    let query = supabase
      .from('teams')
      .select('*');
    
    if (regional) {
      query = query.eq('regional_code', regional);
    }

    const { data, error } = await query;
    
    if (error) {
      console.error('Error loading teams:', error);
      setLoading(false);
      return;
    }

    console.log('Teams loaded:', data);
    
    // Set your teams state here
    setTeams(data || []);
    
  } catch (err) {
    console.error('Unexpected error loading teams:', err);
  } finally {
    setLoading(false);
  }
};

  // Function to sort teams by a given field (highest to lowest)
  const sortTeams = (teamsToSort: Team[], field: keyof Team | 'opr' | 'dpr'): Team[] => {
  return [...teamsToSort].sort((a, b) => {
    // Special handling for team_number - use TBA ranking
    if (field === 'team_number') {
      const aRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${a.team_number}`);
      const bRanking = tbaRankings?.rankings.find(r => r.team_key === `frc${b.team_number}`);
      
      // If both have rankings, sort by rank (lower is better)
      if (aRanking && bRanking) {
        return aRanking.rank - bRanking.rank;
      }
      
      // If only one has ranking, prioritize it
      if (aRanking) return -1;
      if (bRanking) return 1;
      
      // If neither has ranking, sort by team number (ascending)
      return a.team_number - b.team_number;
    }
    
    // Special handling for OPR - highest to lowest
    if (field === 'opr') {
      const aOPR = tbaOPRs?.oprs[`frc${a.team_number}`];
      const bOPR = tbaOPRs?.oprs[`frc${b.team_number}`];
      
      // If both have OPR, sort descending (highest first)
      if (aOPR !== undefined && bOPR !== undefined) {
        return bOPR - aOPR;
      }
      
      // If only one has OPR, prioritize it
      if (aOPR !== undefined) return -1;
      if (bOPR !== undefined) return 1;
      
      // If neither has OPR, sort by team number (ascending)
      return a.team_number - b.team_number;
    }
    
    // Special handling for DPR - lowest to highest
    if (field === 'dpr') {
      const aDPR = tbaOPRs?.dprs[`frc${a.team_number}`];
      const bDPR = tbaOPRs?.dprs[`frc${b.team_number}`];
      
      // If both have DPR, sort ascending (lowest first)
      if (aDPR !== undefined && bDPR !== undefined) {
        return aDPR - bDPR;
      }
      
      // If only one has DPR, prioritize it
      if (aDPR !== undefined) return -1;
      if (bDPR !== undefined) return 1;
      
      // If neither has DPR, sort by team number (ascending)
      return a.team_number - b.team_number;
    }
    
    // For all other fields, use the existing logic
    const aValue = a[field];
    const bValue = b[field];
    
    // Handle null/undefined values
    if (aValue === null || aValue === undefined) return 1;
    if (bValue === null || bValue === undefined) return -1;
    
    // Sort numbers in descending order (highest to lowest)
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      return bValue - aValue;
    }
    
    // Sort strings alphabetically
    if (typeof aValue === 'string' && typeof bValue === 'string') {
      return aValue.localeCompare(bValue);
    }
    
    return 0;
  });
};

  const handleSearch = (query: string): void => {
    setSearchQuery(query);
  };

  // Filter and sort teams based on search query
  useEffect(() => {
    let result = teams;
    
    // Apply search filter
    if (searchQuery) {
      result = teams.filter((team) => {
        return team.team_number.toString().includes(searchQuery);
      });
    }
    
    // Apply sort
    result = sortTeams(result, sortField);
    
    console.log('Filtered teams:', result.length);
    setFiltered(result);
  }, [searchQuery, teams, sortField, tbaRankings, tbaOPRs]); // Add tbaOPRs

  // Update sorting field
  const updateSorting = (label: string, value: keyof Team | 'opr' | 'dpr') => {
    console.log('Updating sort to:', label, value);
    setSelectedValue(label);
    setSortField(value);
    setModalVisible(false);
};

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <BackButton buttonName="Home Page" />

      {/* Debug info - remove this in production */}
      {/* <View style={{ padding: 10, backgroundColor: '#f0f0f0', marginVertical: 10 }}>
        <Text>Loading: {loading ? 'Yes' : 'No'}</Text>
        <Text>Regional: {regionalCode || 'None'}</Text>
        <Text>Teams: {teams.length}</Text>
        <Text>Filtered: {filtered.length}</Text>
        <Text>Sort by: {selectedValue}</Text>
      </View> */}
      {showFields && (
        <>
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
              <Text style={styles.selectedText}>
                {selectedValue} {'>'}
              </Text>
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
        </>
      )}

      {loading ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#0071bc" />
          <Text style={{ marginTop: 10 }}>Loading teams...</Text>
        </View>
      ) : (
        <LeaderboardView 
          sortedStats={filtered} 
          showLeaderboard={showLeaderboard}
          isLoading={loading}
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
    // marginLeft: 0, 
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

export default Leaderboard;  // ✅ Export the page component