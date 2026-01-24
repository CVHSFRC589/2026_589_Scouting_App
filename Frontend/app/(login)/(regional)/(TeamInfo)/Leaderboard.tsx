import { router } from "expo-router";
import BackButton from '../../../backButton';
import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, StyleSheet, Modal, TouchableOpacity, Dimensions, TextInput, Image, ActivityIndicator } from "react-native";
import { supabase } from '@/lib/supabase';
import LeaderboardView from '../../../../components/RobotLeaderboard';
import AppCache from "@/data/cache";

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
  const { width, height } = Dimensions.get('window');
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(true);
  const [showFields, setShowFields] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [filtered, setFiltered] = useState<Team[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [regionalCode, setRegionalCode] = useState<string>("");

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<string>("Rank");
  const [sortField, setSortField] = useState<string>("team_number");
  
  const [items] = useState([
    { label: "Rank", value: "team_number" },
    { label: "Avg Auto Fuel", value: "avg_auto_fuel" },
    { label: "Avg Tele Fuel", value: "avg_tele_fuel" },
    { label: "Avg Driver Rating", value: "avg_driver_rating" },
    { label: "Climb Success Rate", value: "climb_success_rate" },
    { label: "Matches Played", value: "matches_scouted" },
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
        // If no regional in cache, try to load all teams
        console.log('No regional code, loading all teams');
        loadTeams('');
      }
    } catch (error) {
      console.error('Error loading regional code:', error);
      // Try loading all teams anyway
      loadTeams('');
    }
  };

  // Load teams when regional code changes
  useEffect(() => {
    if (regionalCode) {
      console.log('Regional code set:', regionalCode);
      loadTeams(regionalCode);
    }
  }, [regionalCode, sortField]);

  const loadTeams = async (regional: string) => {
    setLoading(true);
    console.log('Loading teams for regional:', regional);
    
    try {
      let query = supabase
        .from('match_reports')
        .select('*');
      
      // Only filter by regional if we have one
      if (regional) {
        query = query.eq('regional_code', regional);
      }
      
      // Add sorting
      query = query.order(sortField, { ascending: false });

      const { data, error } = await query;

      console.log('Supabase response:', { data, error, count: data?.length });

      if (error) {
        console.error('Supabase error:', error);
        return;
      }

      if (data) {
        console.log('Teams loaded:', data.length);
        setTeams(data);
        setFiltered(data);
      } else {
        console.log('No data returned');
      }
    } catch (error) {
      console.error('Error in loadTeams:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string): void => {
    setSearchQuery(query);
  };

  // Filter teams based on search query
  useEffect(() => {
    if (!searchQuery) {
      setFiltered(teams);
      return;
    }

    const filteredTeams = teams.filter((team) => {
      return team.team_number.toString().includes(searchQuery);
    });

    console.log('Filtered teams:', filteredTeams.length);
    setFiltered(filteredTeams);
  }, [searchQuery, teams]);

  // Update sorting field
  const updateSorting = (label: string, value: string) => {
    console.log('Updating sort:', label, value);
    setSelectedValue(label);
    setSortField(value);
    setModalVisible(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <BackButton buttonName="Home Page" />

      {/* Debug info */}
      <View style={{ padding: 10, backgroundColor: '#f0f0f0', marginVertical: 10 }}>
        <Text>Loading: {loading ? 'Yes' : 'No'}</Text>
        <Text>Regional: {regionalCode || 'None'}</Text>
        <Text>Teams: {teams.length}</Text>
        <Text>Filtered: {filtered.length}</Text>
      </View>

      {showFields && (
        <>
          <View style={styles.navigationBar}>
            <View style={styles.inputContainer}>
              <View style={styles.imagebox}>
                <Image
                  source={require('../../../../assets/images/search.png')}
                  style={styles.icon}
                />
              </View>
              <TextInput
                style={styles.input}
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
                    <Text style={styles.modalItemText}>{label}</Text>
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
  modalCloseButton: {
    marginTop: 20,
    backgroundColor: "#ccc",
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
  input: {
    fontSize: 12,
    alignSelf: 'center',
    height: 35,
    flex: 1,
    paddingHorizontal: 8,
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
    marginLeft: -2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    width: '49%',
    height: 35,
    borderColor: '#0071bc',
    borderWidth: 2,
    textAlign: 'left',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default Leaderboard;