import React, { useEffect, useState } from "react";
import { View, ScrollView, Image, Text, Pressable, StyleSheet, ActivityIndicator, Modal, TouchableOpacity, FlatList } from "react-native";
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AppCache from "@/data/cache";
import { supabase } from '@/lib/supabase';
import { tbaService} from '@/data/tbaService';

interface Team {
  team_number: number;
  nickname: string;
  regional_code: string;
  has_pit_data: boolean;
  robot_photo_url: string | null;
  matches_scouted: number;
  avg_auto_fuel: number;
  avg_tele_fuel: number;
  avg_driver_rating: number;
  climb_success_rate: number;
}
interface ScoutUser {
  user_id: string;
  username: string;
  token: string;
}

const Home = () => {
  const router = useRouter();
  const { signOut, user } = useAuth() as { signOut: () => Promise<void>; user: any; session: any };

  // Role detection — check both metadata locations
  const rawRole: string = user?.app_metadata?.role || user?.user_metadata?.role || '';
  const userRole = typeof rawRole === 'string' ? rawRole.toLowerCase() : '';
  const isMentor = userRole === 'mentor';
  const isViewer = userRole === 'viewer';

  // Navigation lock to prevent race conditions
  const [isNavigating, setIsNavigating] = useState(false);
  // Viewer warning modal state
  const [viewerWarningVisible, setViewerWarningVisible] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  const navigate = (path: string) => {
    if (isNavigating) return;
    setIsNavigating(true);
    router.push(path as any);
    setTimeout(() => setIsNavigating(false), 1000);
  };

  /** If the user is a viewer, show a modal warning first; otherwise navigate immediately. */
  const navigateWithViewerCheck = (path: string) => {
    if (isViewer) {
      setPendingPath(path);
      setViewerWarningVisible(true);
    } else {
      navigate(path);
    }
  };

  // Team data states
  const [firstPlaceTeam, setFirstPlaceTeam] = useState<Team | null>(null);
  const [secondPlaceTeam, setSecondPlaceTeam] = useState<Team | null>(null);
  const [thirdPlaceTeam, setThirdPlaceTeam] = useState<Team | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [regionalCode, setRegionalCode] = useState<string>("");
  const [notifyModalVisible, setNotifyModalVisible] = useState(false);
  const [scoutUsers, setScoutUsers] = useState<ScoutUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());

  const roles: string[] = user?.app_metadata?.roles ?? [];
  const isMentor = roles.includes('mentor');
  
  const loadScoutUsers = async () => {
    setLoadingUsers(true);
    const { data, error } = await supabase
      .from('push_tokens')
      .select('user_id, username, token')
      .neq('user_id', user?.id);
    if (!error && data) setScoutUsers(data);
    setLoadingUsers(false);
  };

  const sendNotification = async (scout: ScoutUser) => {
  setSendingTo(scout.user_id);
  try {    
    const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/smart-task`;
    console.log('Calling URL:', url);
    console.log('Invoking function for:', scout.username, scout.token);
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
        'apikey': process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
      },
      body: JSON.stringify({ token: scout.token, username: scout.username }),
      
    });
    console.log('Anon key:', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.slice(0, 20));

    const result = await response.json();
    console.log('Result:', result);
    setSentTo(prev => new Set(prev).add(scout.user_id));
  } catch (err) {
    console.error('Failed to send notification:', err);
  } finally {
    setSendingTo(null);
  }
};

  // Load regional code from cache
  useEffect(() => {
    const loadRegionalCode = async () => {
      try {
        const cache = await AppCache.getData();
        // console.log('Home - Cache data:', cache);
        
        if (cache?.regional) {
          setRegionalCode(cache.regional);
          // console.log('Home - Using cached regional:', cache.regional);
        } else {
          // AUTO-FIX: Set to Aerospace Valley if no cache
          // console.log('Home - No regional code in cache, setting to Aerospace Valley');
          await AppCache.updateRegional('2026caasv');
          setRegionalCode('2026caasv');
        }
      } catch (err) {
        console.error('Home - Error loading regional code:', err);
        // FALLBACK: Set to Aerospace Valley on error
        // console.log('Home - Error occurred, defaulting to Aerospace Valley');
        setRegionalCode('2026caasv');
      }
    };
    
    loadRegionalCode();
  }, []);

  // Fetch top 3 teams when regional code changes
  useEffect(() => {
    if (!regionalCode) {
      // console.log('Home - No regional code yet, skipping fetch');
      return;
    }
    const getTopThreeTeams = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        // console.log('Home - Fetching top 3 teams for regional:', regionalCode);
        
        // Check if this is the Demo regional
        if (regionalCode === 'Demo') {
          // console.log('Home - Demo mode: fetching from Supabase only');
          
          // Fetch teams directly from Supabase for Demo
          const { data: demoTeams, error: demoError } = await supabase
            .from('teams')
            .select('*')
            .eq('regional_code', 'Demo')
            .order('team_number', { ascending: true });
          
          if (demoError) {
            console.error('Home - Supabase error:', demoError);
            throw new Error(`Failed to fetch Demo teams: ${demoError.message}`);
          }
          
          if (!demoTeams || demoTeams.length === 0) {
            throw new Error("No Demo teams found in Supabase");
          }
          
          // console.log('Home - Demo teams loaded:', demoTeams.length);
          // console.log('Home - First Demo team raw data:', demoTeams[0]);
          
         // Map Supabase data to Team interface
        // Fetch real nicknames from TBA for each team
const tbaTeamData = await Promise.all(
  demoTeams.map(team =>
    tbaService.getTeam(team.team_number).catch(() => null)
  )
);

            const teams: Team[] = demoTeams.map((team, i) => {
              const tbaTeam = tbaTeamData[i];
              const nickname = tbaTeam?.nickname || team.nickname || team.team_name || team.name || `Team ${team.team_number}`;
              return {
                team_number: team.team_number,
                nickname: nickname,
                regional_code: team.regional_code,
                has_pit_data: team.has_pit_data || false,
                robot_photo_url: team.robot_photo_url || null,
                matches_scouted: team.matches_scouted || 0,
                avg_auto_fuel: team.avg_auto_fuel || 0,
                avg_tele_fuel: team.avg_tele_fuel || 0,
                avg_driver_rating: team.avg_driver_rating || 0,
                climb_success_rate: team.climb_success_rate || 0,
              };
            });
          // console.log('Home - Mapped Demo teams:', teams.map(t => ({ num: t.team_number, nickname: t.nickname })));
          
          // For Demo, sort by team number
          const sortedTeams = teams.sort((a, b) => a.team_number - b.team_number);
          
          // Set top 3
          if (sortedTeams.length >= 1) {
            setFirstPlaceTeam(sortedTeams[0]);
            // console.log('Home - First place:', sortedTeams[0].team_number, sortedTeams[0].nickname);
          }
          if (sortedTeams.length >= 2) {
            setSecondPlaceTeam(sortedTeams[1]);
            // console.log('Home - Second place:', sortedTeams[1].team_number, sortedTeams[1].nickname);
          }
          if (sortedTeams.length >= 3) {
            setThirdPlaceTeam(sortedTeams[2]);
            // console.log('Home - Third place:', sortedTeams[2].team_number, sortedTeams[2].nickname);
          }
          
          // console.log('Home - Demo Top 3 set successfully');
          
          setIsLoading(false);
          return; // Exit early for Demo
        }
        
        // Normal flow: Use TBA for real regionals (Ventura, Aerospace Valley)
        // console.log('Home - TBA mode for regional:', regionalCode);
        
        // Fetch teams from TBA
        const tbaTeams = await tbaService.getEventTeams(regionalCode);
        
        if (!tbaTeams || tbaTeams.length === 0) {
          throw new Error("No teams found for this regional in TBA");
        }
        
        // console.log('Home - TBA Teams loaded:', tbaTeams.length);
        
        // Fetch scouting data from Supabase
        const teamNumbers = tbaTeams.map(t => t.team_number);
        const { data: scoutingData, error: scoutError } = await supabase
          .from('teams')
          .select('*')
          .eq('regional_code', regionalCode)
          .in('team_number', teamNumbers);
        
        if (scoutError) {
          console.error('Home - Supabase error:', scoutError);
        } else {
          // console.log('Home - Scouting data loaded:', scoutingData?.length || 0);
        }
        
        // Merge TBA teams with Supabase data
        const teams: Team[] = tbaTeams.map(tbaTeam => {
          const scoutData = scoutingData?.find(s => s.team_number === tbaTeam.team_number);
          return {
            team_number: tbaTeam.team_number,
            nickname: tbaTeam.nickname || 'Unknown Team', // Get nickname from TBA
            regional_code: regionalCode,
            has_pit_data: scoutData?.has_pit_data || false,
            robot_photo_url: scoutData?.robot_photo_url || null,
            matches_scouted: scoutData?.matches_scouted || 0,
            avg_auto_fuel: scoutData?.avg_auto_fuel || 0,
            avg_tele_fuel: scoutData?.avg_tele_fuel || 0,
            avg_driver_rating: scoutData?.avg_driver_rating || 0,
            climb_success_rate: scoutData?.climb_success_rate || 0,
          };
        });
        
        // Fetch TBA rankings to sort properly
        let sortedTeams = teams;
        try {
          const tbaRankings = await tbaService.getEventRankings(regionalCode);
          // console.log('Home - TBA rankings loaded:', tbaRankings?.rankings?.length || 0);
          
          if (tbaRankings && tbaRankings.rankings) {
            // Sort by TBA ranking
            sortedTeams = [...teams].sort((a, b) => {
              const aRanking = tbaRankings.rankings.find(r => r.team_key === `frc${a.team_number}`);
              const bRanking = tbaRankings.rankings.find(r => r.team_key === `frc${b.team_number}`);
              
              if (aRanking && bRanking) {
                return aRanking.rank - bRanking.rank;
              }
              if (aRanking) return -1;
              if (bRanking) return 1;
              return a.team_number - b.team_number;
            });
          } else {
            // console.log('Home - No rankings available, sorting by team number');
            sortedTeams = [...teams].sort((a, b) => a.team_number - b.team_number);
          }
        } catch {
          // console.log('Home - TBA rankings fetch failed, sorting by team number:', tbaErr);
          // Fallback: sort by team number
          sortedTeams = [...teams].sort((a, b) => a.team_number - b.team_number);
        }
        
        // Set top 3
        if (sortedTeams.length >= 1) setFirstPlaceTeam(sortedTeams[0]);
        if (sortedTeams.length >= 2) setSecondPlaceTeam(sortedTeams[1]);
        if (sortedTeams.length >= 3) setThirdPlaceTeam(sortedTeams[2]);
        
        // console.log('Home - Top 3 set:',
        //   sortedTeams[0]?.team_number,
        //   sortedTeams[1]?.team_number,
        //   sortedTeams[2]?.team_number
        // );
        
      } catch (err) {
        console.error('Home - Error fetching top teams:', err);
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };
    
    getTopThreeTeams();
  }, [regionalCode]);

  // TeamImage component with error handling
  const TeamImage = ({ team, rank }: { team: Team | null; rank: number }) => {
    const [imageError, setImageError] = useState(false);

    // If image failed to load or no team, show FIRST logo fallback
    if (imageError || !team?.team_number) {
      return (
        <View style={styles.fallbackCircle}>
          <Image
            source={require("../../assets/images/FIRST-Icon1.png")}
            style={styles.fallbackBadgeImage}
            resizeMode="contain"
          />
        </View>
      );
    }

    // For Demo regional, use TBA avatar
    if (regionalCode === 'Demo') {
      const tbaAvatarUrl = `https://www.thebluealliance.com/avatar/2026/frc${team.team_number}.png`;
      return (
        <Image
          source={{ uri: tbaAvatarUrl }}
          style={styles.teamPhoto}
          resizeMode="contain"
          onError={() => setImageError(true)}
        />
      );
    }

    // For non-Demo regionals: Supabase photo first
    if (team.robot_photo_url) {
      return (
        <Image
          source={{ uri: team.robot_photo_url }}
          style={styles.teamPhoto}
          resizeMode="cover"
          onError={() => setImageError(true)}
        />
      );
    }
    
    // Fall back to TBA avatar
    const tbaAvatarUrl = `https://www.thebluealliance.com/avatar/2026/frc${team.team_number}.png`;
    return (
      <Image
        source={{ uri: tbaAvatarUrl }}
        style={styles.teamPhoto}
        resizeMode="contain"
        onError={() => setImageError(true)}
      />
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.container}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>HOME</Text>
          <Image
            source={require("../../assets/images/Home Button 4x.png")}
            style={styles.buttonImage2}
          />
        </View>
  
        <View style={styles.line}></View>
  
        <Text style={styles.subtitle}>Scouting</Text>
        <View style={styles.group}>
          <Pressable
            style={styles.button}
            onPress={() => navigateWithViewerCheck("../(login)/(regional)/(Scouting)/PitScouting")}>
            <Text style={styles.text}>Pit</Text>
            <Image
              source={require("../../assets/images/pit icon 4x.png")}
              style={styles.buttonImage}
            />
          </Pressable>
  
          <Pressable
            style={styles.button}
            onPress={() => navigateWithViewerCheck("../(login)/(regional)/(Scouting)/(MatchScouting)/Pregame")}>
            <Text style={styles.text}>Match</Text>
            <Image
              source={require("../../assets/images/petrol 4x.png")}
              style={styles.buttonImage}
            />
          </Pressable>
        </View>
  
        <View style={styles.rankingContainer}>
          <Text style={styles.Rankingsubtitle}>Ranking</Text>
          <Pressable onPress={() => navigate("../(login)/(regional)/(TeamInfo)/Leaderboard")}>
            <Image
              source={require("../../assets/images/back 4x.png")} 
              style={styles.rankingImage}
            />
          </Pressable>
        </View>
  
        {!isLoading && firstPlaceTeam && secondPlaceTeam && thirdPlaceTeam ? (
          <View style={styles.group}>
            <View style={styles.bigButton}>
              <View style={styles.barContainer}> 
                {/* Second Place */}
                <Pressable 
                  style={styles.barWrapper}
                  onPress={() => navigate(`../(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${secondPlaceTeam.team_number}`)}>
                  <View style={styles.photoContainer}>
                    <TeamImage team={secondPlaceTeam} rank={2} />
                  </View>
                  <View style={styles.bar2nd}>
                    <View style={styles.badgeOnBar}>
                      <View style={styles.backgroundCircleSilver} />
                      <Image
                        source={require("../../assets/images/2nd.4x.png")}
                        style={styles.rank2BadgeLarge}
                      />
                    </View>
                    <Text style={styles.barText2nd}>{secondPlaceTeam.team_number}</Text>
                    <Text style={styles.teamNames} numberOfLines={2} ellipsizeMode="tail">
                      {secondPlaceTeam.nickname}
                    </Text>
                  </View>
                </Pressable>

                {/* First Place */}
                <Pressable 
                  style={styles.barWrapper}
                  onPress={() => navigate(`../(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${firstPlaceTeam.team_number}`)}>
                  <View style={styles.photoContainer}>
                    <TeamImage team={firstPlaceTeam} rank={1} />
                  </View>
                  <View style={styles.bar1st}>
                    <View style={styles.badgeOnBar}>
                      <View style={styles.backgroundCircleGold} />
                      <Image
                        source={require("../../assets/images/1st.4x.png")}
                        style={styles.rank1BadgeLarge}
                      />
                    </View>
                    <Text style={styles.barText1st}>{firstPlaceTeam.team_number}</Text>
                    <Text style={styles.teamNames} numberOfLines={2} ellipsizeMode="tail">
                      {firstPlaceTeam.nickname}
                    </Text>
                  </View>
                </Pressable>

                {/* Third Place */}
                <Pressable 
                  style={styles.barWrapper}
                  onPress={() => navigate(`../(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${thirdPlaceTeam.team_number}`)}>
                  <View style={styles.photoContainer}>
                    <TeamImage team={thirdPlaceTeam} rank={3} />
                  </View>
                  <View style={styles.bar3rd}>
                    <View style={styles.badgeOnBar}>
                      <View style={styles.backgroundCircleBronze} />
                      <Image
                        source={require("../../assets/images/3rd.4x.png")}
                        style={styles.rank3BadgeLarge}
                      />
                    </View>
                    <Text style={styles.barText3rd}>{thirdPlaceTeam.team_number}</Text>
                    <Text style={styles.teamNames} numberOfLines={2} ellipsizeMode="tail">
                      {thirdPlaceTeam.nickname}
                    </Text>
                  </View>
                </Pressable>
              </View>
            </View>
          </View>
        ) : isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0071BC" />
            <Text style={styles.loadingText}>Loading rankings...</Text>
          </View>
        ) : (
          <View style={styles.container2}>
            <Pressable onPress={() => navigate("../(login)/(regional)/(TeamInfo)/Leaderboard")}>
              <Image
                source={require("../../assets/images/ranking image.png")}
                style={styles.rankingImageSize}
              />
            </Pressable>
            {error && <Text style={styles.errorText}>{error}</Text>}
          </View>
        )}

        {/* Logout Section */}
        <View style={styles.rowContainer}>
        <Pressable
          style={styles.logoutContainer}
          onPress={async () => {
            await signOut();
            AppCache.clearData();
            router.replace("/");
          }}>
          <Image
            source={require("../../assets/images/logout 4x.png")}
            style={styles.buttonImage3}
          />
          <Text style={styles.text2}> Logout</Text>
        </Pressable>
      
      {isMentor && (
        <Pressable
          style={styles.notifyButton}
          onPress={() => {
            loadScoutUsers();
            setSentTo(new Set());
            setNotifyModalVisible(true);
          }}
        >
          <Text style={styles.notifyButtonText}>Notify Scouters</Text>
        </Pressable>
      )}
      </View>

      <Modal
        visible={notifyModalVisible}
        animationType="slide"
        onRequestClose={() => setNotifyModalVisible(false)}
      >
        <SafeAreaProvider style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Notify Scouts</Text>
            <TouchableOpacity onPress={() => setNotifyModalVisible(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>

          {loadingUsers ? (
            <ActivityIndicator size="large" color="#0071BC" style={{ marginTop: 40 }} />
          ) : scoutUsers.length === 0 ? (
            <Text style={styles.modalEmpty}>No scouts have notifications enabled.</Text>
          ) : (
            <FlatList
              data={scoutUsers}
              keyExtractor={(item) => item.user_id}
              contentContainerStyle={{ padding: 20 }}
              renderItem={({ item }) => (
                <View style={styles.userRow}>
                  <Text style={styles.usernameText}>{item.username}</Text>
                  <TouchableOpacity
                    style={[styles.remindButton, sentTo.has(item.user_id) && styles.remindButtonSent]}
                    onPress={() => sendNotification(item)}
                    disabled={sendingTo === item.user_id || sentTo.has(item.user_id)}
                  >
                    {sendingTo === item.user_id ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.remindButtonText}>
                        {sentTo.has(item.user_id) ? '✓ Sent' : 'Remind'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            />
          )}
        </SafeAreaProvider>
      </Modal>

      {/* Viewer Warning Modal */}
      <Modal
        visible={viewerWarningVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setViewerWarningVisible(false)}
      >
        <View style={styles.viewerOverlay}>
          <View style={styles.viewerCard}>
            <Text style={styles.viewerTitle}>⚠️  VIEW ONLY</Text>
            <Text style={styles.viewerMessage}>
              You do not have permission to submit scouting reports. You can still proceed, but please note that you cannot submit.
            </Text>
            <View style={styles.viewerButtons}>
              <TouchableOpacity
                style={styles.viewerBtnOk}
                onPress={() => {
                  setViewerWarningVisible(false);
                  if (pendingPath) navigate(pendingPath);
                }}
              >
                <Text style={styles.viewerBtnText}>Continue</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.viewerBtnCancel}
                onPress={() => setViewerWarningVisible(false)}
              >
                <Text style={styles.viewerBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      </View> 
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
  },
  container: {
    flex: 1,
    justifyContent: "flex-start",
    padding: 25,
  },
  rowContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  loadingContainer: {
    height: 300,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    marginVertical: 10,
  },
  loadingText: {
    marginTop: 10,
    fontFamily: "InterBold",
    color: "#0071BC",
  },
  errorText: {
    color: "#CE2029",
    fontFamily: "InterBold",
    marginTop: 10,
    textAlign: "center",
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 10,
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
    marginRight: 10,
    marginBottom: -10,
  },
  subtitle: {
    fontFamily: "InterBold",
    fontSize: 30,
    textAlign: "left",
    marginTop: 20,
    marginBottom: 5,
    color: "#0071BC",
  },
  Rankingsubtitle: {    
    fontFamily: "InterBold",
    fontSize: 30,
    textAlign: "left",
    marginTop: 20,
    marginBottom: 0,
    color: "#0071BC",
  },
  text: {
    fontFamily: "InterBold",
    fontSize: 15,
    textAlign: "left",
    color: "#fff",
  },
  text2: {
    fontFamily: "Koulen",
    fontSize: 25,
    textAlign: "left",
    color: "#949494",
  },
  line: {
    width: "100%",
    height: 2,
    backgroundColor: "#000",
    marginTop: -15,
    borderRadius: 5,
  },
  group: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  button: {
    width: "48%",
    height: 120,
    backgroundColor: "#0071BC",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  bigButton: {
    width: "100%",
    height: 320,
    backgroundColor: "#0071BC",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingTop: 20,
  },
  rankingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 10,
  },
  rankingImage: {
    width: 30,
    height: 30,
    marginTop: 15,
  },
  barContainer: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
    width: "100%",
    height: 340,
    position: "relative",
    paddingHorizontal: 10,
    paddingBottom: 20,
  },
  barWrapper: {
    alignItems: "center",
    position: "relative",
    width: "30%",
  },
  photoContainer: {
    width: 70,
    height: 70,
    marginBottom: 10,
    zIndex: 5,
  },
  teamPhoto: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "#fff",
  },
  fallbackCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#fff",
    borderWidth: 3,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  fallbackBadgeImage: {
    width: 50,
    height: 50,
  },
  fallbackText: {
    fontFamily: "Koulen",
    fontSize: 20,
    color: "#333",
  },
  bar1st: {
    width: '85%',
    height: 200,
    backgroundColor: "#FFD454",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 5,
  },
  bar2nd: {
    width: '85%',
    height: 150,
    backgroundColor: "#D9D9D9",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 5,
  },
  bar3rd: {
    width: '85%',
    height: 130,
    backgroundColor: "#C6753C",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 15,
    paddingHorizontal: 5,
  },
  badgeOnBar: {
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  backgroundCircleGold: {
    width: 43,
    height: 43,
    backgroundColor: "#E4A236",
    borderRadius: 25,
    position: "absolute",
    marginTop: -90,
  },
  backgroundCircleSilver: {
    width: 43,
    height: 43,
    backgroundColor: "#949494",
    borderRadius: 25,
    position: "absolute",
    marginTop: -40,
  },
  backgroundCircleBronze: {
    width: 43,
    height: 43,
    backgroundColor: "#9F4D21",
    borderRadius: 25,
    position: "absolute",
    marginTop: -10,
  },
  rank1BadgeLarge: {
    width: 40,
    height: 40,
    marginTop: -90,
  },
  rank2BadgeLarge: {
    width: 40,
    height: 40,
    marginTop: -40,
  },
  rank3BadgeLarge: {
    width: 40,
    height: 40,
    marginTop: -10,
  },
  barText1st: {
    fontFamily: "Koulen",
    fontSize: 32,
    color: "#fff",
    textShadowColor: "#E4A236",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginTop: -40,
    marginBottom: 5,
  },
  barText2nd: {
    fontFamily: "Koulen",
    fontSize: 32,
    color: "#fff",
    textShadowColor: "#949494",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginTop: -20,
    marginBottom: 5,
  },
  barText3rd: {
    fontFamily: "Koulen",
    fontSize: 32,
    color: "#fff",
    textShadowColor: "#9F4D21",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginTop: -20,
    marginBottom: 5,
  },
  buttonImage: {
    width: 70,
    height: 70,
  },
  buttonImage2: {
    width: 45,
    height: 45,
    marginTop: 7,
    marginLeft: -5,
  },
  buttonImage3: {
    width: 30,
    height: 30,
  },
  logoutContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
  },
  rankingImageSize: {
    width: '100%',
    height: undefined,
    aspectRatio: 1,
    resizeMode: 'contain',
  },
  container2: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "center",
  },
  bar1TextContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: -20,
    rowGap: '1%',
    marginBottom: -10, 
  },
  bar2TextContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: -20,
    rowGap: '1%',
    marginBottom: -10, 
  },
  bar3TextContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: -20,
    rowGap: '1%',
    marginBottom: -10, 
  },
  teamNames: {
    fontFamily: "Inter",
    fontSize: 11,
    color: "#fff",
    textAlign: "center",
    paddingHorizontal: 3,
    lineHeight: 14,
    marginTop: -20,
  },
  notifyButton: {
  backgroundColor: '#BCBCBC',
  borderRadius: 10,
  paddingVertical: 12,
  paddingHorizontal: 20,
  alignSelf: 'flex-end',
},
notifyButtonText: {
  fontFamily: 'InterBold',
  fontSize: 15,
  color: '#fff',
},
modalContainer: {
  flex: 1,
  backgroundColor: '#f5f5f5',
},
modalHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingTop: '12%',
  padding: 20,
  borderBottomWidth: 1,
  borderBottomColor: '#BDBDBD',
  backgroundColor: '#fff',
},
modalTitle: {
  fontFamily: 'InterBold',
  fontSize: 22,
  color: '#0071BC',
},
modalClose: {
  fontSize: 20,
  color: '#666',
  padding: 4,
},
modalEmpty: {
  fontFamily: 'Inter',
  fontSize: 16,
  color: '#666',
  textAlign: 'center',
  marginTop: 40,
},
userRow: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  backgroundColor: '#fff',
  borderRadius: 10,
  padding: 15,
  marginBottom: 10,
  borderWidth: 1,
  borderColor: '#eee',
},
usernameText: {
  fontFamily: 'InterBold',
  fontSize: 16,
  color: '#000',
  flex: 1,
},
remindButton: {
  backgroundColor: '#0071BC',
  borderRadius: 8,
  paddingVertical: 8,
  paddingHorizontal: 16,
  minWidth: 80,
  alignItems: 'center',
},
remindButtonSent: {
  backgroundColor: '#4CAF50',
},
remindButtonText: {
  fontFamily: 'InterBold',
  fontSize: 14,
  color: '#fff',
},
viewerOverlay: {
  flex: 1,
  backgroundColor: 'rgba(0,0,0,0.55)',
  justifyContent: 'center',
  alignItems: 'center',
},
viewerCard: {
  width: '85%',
  backgroundColor: '#fff',
  borderRadius: 16,
  padding: 28,
  alignItems: 'center',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 10,
  elevation: 12,
},
viewerTitle: {
  fontFamily: 'InterBold',
  fontSize: 22,
  color: '#CE2029',
  marginBottom: 14,
},
viewerMessage: {
  fontFamily: 'Inter',
  fontSize: 16,
  color: '#333',
  textAlign: 'center',
  lineHeight: 24,
  marginBottom: 24,
},
viewerButtons: {
  flexDirection: 'row',
  gap: 12,
  width: '100%',
},
viewerBtnOk: {
  flex: 1,
  backgroundColor: '#0071BC',
  borderRadius: 10,
  paddingVertical: 14,
  alignItems: 'center',
},
viewerBtnCancel: {
  flex: 1,
  backgroundColor: '#999',
  borderRadius: 10,
  paddingVertical: 14,
  alignItems: 'center',
},
viewerBtnText: {
  fontFamily: 'InterBold',
  fontSize: 16,
  color: '#fff',
},
});

export default Home;