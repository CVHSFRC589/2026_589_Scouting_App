import AsyncStorage from '@react-native-async-storage/async-storage';
import {router} from "expo-router";
import BackButton from '@/components/BackButton';
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, TouchableOpacity, Modal, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import SuccessModal from '../../../../../components/SuccessModal';
import ConfirmationModal from '../../../../../components/ConfirmationModal';
import ProgressBar from '../../../../../components/ProgressBar'
import { submitMatchReport } from '../../../../../services/scoutingService';
import { useScoutingReport } from '@/components/ScoutingReportContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

type Data = {
    key: string,
    value: number,
}

const MATCH_DRAFT_KEYS = [
  'tM', 'mN', 'sTP',
  'aFS', 'aFP', 'aL1', 'aF1',
  'tFS', 'tFP', 'tL1', 'tL2', 'tL3', 'tF1', 'tF2', 'tF3',
  'dr', 'dis', 'nS', 'mal', 'def', 'cm',
];
const RATINGS: number[] = [1, 2, 3, 4, 5];

const Post = () => {
  const { user } = useAuth();

  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showSubmitError, setShowSubmitError] = useState(false);
  const [submitErrorMessage, setSubmitErrorMessage] = useState('');
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [driverRating, setDriverRating] = useState<number>(3);
  const handleRatingPress = (rating: number) => {
    setDriverRating(rating);
    // Save immediately to AsyncStorage
    void AsyncStorage.setItem('dr', JSON.stringify(rating));
  };

  const {scoutingReport} = useScoutingReport();
  
  const [dis, setDis] = useState<number>(0);
  const [nS, setNS] = useState<number>(0);
  const [mal, setMal] = useState<number>(0);
  const [def, setDef] = useState<number>(0);
  const disabled = dis === 1;
  const noshow = nS === 1;
  const malfunction = mal === 1;
  const defense = def === 1;
  const data: Data[] = [
    {key: 'dr', value: driverRating},
    {key: 'dis', value: dis},
    {key: 'nS', value: nS},
    {key: 'mal', value: mal},
    {key: 'def', value: def},
  ];

  const clearMatchDraft = async () => {
    try {
      await AsyncStorage.multiRemove(MATCH_DRAFT_KEYS);
    } catch(error) {
      console.error('Unable to clear the submitted match draft:', error);
    }
  }
  

  useEffect(() => {
    const loadStorage = async () => {
      try {
        const stored = Object.fromEntries(
          await AsyncStorage.multiGet(['cm', 'dr', 'dis', 'nS', 'mal', 'def']),
        );
        const readNumber = (key: string, fallback: number) => {
          const value = stored[key];
          if (value === null || value === undefined) return fallback;
          const parsed = Number(JSON.parse(value));
          return Number.isFinite(parsed) ? parsed : fallback;
        };

        setText(stored.cm ?? '');
        const parsedDR = readNumber('dr', 3);
        setDriverRating(parsedDR);
        setDis(readNumber('dis', 0));
        setNS(readNumber('nS', 0));
        setMal(readNumber('mal', 0));
        setDef(readNumber('def', 0));
      } catch (storageError) {
        console.error('Unable to restore the post-match draft:', storageError);
      }
    };

    void loadStorage();
  }, []);

const handleSubmit = async () => {
    if (isSubmitting) return;

    setIsSubmitting(true);

    try {
      const username = user?.user_metadata?.username 
        || user?.email?.split('@')[0] 
        || '';

      if (!username) {
        throw new Error('Could not determine username from user object');
      }

      const finalReport = {
        ...scoutingReport,
        driver_rating: driverRating,
        was_disabled: disabled,
        was_no_show: noshow,
        played_defense: defense,
        had_malfunction: malfunction,
        match_comments: text,
        report_type: 'match' as const,
        submitter_username: username
      };

      await submitMatchReport(finalReport);

      const { error: lockCleanupError } = await supabase
        .from('match_locks')
        .delete()
        .eq('team_number', scoutingReport.team_number)
        .eq('match_number', scoutingReport.match_number)
        .eq('regional_code', scoutingReport.regional_code);
      if (lockCleanupError) {
        console.warn('Unable to clear the match lock:', lockCleanupError.message);
      }

      const { error: progressCleanupError } = await supabase
        .from('in_progress_reports')
        .delete()
        .eq('team_number', scoutingReport.team_number)
        .eq('match_number', scoutingReport.match_number)
        .eq('regional_code', scoutingReport.regional_code);
      if (progressCleanupError) {
        console.warn(
          'Unable to clear the in-progress report:',
          progressCleanupError.message,
        );
      }

      await clearMatchDraft();
      setShowReceipt(true);

    } catch(error: unknown) {
      console.error('Submission failed: ', error);

      const message = error instanceof Error
        ? error.message
        : 'Unknown error occurred';
      const normalizedMessage = message.toLowerCase();
      let userMessage = `Submission failed: ${message}`;

      if (
        normalizedMessage.includes('network') ||
        normalizedMessage.includes('reach') ||
        normalizedMessage.includes('timed out')
      ) {
        userMessage = 'No internet connection. Please check your connection and try again.';
      } else if (normalizedMessage.includes('duplicate')) {
        userMessage = 'This report may have already been submitted. Check with your lead.';
      } else if (
        normalizedMessage.includes('required') ||
        normalizedMessage.includes('username')
      ) {
        userMessage = 'Username not found. Please log out and log back in.';
      } else if (
        normalizedMessage.includes('401') ||
        normalizedMessage.includes('unauthorized') ||
        normalizedMessage.includes('row-level') ||
        normalizedMessage.includes('permission denied')
      ) {
        userMessage = 'Authentication error. Please restart the app or contact a mentor.';
      }

      setSubmitErrorMessage(userMessage);
      setShowSubmitError(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
    <ScrollView>
    <View style={styles.container}>
      <BackButton buttonName="Previous step" datas={data} saveDraft comment={text} />
      <ProgressBar currentStep="Post" />
      <Text style={styles.title}>Post Game</Text>
      <Text style={styles.subtitle}>Driver Rating</Text>
      <View style={styles.line}></View>

        <View style={styles.numberContainer}>
          {RATINGS.map((rating) => (
            <Pressable
              key={rating}
              onPress={() => {
                handleRatingPress(rating);
              }}
              style={[
                styles.ratingButton,
                driverRating === rating && styles.ratingButtonActive
              ]}
            >
              <Text style={[
                styles.ratingButtonText,
                driverRating === rating && styles.ratingButtonTextActive
              ]}>
                {rating}
              </Text>
            </Pressable>
          ))}
        </View>     

      <Text style={styles.subtitle}>Quick Tags</Text>
      <View style={styles.line}></View>

      <View style={styles.quickTagsContainer}>
          <View style={styles.column}>
            <Pressable
              onPress={() => {
                const newVal = disabled ? 0 : 1;
                setDis(newVal);
                void AsyncStorage.setItem('dis', JSON.stringify(newVal));
              }}
              style={[styles.quickTagBox, disabled && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Disabled</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const newVal = noshow ? 0 : 1;
                setNS(newVal);
                void AsyncStorage.setItem('nS', JSON.stringify(newVal));
              }}
              style={[styles.quickTagBox, noshow && styles.pressed]}
            >
              <Text style={styles.quickTagText}>No Show</Text>
            </Pressable>
            </View>
            <View style={styles.column}>
            <Pressable
              onPress={() => {
                const newVal = malfunction ? 0 : 1;
                setMal(newVal);
                void AsyncStorage.setItem('mal', JSON.stringify(newVal));
              }}
              style={[styles.quickTagBox, malfunction && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Malfunction</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const newVal = defense ? 0 : 1;
                setDef(newVal);
                void AsyncStorage.setItem('def', JSON.stringify(newVal));
              }}
              style={[styles.quickTagBox, defense && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Defense</Text>
            </Pressable>
          </View>
      </View>

      <Text style={styles.subtitle}>Comments</Text>
      <View style={styles.commentsLine}></View>

      <TextInput
        style={styles.dropdownButton}
        placeholder="Enter Comments"
        value={text}
        onChangeText={(value) => {
          setText(value);
          void AsyncStorage.setItem('cm', value);
        }}
      />

      <TouchableOpacity
        style={[styles.buttonSubmit]}
        onPress={() => {
          setShowConfirmation(true);
        }}
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonDisabled}>Submit Report</Text>
        )}
      </TouchableOpacity>

      <ConfirmationModal
        visible={showConfirmation}
        title="Submit Report?"
        message=""
        confirmText="Submit"
        cancelText="Cancel"
        onConfirm={() => {
          setShowConfirmation(false);
          void handleSubmit();
        }}
        onCancel={() => {
          setShowConfirmation(false);
        }}
      />

      <SuccessModal
        visible={showReceipt}
        title="Report Submitted!"
        onDismiss={() => {
          setShowReceipt(false);
          router.replace("/(login)/home");
        }}
      />

      <Modal
        visible={showSubmitError}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowSubmitError(false);
        }}
      >
        <View style={styles.errorModalOverlay}>
          <View style={styles.errorModalContent}>
            <View style={styles.errorModalHeader}>
              <Text style={styles.errorModalTitle}>Submission Failed</Text>
            </View>
            <Text style={styles.errorModalMessage}>{submitErrorMessage}</Text>
            <View style={styles.errorModalButtons}>
              <TouchableOpacity
                style={styles.errorModalButtonRetry}
                onPress={() => {
                  setShowSubmitError(false);
                }}
              >
                <Text style={styles.errorModalButtonText}>Try Again</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.errorModalButtonHome}
                onPress={() => {
                  setShowSubmitError(false);
                  router.replace("/(login)/home");
                }}
              >
                <Text style={styles.errorModalButtonText}>Go Home</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  </ScrollView>
  </KeyboardAvoidingView>
  );
};


const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    padding: 25,
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    marginBottom: 0,
    textAlign: "left",
  },
  subtitle: {
    fontFamily: "InterBold",
    fontSize: 32,
    marginBottom: 10,
    marginTop: 20,
    textAlign: "left",
    color: "#0071BC",
  },
  line: {
    width: "100%",
    height: 2,
    backgroundColor: "#000",
    marginBottom: 30,
    marginTop: -10,
    borderRadius: 5,
  },
  sliderContainer: {
    position: "relative",
    alignItems: "center",
    marginTop: 0,
    marginBottom: 10,
  },
  track: {
    width: '100%',
    height: 7,
    borderRadius: 5,
    backgroundColor: "#d3d3d3",
    position: "relative",
    marginLeft: '-3%',
  },
  tick: {
    width: 2,
    height: 6.5,
    position: "absolute",
    backgroundColor: "#000000",
  },
  thumb: {
    width: 20,
    height: 20,
    backgroundColor: "#0071BC",
    borderRadius: 10,
    position: "absolute",
    top: -7.5,
    left: -7,
  },
  numberContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: '100%',
    marginTop: "-5%",
    gap: 8,
  },
  ratingButton: {
    flex: 1,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#d3d3d3",
    borderRadius: 8,
  },
  ratingButtonActive: {
    backgroundColor: "#0071BC",
  },
  ratingButtonText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#666",
  },
  ratingButtonTextActive: {
    color: "#fff",
  },
  ratingDisplay: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
    marginBottom: 5,
  },
  ratingValue: {
    fontFamily: "InterBold",
    fontSize: 36,
    color: "#0071BC",
  },
  text: {
    fontFamily: "InterBold",
    fontSize: 14,
    textAlign: "center",
    color: "#000000",
  },
  quickTagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: -20,
    rowGap: '1%',
    marginBottom: -10, 
  },
  column: {
    width: "49%",
    marginBottom: 5,
    alignItems: "center",
  },
  quickTagBox: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0071BC",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#F5FAFA",
  },
  pressed: {
    backgroundColor: "#041347",
  },
  tagInput: {
    marginTop: 5,
    padding: 5,
    width: "100%",
    borderWidth: 1,
    borderColor: "#d3d3d3",
    borderRadius: 5,
    textAlign: "center",
  },
  dropdownButton: {
      height: 45,
      width: '100%',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: '#BDBDBD',
      borderRadius: 10,
      paddingHorizontal: 10,
      backgroundColor: '#fff',
  },
  buttonSubmit: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 200,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#00BCF0",
    marginTop: 40,
    alignSelf: 'center',
  },
  buttonText: {
    fontFamily: 'InterBold',
    fontSize: 15,
    color: '#fff',
  },
  submitButtonDisabled: {
    color: "#FFF",
    fontWeight: 'bold',
  },
  commentsLine: {
    width: "100%",
    height: 2,
    backgroundColor: "#000",
    marginBottom: 10,
    marginTop: -10,
    borderRadius: 5,
  },
  errorModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  errorModalHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  errorModalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#D32F2F',
  },
  errorModalMessage: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  errorModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  errorModalButtonRetry: {
    flex: 1,
    backgroundColor: '#00BCF0',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  errorModalButtonHome: {
    flex: 1,
    backgroundColor: '#D32F2F',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  errorModalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default Post;
