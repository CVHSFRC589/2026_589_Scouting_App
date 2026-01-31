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
  const [selectedValue, setSelectedValue] = useState<string>("Team Number");
  const [sortField, setSortField] = useState<keyof Team>("team_number");
  
  const [items] = useState<Array<{ label: string; value: keyof Team }>>([
  { label: "Team Number", value: "team_number" },
  { label: "Total Fuel Scored", value: "avg_total_fuel_scored" },
  { label: "Total Fuel Passed", value: "avg_total_fuel_passed" },
  { label: "Auto L1 Accuracy", value: "auto_l1_accuracy" },
  { label: "Tele L1 Accuracy", value: "tele_l1_accuracy" },
  { label: "Tele L2 Accuracy", value: "tele_l2_accuracy" },
  { label: "Tele L3 Accuracy", value: "tele_l3_accuracy" },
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
      
      // Only filter by regional if we have one
      if (regional) {
        query = query.eq('regional_code', regional);
      }

      const { data, error } = await query;

      console.log('Supabase response:', { data, error, count: data?.length });

      if (error) {
        console.error('Supabase error:', error);
        return;
      }

      if (data) {
        console.log('Teams loaded:', data.length);
        setTeams(data);
        // Apply initial sort
        const sorted = sortTeams(data, sortField);
        setFiltered(sorted);
      } else {
        console.log('No data returned');
      }
    } catch (error) {
      console.error('Error in loadTeams:', error);
    } finally {
      setLoading(false);
    }
  };

  // Function to sort teams by a given field (highest to lowest)
  const sortTeams = (teamsToSort: Team[], field: keyof Team): Team[] => {
    return [...teamsToSort].sort((a, b) => {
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
  }, [searchQuery, teams, sortField]);

  // Update sorting field
  const updateSorting = (label: string, value: keyof Team) => {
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

export default Leaderboard;  // ✅ Export the page component