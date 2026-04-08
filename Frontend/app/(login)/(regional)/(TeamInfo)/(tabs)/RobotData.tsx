import { useEffect, useState, useCallback } from "react";
import { View, Image, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, Modal, Dimensions } from "react-native";
import { useGlobalSearchParams } from "expo-router";
import { useFonts } from "expo-font";
import { supabase } from "@/lib/supabase";
import BackButton from "@/app/backButton";
import AppCache from "@/data/cache";
import { tbaService } from "@/data/tbaService";
import { useAuth } from "@/contexts/AuthContext";

interface PitReport {
  id: number;
  submitter_username: string;
  submitted_at: string;
  report_type: 'pit';
  team_number: number;
  regional_code: string;
  vision_system: string;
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

  // Comments state
  const [robotComments, setRobotComments] = useState<RobotComment[]>([]);
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Photo modal state
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);

  const roles: string[] = user?.app_metadata?.roles ?? [];
  const isDriver = roles.includes('driver');
  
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

  const loadPitReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase
        .from('pit_reports')
        .select('*')
        .eq('team_number', Number(team))
        .eq('regional_code', regional)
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
    if (pitReport.pit_no_climb) capabilities.push('No Climb');
    return capabilities.length > 0 ? capabilities.join(', ') : 'N/A';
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
      <ScrollView style={styles.contentContainer}>
        <BackButton buttonName="Home Page" />

        <View style={styles.titleContainer}>
          <Text style={styles.title}>{team} ROBOT DATA</Text>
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
          <Text style={styles.text}>Fuel Capacity: </Text>
          <Text style={styles.textsmall}>{pitReport.fuel_capacity || 'N/A'}</Text>
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/intake 4x.png")}
              style={styles.VisionaryContainer}
            />
          </View>
          <Text style={styles.text}>Intake:</Text>
          <Text style={styles.textsmall}>{getIntakeCapabilities()}</Text>
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/climb icon 4x.png")}
              style={styles.VisionaryContainer}
            />
          </View>
          <Text style={styles.text}>Climb:</Text>
          <Text style={styles.textsmall}>{getClimbCapabilities()}</Text>
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/drive 4x.png")}
              style={styles.DriveTrainContainer}
            />
          </View>
          <Text style={styles.text}>Drive Train:</Text>
          <Text style={styles.textsmall}>{pitReport.drivetrain_type || 'N/A'}</Text>
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/terrain 4x.png")}
              style={styles.DriveTrainContainer}
            />
          </View>
          <Text style={styles.text}>Terrain:</Text>
          <Text style={styles.textsmall}>{getTerrainCapabilities()}</Text>
        </View>

        <View style={styles.textWithBoxContainer}>
          <View style={styles.roundedBox}>
            <Image
              source={require("../../../../../assets/images/vision 4x.png")}
              style={styles.VisionaryContainer}
            />
          </View>
          <Text style={styles.text}>Vision:</Text>
          <Text style={styles.textsmall}>{pitReport.vision_system || 'N/A'}</Text>
        </View>

        {/* Pit Comments */}
        <View style={{ marginTop: 20 }}>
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
        <View style={{ marginTop: 20 }}>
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
          <View style={{ marginTop: 20, marginBottom: 20 }}>
            <Text style={styles.Commenttext}>Robot Photos</Text>
            <View style={styles.photosGrid}>
              {pitReport.robot_photo_url.split(',').filter(url => url.trim()).map((photoUrl, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.photoGridItem}
                  onPress={() => {
                    setSelectedPhotoIndex(index);
                    setShowPhotoModal(true);
                  }}
                >
                  <Image
                    source={{ uri: photoUrl.trim() }}
                    style={styles.gridPhotoImage}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        <View style={{ marginTop: 20, marginBottom: 20 }} />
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

      {/* Expanded Photo Modal */}
      {pitReport?.robot_photo_url && selectedPhotoIndex !== null && (
        <Modal
          visible={showPhotoModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPhotoModal(false)}
        >
          <View style={styles.expandedPhotoOverlay}>
            {selectedPhotoIndex !== null && (
              <View
                style={[
                  styles.expandedPhotoSquareContainer,
                  {
                    width: Math.min(Dimensions.get('window').width - 40, Dimensions.get('window').height - 200),
                    height: Math.min(Dimensions.get('window').width - 40, Dimensions.get('window').height - 200),
                  },
                ]}
              >
                <Image
                  source={{ uri: pitReport.robot_photo_url.split(',').filter(url => url.trim())[selectedPhotoIndex] }}
                  style={styles.expandedPhotoImage}
                  resizeMode="cover"
                />
              </View>
            )}
            <TouchableOpacity
              style={styles.closePhotoButton}
              onPress={() => setShowPhotoModal(false)}
            >
              <Text style={styles.closePhotoButtonText}>✕</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.expandedPhotoBackdrop}
              onPress={() => setShowPhotoModal(false)}
            />
          </View>
        </Modal>
      )}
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
    marginBottom: 15,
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 5,
  },
  photoGridItem: {
    width: '31%',
    aspectRatio: 1,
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
  expandedPhotoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  expandedPhotoSquareContainer: {
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  expandedPhotoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    aspectRatio: 1,
  },
  closePhotoButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FF4444',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 100,
  },
  closePhotoButtonText: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
  },
  expandedPhotoBackdrop: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
});

export default RobotData;