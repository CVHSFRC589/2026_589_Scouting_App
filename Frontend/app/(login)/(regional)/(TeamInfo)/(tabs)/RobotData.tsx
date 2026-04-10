import { useEffect, useState, useCallback } from "react";
import { View, Image, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, Modal, RefreshControl } from "react-native";
import { WebView } from 'react-native-webview';
import { useGlobalSearchParams } from "expo-router";
import { useFonts } from "expo-font";
import { supabase } from "@/lib/supabase";
import BackButton from "@/app/backButton";
import AppCache from "@/data/cache";
import { tbaService } from "@/data/tbaService";
import { useAuth } from "@/contexts/AuthContext";
import { updatePitReport } from "@/services/scoutingService";

interface PitReport {
  id: number;
  submitter_username: string;
  submitted_at: string;
  report_type: 'pit';
  team_number: number;
  regional_code: string;
  vision_system: string;
  shooter_type:string;
  drivetrain_type: string;
  fuel_capacity: string;
  ground_intake: boolean;
  outpost_intake: boolean;
  pit_climb_l1: boolean;
  pit_climb_l2: boolean;
  pit_climb_l3: boolean;
  pit_no_climb: boolean;
  can_bump: boolean;
  can_trench: boolean;
  pit_comments: string;
  robot_photo_url: string;
}

interface RobotComment {
  id: number;
  team_number: number;
  regional_code: string;
  comment: string;
  submitter_username: string;
  submitted_at: string;
}

const RobotData = () => {
  const { team } = useGlobalSearchParams<{ team: string }>();
  const { user } = useAuth();

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [pitReport, setPitReport] = useState<PitReport | null>(null);
  const [regional, setRegional] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teamNickname, setTeamNickname] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  // Comments state
  const [robotComments, setRobotComments] = useState<RobotComment[]>([]);
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editedData, setEditedData] = useState({
    fuel_capacity: '',
    drivetrain_type: '',
    vision_system: '',
    shooter_type: '',     
    ground_intake: false,
    outpost_intake: false,
    pit_climb_l1: false,
    pit_climb_l2: false,
    pit_climb_l3: false,
    can_bump: false,
    can_trench: false,
  });

  // Photo modal state
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string>('');

  const roles: string[] = user?.app_metadata?.roles ?? [];
  const isDriver = roles.includes('driver');
  const isMentor = roles.includes('mentor');
  
  const fetchTeamNickname = async (teamNum: number) => {
    try {
      const teamData = await tbaService.getTeam(teamNum);
      setTeamNickname(teamData.nickname);
    } catch (error) {
      console.error('Error fetching team nickname:', error);
      setTeamNickname('');
    }
  };

  useEffect(() => {
    const loadRegional = async () => {
      const cache = await AppCache.getData();
      if (cache?.regional) {
        setRegional(cache.regional);
      }
    };
    loadRegional();
  }, []);

  // Initialize edit data when pit report loads
  useEffect(() => {
    if (pitReport) {
      setEditedData({
        fuel_capacity: pitReport.fuel_capacity || '',
        drivetrain_type: pitReport.drivetrain_type || '',
        vision_system: pitReport.vision_system || '',
        shooter_type: pitReport.shooter_type || '',
        ground_intake: pitReport.ground_intake || false,
        outpost_intake: pitReport.outpost_intake || false,
        pit_climb_l1: pitReport.pit_climb_l1 || false,
        pit_climb_l2: pitReport.pit_climb_l2 || false,
        pit_climb_l3: pitReport.pit_climb_l3 || false,
        can_bump: pitReport.can_bump || false,
        can_trench: pitReport.can_trench || false,
      });
    }
  }, [pitReport]);

  const loadPitReport = useCallback(async (regionalOverride?: string) => {
    const regionalToUse = regionalOverride ?? regional;
    if(!team || !regionalToUse) return;

    setIsLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase
        .from('pit_reports')
        .select('*')
        .eq('team_number', Number(team))
        .eq('regional_code', regionalToUse)
        .eq('report_type', 'pit')
        .single();

      if (error) {
        console.error('Error loading pit report:', error);
        setError('No Pit Scouting data found');
        return;
      }

      if (data) {
        setPitReport(data);
      } else {
        setError('No pit scouting data found for this team');
      }
    } catch (err) {
      console.error('Error:', err);
      setError('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  }, [team, regional]);

  const loadRobotComments = useCallback(async () => {
    if (!team || !regional) return;
    try {
      const { data, error } = await supabase
        .from('robot_comments')
        .select('*')
        .eq('team_number', Number(team))
        .eq('regional_code', regional)
        .order('submitted_at', { ascending: false });

      if (error) {
        console.error('Error loading robot comments:', error);
        return;
      }
      setRobotComments(data || []);
    } catch (err) {
      console.error('Error loading robot comments:', err);
    }
  }, [team, regional]);

  // Photo viewer
  const openPhotoModal = (photoUrl: string) => {
    setSelectedPhotoUrl(photoUrl);
    setShowPhotoModal(true);
  };

  const closePhotoModal = () => {
    setShowPhotoModal(false);
    setSelectedPhotoUrl('');
  };

  const getPhotoHTML = (imageUrl: string) => {
    return `
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes">
          <style>
            body { 
              margin: 0; 
              padding: 0; 
              background: #000;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              width: 100vw;
            }
            img { 
              max-width: 100%; 
              max-height: 100%; 
              object-fit: contain;
            }
          </style>
        </head>
        <body>
          <img src="${imageUrl}" />
        </body>
      </html>
    `;
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim()) {
      setCommentError('Please enter a comment.');
      return;
    }

    setIsSubmittingComment(true);
    setCommentError(null);

    try {
      const { data: profile } = await supabase
  .from('profiles')
  .select('username')
  .eq('id', user?.id)
  .single();

const { error } = await supabase
    .from('robot_comments')
    .insert({
      team_number: Number(team),
      regional_code: regional,
      comment: newComment.trim(),
      submitter_username: profile?.username ?? 'unknown',
      submitted_at: new Date().toISOString(),
    });

      if (error) {
        console.error('Error submitting comment:', error);
        setCommentError('Failed to submit comment. Please try again.');
        return;
      }

      setNewComment('');
      setShowCommentModal(false);
      await loadRobotComments();
    } catch (err: any) {
      console.error('Error submitting comment:', err);
      setCommentError('Failed to submit comment: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSubmittingComment(false);
    }
  };


  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const cache = await AppCache.getData();
      const currentRegional = cache?.regional ?? regional;
      if(cache?.regional) {
        setRegional(cache.regional);
    }
      await Promise.all([
        loadPitReport(currentRegional),
        fetchTeamNickname(Number(team)),
        loadRobotComments(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [team, regional, loadPitReport, loadRobotComments]);

  useEffect(() => {
    if (team && regional) {
      loadPitReport();
      loadRobotComments();
    }
  }, [team, regional, loadPitReport, loadRobotComments]);

  useEffect(() => {
    if (team) {
      fetchTeamNickname(Number(team));
    }
  }, [team]);

  const handleSaveEdit = async () => {
    if (!pitReport) return;

    setIsSavingEdit(true);
    setEditError(null);

    try {
      await updatePitReport(pitReport.id, editedData);
      
      // Reload the pit report to reflect changes
      await loadPitReport();
      setIsEditing(false);
    } catch (err: any) {
      console.error('Error saving edit:', err);
      setEditError('Failed to save changes: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  if (!fontLoaded) {
    return (
      <View style={styles.container}>
        <Text>Loading fonts...</Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0071BC" />
          <Text style={[styles.text, { marginTop: 10 }]}>Loading robot data...</Text>
        </View>
      </View>
    );
  }

  if (error || !pitReport) {
    return (
      <ScrollView style={styles.contentContainer}>
        <BackButton buttonName="Home Page" />
        <View style={styles.titleContainer}>
          <Text style={styles.title}>{team} ROBOT DATA</Text>
        </View>
        {teamNickname && (
          <Text style={styles.matchesPlayed}>{teamNickname}</Text>
        )}
        <Text style={[styles.text, { color: 'red', marginTop: 20 }]}>
          {error || 'No pit scouting data available'}
        </Text>
      </ScrollView>
    );
  }

  const getClimbCapabilities = () => {
    const capabilities = [];
    if (pitReport.pit_climb_l1) capabilities.push('L1');
    if (pitReport.pit_climb_l2) capabilities.push('L2');
    if (pitReport.pit_climb_l3) capabilities.push('L3');
    return capabilities.length > 0 ? capabilities.join(', ') : 'No Climb';
  };

  const getIntakeCapabilities = () => {
    const capabilities = [];
    if (pitReport.ground_intake) capabilities.push('Ground');
    if (pitReport.outpost_intake) capabilities.push('Outpost');
    return capabilities.length > 0 ? capabilities.join(', ') : 'N/A';
  };

  const getTerrainCapabilities = () => {
    const capabilities = [];
    if (pitReport.can_bump) capabilities.push('Bump');
    if (pitReport.can_trench) capabilities.push('Trench');
    return capabilities.length > 0 ? capabilities.join(', ') : 'N/A';
  };

  const pitComments = pitReport.pit_comments || "No comments available";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView 
        style={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing}
            onRefresh={() => {
              onRefresh();
            }}
          /> 
        }
      > 
        <BackButton buttonName="Home Page" />

        <View style={styles.titleContainer}>
          <Text style={styles.title}>{team} ROBOT DATA</Text>
          {isMentor && (
            <TouchableOpacity 
              onPress={() => {
                if (isEditing) {
                  setIsEditing(false);
                  setEditError(null);
                } else {
                  setIsEditing(true);
                }
              }}
              style={styles.editButton}
            >
              <Image
                source={require("../../../../../assets/images/editpencil4x.png")}
                style={styles.editButtonImage}
              />
            </TouchableOpacity>
          )}
        </View>
        {teamNickname && (
          <Text style={styles.matchesPlayed}>{teamNickname}</Text>
        )}

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/fuel capacity 4x.png")}
              style={styles.StairsContainer}
            />
          </View>
          <Text style={styles.text}>Fuel Capacity:</Text>
          {isEditing ? (
            <TextInput
              style={styles.editInput}
              placeholder="Enter fuel capacity"
              placeholderTextColor="#999"
              value={editedData.fuel_capacity}
              onChangeText={(text) => setEditedData({ ...editedData, fuel_capacity: text })}
            />
          ) : (
            <Text style={styles.textsmall}>{pitReport.fuel_capacity || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/intake 4x.png")}
              style={styles.VisionaryContainer}
            />
          </View>
          <Text style={styles.text}>Intake:</Text>
          {isEditing ? (
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.ground_intake && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, ground_intake: !editedData.ground_intake })}
              >
                <Text style={[styles.toggleText, editedData.ground_intake && styles.toggleTextActive]}>Ground</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.outpost_intake && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, outpost_intake: !editedData.outpost_intake })}
              >
                <Text style={[styles.toggleText, editedData.outpost_intake && styles.toggleTextActive]}>Outpost</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.textsmall}>{getIntakeCapabilities()}</Text>
          )}
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/climb icon 4x.png")}
              style={styles.VisionaryContainer}
            />
          </View>
          <Text style={styles.text}>Climb:</Text>
          {isEditing ? (
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.pit_climb_l1 && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, pit_climb_l1: !editedData.pit_climb_l1 })}
              >
                <Text style={[styles.toggleText, editedData.pit_climb_l1 && styles.toggleTextActive]}>L1</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.pit_climb_l2 && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, pit_climb_l2: !editedData.pit_climb_l2 })}
              >
                <Text style={[styles.toggleText, editedData.pit_climb_l2 && styles.toggleTextActive]}>L2</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.pit_climb_l3 && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, pit_climb_l3: !editedData.pit_climb_l3 })}
              >
                <Text style={[styles.toggleText, editedData.pit_climb_l3 && styles.toggleTextActive]}>L3</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.textsmall}>{getClimbCapabilities()}</Text>
          )}
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/drive 4x.png")}
              style={styles.DriveTrainContainer}
            />
          </View>
          <Text style={styles.text}>Drive Train:</Text>
          {isEditing ? (
            <TextInput
              style={styles.editInput}
              placeholder="Enter drive train type"
              placeholderTextColor="#999"
              value={editedData.drivetrain_type}
              onChangeText={(text) => setEditedData({ ...editedData, drivetrain_type: text })}
            />
          ) : (
            <Text style={styles.textsmall}>{pitReport.drivetrain_type || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/terrain 4x.png")}
              style={styles.DriveTrainContainer}
            />
          </View>
          <Text style={styles.text}>Terrain:</Text>
          {isEditing ? (
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.can_bump && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, can_bump: !editedData.can_bump })}
              >
                <Text style={[styles.toggleText, editedData.can_bump && styles.toggleTextActive]}>Bump</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, editedData.can_trench && styles.toggleActive]}
                onPress={() => setEditedData({ ...editedData, can_trench: !editedData.can_trench })}
              >
                <Text style={[styles.toggleText, editedData.can_trench && styles.toggleTextActive]}>Trench</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.textsmall}>{getTerrainCapabilities()}</Text>
          )}
        </View>
        
          
        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/vision 4x.png")}
              style={styles.VisionaryContainer}
            />
          </View>
          <Text style={styles.text}>Vision:</Text>
          {isEditing ? (
            <TextInput
              style={styles.editInput}
              placeholder="Enter vision system"
              placeholderTextColor="#999"
              value={editedData.vision_system}
              onChangeText={(text) => setEditedData({ ...editedData, vision_system: text })}
            />
          ) : (
            <Text style={styles.textsmall}>{pitReport.vision_system || 'N/A'}</Text>
          )}
        </View>
        
        <View style={styles.textWithBoxContainer}>
  <View style={styles.roundedBox}>
    <Image
      source={require("../../../../../assets/images/Shooter.png")}
      style={styles.VisionaryContainer}
    />
  </View>
  <Text style={styles.text}>Shooter:</Text>
  {isEditing ? (
    <TextInput
      style={styles.editInput}
      placeholder="Enter shooter type"
      placeholderTextColor="#999"
      value={editedData.shooter_type}
      onChangeText={(text) => setEditedData({ ...editedData, shooter_type: text })}
    />
  ) : (
    <Text style={styles.textsmall}>{pitReport.shooter_type || 'N/A'}</Text>
  )}
</View>
        

        {/* Edit Error Message */}
        {editError && (
          <View style={styles.editErrorBox}>
            <Text style={styles.editErrorText}>{editError}</Text>
          </View>
        )}

        {/* Save/Cancel Buttons */}
        {isEditing && (
          <View style={styles.editButtonsContainer}>
            <TouchableOpacity
              style={styles.cancelEditButton}
              onPress={() => {
                setIsEditing(false);
                setEditError(null);
              }}
              disabled={isSavingEdit}
            >
              <Text style={styles.cancelEditButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveEditButton, isSavingEdit && { opacity: 0.6 }]}
              onPress={handleSaveEdit}
              disabled={isSavingEdit}
            >
              <Text style={styles.saveEditButtonText}>{isSavingEdit ? 'Saving...' : 'Save Changes'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Pit Comments */}
        <View style={{ marginTop: '4%' }}>
          <Text style={styles.Commenttext}>Comments</Text>
          <View style={styles.commentBox}>
            <Text style={styles.textComment}>{pitComments}</Text>
            {pitComments !== "No comments available" && pitReport?.submitter_username && (
              <Text style={styles.commentSubmitter}>
                - {pitReport?.submitter_username}, {new Date(pitReport?.submitted_at || "").toLocaleDateString()}
              </Text>
            )}
          </View>
        </View>

        {/* Driver Comments Section */}
        <View style={{ marginTop: '4%' }}>
          <View style={styles.commentsSectionHeader}>
            <Text style={styles.Commenttext}>Driver Notes</Text>
            {isDriver && (
              <TouchableOpacity
                style={styles.addCommentButton}
                onPress={() => {
                  setCommentError(null);
                  setNewComment('');
                  setShowCommentModal(true);
                }}
              >
                <Text style={styles.addCommentButtonText}>+</Text>
              </TouchableOpacity>
            )}
          </View>

          {robotComments.length === 0 ? (
            <View style={styles.commentBox}>
              <Text style={styles.textComment}>No driver notes available</Text>
            </View>
          ) : (
            robotComments.map((comment) => (
              <View key={comment.id} style={styles.commentBox}>
                <Text style={styles.textComment}>{comment.comment}</Text>
                <Text style={styles.commentSubmitter}>
                  - {comment.submitter_username}, {new Date(comment.submitted_at).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Robot Photos */}
        {pitReport.robot_photo_url && (
          <View style={{ marginTop: '4%', marginBottom: '4%' }}>
            <Text style={styles.Commenttext}>Robot Photos</Text>
            <View style={styles.photosGrid}>
              {pitReport.robot_photo_url.split(',').filter(url => url.trim()).map((photoUrl, index) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => openPhotoModal(photoUrl.trim())}
                  activeOpacity={0.7}
                  style={styles.photoGridItem}
                >
                  <Image
                    source={{ uri: photoUrl.trim() }}
                    style={styles.gridPhotoImage}
                  />
                  <Text style={styles.photoTapHint}>Tap to view</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        <View style={{ marginTop: '4%', marginBottom: '4%' }} />
      </ScrollView>

      {/* Add Comment Modal */}
      <Modal
        visible={showCommentModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCommentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Add Driver Note</Text>
            <Text style={styles.modalSubtitle}>Team {team}</Text>

            <TextInput
              style={styles.commentInput}
              placeholder="Enter your note here..."
              placeholderTextColor="#BDBDBD"
              value={newComment}
              onChangeText={(text) => setNewComment(text.slice(0, 100))}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoFocus
            />
            <Text style={styles.charCount}>{newComment.length}/100</Text>

            {commentError && (
              <Text style={styles.commentErrorText}>{commentError}</Text>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowCommentModal(false);
                  setNewComment('');
                  setCommentError(null);
                }}
              >
                <Text style={styles.modalCancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitButton, isSubmittingComment && { opacity: 0.6 }]}
                onPress={handleSubmitComment}
                disabled={isSubmittingComment}
              >
                {isSubmittingComment ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitButtonText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Photo Fullscreen Modal */}
      <Modal
        visible={showPhotoModal}
        transparent
        animationType="fade"
        onRequestClose={closePhotoModal}
      >
        <View style={styles.photoFullscreenOverlay}>
          <WebView
            source={{ html: getPhotoHTML(selectedPhotoUrl) }}
            style={styles.webview}
            scalesPageToFit={true}
            scrollEnabled={true}
            pinchZoomEnabled={true}
            startInLoadingState={false}
          />

          <TouchableOpacity
            style={styles.photoFullscreenClose}
            onPress={closePhotoModal}
            activeOpacity={0.7}
          >
            <Text style={styles.photoFullscreenCloseText}>✕</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    padding: 25,
  },
  contentContainer: {
    padding: 25,
    flexGrow: 1,
    flex: 1,
    marginTop: "-5%",
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 50,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: "-5%",
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
    marginTop: 20,
  },
  matchesPlayed: {
    fontFamily: 'Inter',
    fontSize: 20,
    color: '#000',
    textAlign: 'left',
    marginTop: "-5%",
    marginBottom: "5%",
  },
  text: {
    fontFamily: 'InterBold',
    fontSize: 20,
    color: '#0071BC',
    marginLeft: "5%",
  },
  textWithBoxContainer: {
    flexDirection: "row",
    alignItems: "center",
    width: '100%',
    marginBottom: '4%',
  },
  roundedBox: {
    backgroundColor: "#0071BC",
    borderRadius: 8,
    width: 70,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
  },
  StairsContainer: {
    width: 55,
    height: 55,
  },
  VisionaryContainer: {
    width: 55,
    height: 55,
  },
  DriveTrainContainer: {
    width: 55,
    height: 55,
  },
  textsmall: {
    fontFamily: 'Inter',
    fontSize: 20,
    color: '#000000',
    marginLeft: "3%",
    flex: 1,
    flexWrap: 'wrap',
  },
  photoWrapper: {
    width: '100%',
    height: undefined,
    aspectRatio: 1,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
  },
  photoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photosGrid: {
    flexDirection: 'column',
    gap: 15,
    paddingVertical: 5,
  },
  photoGridItem: {
    width: '100%',
    height: 350,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
  },
  gridPhotoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    borderRadius: 10,
  },
  textComment: {
    fontFamily: 'Inter',
    fontSize: 18,
    color: '#000',
    lineHeight: 20,
  },
  Commenttext: {
    fontFamily: "InterBold",
    fontSize: 22,
    color: "#0071BC",
    marginBottom: 8,
    textAlign: 'left',
  },
  commentBox: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
  },
  commentSubmitter: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#666',
    marginTop: 8,
  },

  // Comments section header (title + add button)
  commentsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addCommentButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0071BC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  addCommentButtonText: {
    color: '#fff',
    fontSize: 20,
    lineHeight: 22,
    fontFamily: 'InterBold',
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  modalContainer: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: '40%',
  },
  modalTitle: {
    fontFamily: 'InterBold',
    fontSize: 22,
    color: '#0071BC',
    marginBottom: 2,
  },
  modalSubtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  commentInput: {
    borderWidth: 2,
    borderColor: '#BDBDBD',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    fontFamily: 'Inter',
    color: '#000',
    minHeight: 50,
    backgroundColor: '#fafafa',
  },
  charCount: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#999',
    textAlign: 'right',
    marginTop: 4,
  },
  commentErrorText: {
    fontFamily: 'Inter',
    fontSize: 13,
    color: 'red',
    marginBottom: 8,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalCancelButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    backgroundColor: "#BDBDBD",
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelButtonText: {
    fontFamily: 'InterBold',
    fontSize: 15,
    color: '#fff',
  },
  modalSubmitButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#0071BC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitButtonText: {
    fontFamily: 'InterBold',
    fontSize: 15,
    color: '#fff',
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'transparent',
    marginLeft: 10,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonImage: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },
  editInput: {
    flex: 1,
    marginLeft: '3%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    borderRadius: 10,
    fontSize: 16,
    color: '#000',
    fontFamily: 'Inter',
    height: 45,
  },
  toggleContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginLeft: '3%',
    flex: 1,
  },
  toggleButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#0071BC',
    backgroundColor: '#0071BC',
  },
  toggleActive: {
    backgroundColor: '#041347',
    borderColor: '#041347',
  },
  toggleText: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#F5FAFA',
  },
  toggleTextActive: {
    color: '#F5FAFA',
  },
  editButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 10,
  },
  saveEditButton: {
    flex: 1,
    height: 45,
    backgroundColor: '#00BCF0',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveEditButtonText: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#fff',
  },
  cancelEditButton: {
    flex: 1,
    height: 45,
    backgroundColor: '#BDBDBD',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelEditButtonText: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#fff',
  },
  editErrorBox: {
    padding: 12,
    backgroundColor: '#ffebee',
    borderRadius: 8,
    marginVertical: 10,
  },
  editErrorText: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#D32F2F',
  },
  photoTapHint: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    fontFamily: 'InterBold',
    fontSize: 12,
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  photoFullscreenOverlay: {
    flex: 1,
    backgroundColor: '#000',
  },
  webview: {
    flex: 1,
  },
  photoFullscreenClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#0071BC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoFullscreenCloseText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
    lineHeight: 32,
  },

});

export default RobotData;