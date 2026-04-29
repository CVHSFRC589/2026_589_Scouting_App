import AsyncStorage from '@react-native-async-storage/async-storage';
import {router} from "expo-router";
import BackButton2 from "../../../../backButton2";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, Pressable, TextInput, Dimensions, ScrollView, TouchableOpacity, Modal, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import SuccessModal from '../../../../../components/SuccessModal';
import ConfirmationModal from '../../../../../components/ConfirmationModal';
import ProgressBar from '../../../../../components/ProgressBar'
import { submitMatchReport, SubmissionReceipt } from '../../../../../services/scoutingService';
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

type Data = {
    key: string,
    value: number,
}

const Post = () => {
  const { user } = useAuth();

  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [, setSubmitError] = useState<string | null>(null);
  const [showSubmitError, setShowSubmitError] = useState(false);
  const [submitErrorMessage, setSubmitErrorMessage] = useState('');
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [driverRating, setDriverRating] = useState<number>(3);
  const pan = useRef(new Animated.Value(0)).current;
  const screenWidth = Dimensions.get('window').width;
  const trackWidth = screenWidth * 0.8;
  const ratings = [1, 2, 3, 4, 5];
  const tickSpacing = trackWidth / (ratings.length - 1);

  const handleRatingPress = (rating: number) => {
    const ratingIndex = ratings.indexOf(rating);
    const targetPosition = ratingIndex * tickSpacing;
    pan.setValue(targetPosition);
    setDriverRating(rating);
    setDR(rating);
    // Save immediately to AsyncStorage
    AsyncStorage.setItem('dr', JSON.stringify(rating));
  };

  const [disabled, set_disabled] = useState<boolean>(false);
  const [noshow, set_noshow] = useState<boolean>(false);
  const [defense, set_defense] = useState<boolean>(false);
  const [malfunction, set_malfunction] = useState<boolean>(false);
  const {scoutingReport} = useScoutingReport();
  
  const [dR, setDR] = useState<number>(3);
  const [cm, setCM] = useState('');
  const [dis, setDis] = useState<number>(0);
  const [nS, setNS] = useState<number>(0);
  const [mal, setMal] = useState<number>(0);
  const [def, setDef] = useState<number>(0);
  const [data, setData] = useState<Data[]>([]);

  const handleUselessData = async () => {
    try {
        const keys = await AsyncStorage.getAllKeys();
        for(const a of keys)
        {
            if(!(a === 'sb-zrgralboiwmbunmsrehz-auth-token' || a === 'app_cache_data'))
                await AsyncStorage.removeItem(a);
        }
    } catch(error) {
        console.log(error);
    }
  }
  

  const loadStreage = async () => {
    try {
      const cm1 = await AsyncStorage.getItem('cm');
      const dR1 = await AsyncStorage.getItem('dr');
      const dis1 = await AsyncStorage.getItem('dis');
      const nS1 = await AsyncStorage.getItem('nS');
      const mal1 = await AsyncStorage.getItem('mal');
      const def1 = await AsyncStorage.getItem('def');
      if(cm1)
        setCM(cm1);
      if(dR1) {
        const parsedDR = Number(JSON.parse(dR1)) ?? 3;
        setDR(parsedDR);
        setDriverRating(parsedDR);
        // Restore slider position
        const ratingIndex = ratings.indexOf(parsedDR);
        if (ratingIndex !== -1) {
          pan.setValue(ratingIndex * tickSpacing);
        }
      }
      if(dis1)
        setDis((Number(JSON.parse(dis1))) ?? 1);
      if(nS1)
        setNS((Number(JSON.parse(nS1))) ?? 1);
      if(mal1)
        setMal((Number(JSON.parse(mal1))) ?? 1);
      if(def1)
        setDef((Number(JSON.parse(def1))) ?? 1);
    }
    catch(error) {
      console.log(error);
    }
  }

  useEffect(() => {
    loadStreage();
  })

  useEffect(() => {
    setData([
      {key: 'dr', value: dR},
      {key: 'dis', value: dis},
      {key: 'nS', value: nS},
      {key: 'mal', value: mal},
      {key: 'def', value: def},
    ])
  }, [cm, dR, dis, nS, def, mal])

  useEffect(() => {
    set_disabled(dis === 1);
  }, [dis])

  useEffect(() => {
    set_noshow(nS === 1);
  }, [nS])

  useEffect(() => {
    set_defense(def === 1);
  }, [def])

  useEffect(() => {
    set_malfunction(mal === 1);
  }, [mal])

  useEffect(() => {
    setText(cm);
    setDriverRating(dR); 
  }, [data, cm, dR])

const handleSubmit = async () => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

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

      const result = await submitMatchReport(finalReport);

      // 🔓 Delete the lock after successful submission
      await supabase
        .from('match_locks')
        .delete()
        .eq('team_number', scoutingReport.team_number)
        .eq('match_number', scoutingReport.match_number)
        .eq('regional_code', scoutingReport.regional_code);

      setReceipt(result);
      setShowReceipt(true);

    } catch(error: any) {
      console.error('Submission failed: ', error);

      let userMessage = 'You do not have the permissions to submit a report. Please contact an administrator if you believe this is an error.';

      if(error.message?.includes('network'))
        userMessage = 'No internet connection. Please check your connection and try again.';
      else if(error.message?.includes('duplicate'))
          userMessage = 'This report may have already been submitted. Check with your lead.';
      else if(error.message?.includes('required') || error.message?.includes('username'))
        userMessage = 'Username not found. Please log out and log back in.';
      else if(error.code === '401' || error.message?.includes('unauthorized'))
        userMessage = 'Authentication error. Please restart the app or contact a mentor.';

      setSubmitError(error.message || 'Unknown error occurred');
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
      <BackButton2 buttonName="Home Page" datas={data} isHome="!true" comment={cm}/>
      <ProgressBar currentStep="Post" />
      <Text style={styles.title}>Post Game</Text>
      <Text style={styles.subtitle}>Driver Rating</Text>
      <View style={styles.line}></View>

        <View style={styles.numberContainer}>
          {ratings.map((rating) => (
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
                set_disabled(!disabled);
                setDis(newVal);
                AsyncStorage.setItem('dis', JSON.stringify(newVal));
              }}
              style={[styles.quickTagBox, disabled && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Disabled</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const newVal = noshow ? 0 : 1;
                set_noshow(!noshow);
                setNS(newVal);
                AsyncStorage.setItem('nS', JSON.stringify(newVal));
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
                set_malfunction(!malfunction);
                setMal(newVal);
                AsyncStorage.setItem('mal', JSON.stringify(newVal));
              }}
              style={[styles.quickTagBox, malfunction && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Malfunction</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const newVal = defense ? 0 : 1;
                set_defense(!defense);
                setDef(newVal);
                AsyncStorage.setItem('def', JSON.stringify(newVal));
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
          setCM(value);
          AsyncStorage.setItem('cm', value);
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
          handleSubmit();
          handleUselessData();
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
          router.push("/(login)/home");
        }}
      />

      <Modal
        visible={showSubmitError}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowSubmitError(false);
          setSubmitError(null);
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
                  setSubmitError(null);
                }}
              >
                <Text style={styles.errorModalButtonText}>Try Again</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.errorModalButtonHome}
                onPress={() => {
                  setShowSubmitError(false);
                  router.push("/(login)/home");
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