import { Link, router, useLocalSearchParams, useRouter } from "expo-router";
import BackButton from "../../../../backButton";
import { useFonts } from "expo-font";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, PanResponder, Pressable, TextInput, Dimensions, ScrollView, TouchableOpacity, Modal, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import SuccessModal from '../../../../../components/SuccessModal';
import { inputStyles } from "@/styles/common";
import ProgressBar from '../../../../../components/ProgressBar'
import { robotApiService } from "@/data/processing";
import { submitMatchReport, SubmissionReceipt } from '../../../../../services/scoutingService';
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import { useAuth } from '@/contexts/AuthContext';

const Post = () => {
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    team_num: string;
    match_number: string;
    regional: string;
  }>();


  // Removed validation - allow page to load without parameters for testing
  useEffect(() => {
    // Optional: Just log the parameters for debugging
    console.log('Post-Game Parameters:', params);
  }, [params]);


  const [text, setText] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [tagNames, setTagNames] = useState(["Disabled", "No show", "Defense", "Malfunction"]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  //for submission to supabase
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showSubmitError, setShowSubmitError] = useState(false);
  const [submitErrorMessage, setSubmitErrorMessage] = useState('');


  const [driverRating, setDriverRating] = useState<number>(3);
  const pan = useRef(new Animated.Value(0)).current;
  const screenWidth = Dimensions.get('window').width;
  const trackWidth = screenWidth * 0.8;
  const ratings = [1, 2, 3, 4, 5];
  const tickSpacing = trackWidth / (ratings.length - 1);
 
  const panResponder = PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (e, gestureState) => {
          const totalDrag = gestureState.dx + pan._value;
          const clampedX = Math.max(0, Math.min(totalDrag, trackWidth));
          
          // Find nearest rating based on finger position
          const ratingIndex = Math.round(clampedX / tickSpacing);
          const snappedX = ratingIndex * tickSpacing;
          const rating = ratings[Math.min(ratingIndex, ratings.length - 1)];
          
          pan.setValue(snappedX);
          setDriverRating(rating);
        },
      onPanResponderRelease: () => {
          // Finalize position
          const finalX = pan._value;
          const ratingIndex = Math.round(finalX / tickSpacing);
          const rating = ratings[Math.min(ratingIndex, ratings.length - 1)];
          setDriverRating(rating);
        },
  });


  // Function to handle clicking on a specific rating
  const handleRatingPress = (rating: number) => {
    const ratingIndex = ratings.indexOf(rating);
    const targetPosition = ratingIndex * tickSpacing;
    pan.setValue(targetPosition);
    setDriverRating(rating);
  };
 
  const renderTicks = () => {
      return ratings.map((_, index) => (
          <View
              key={index}
              style={[
                  styles.tick,
                  {
                      left: `${(index / (ratings.length - 1)) * 100}%`,
                  },
              ]}
          />
      ));
  };


  // State for form fields
  const [disabled, set_disabled] = useState<boolean>(false);
  const [noshow, set_noshow] = useState<boolean>(false);
  const [defense, set_defense] = useState<boolean>(false);
  const [malfunction, set_malfunction] = useState<boolean>(false);
  const { scoutingReport, setScoutingReport } = useScoutingReport();


  const handleSubmit = async () => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const finalReport = {
        ...scoutingReport,
        driver_rating: driverRating,
        was_disabled: disabled,
        was_no_show: noshow,
        played_defense: defense,
        had_malfunction: malfunction,
        match_comments: text,
        report_type: 'match' as const,
        submitter_username: user?.user_metadata?.username ?? ''
      };

      //submit to supabase
      const result = await submitMatchReport(finalReport);

      setReceipt(result);
      setShowReceipt(true);
      console.log('Submission successful! Receipt: ', result);

    } catch(error: any) {
      console.error('Submission failed: ', error);

      let userMessage = 'An unexpected error occurred. Please try again.';

      if(error.message?.includes('network'))
        userMessage = 'No internet connection. Please check your connection and try again.';
      else if(error.message?.includes('duplicate'))
          userMessage = 'This report may have already been submitted. Check with a mentor.';
      else if(error.message?.includes('required'))
        userMessage = error.messsage;
      else if(error.code == '401' || error.message?.includes('unauthorized'))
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
      <BackButton buttonName="Home Page" />
      <ProgressBar currentStep="Post" />
      <Text style={styles.title}>Post Game</Text>
      <Text style={styles.subtitle}>Driver Rating</Text>
      <View style={styles.line}></View>


      {/* <View style={styles.sliderContainer}> */}
        {/* <View style={[styles.track, { width: trackWidth }]}>
            {renderTicks()}
            <Animated.View
                {...panResponder.panHandlers}
                style={[
                    styles.thumb,
                    {
                        transform: [{ translateX: pan }],
                    },
                ]}
            />
        </View> */}

        {/* <View style={styles.ratingDisplay}>
          <Text style={styles.ratingValue}>{driverRating}</Text>
        </View> */}

        <View style={styles.numberContainer}>
          {ratings.map((rating) => (
            <Pressable
              key={rating}
              onPress={() => handleRatingPress(rating)}
              style={[
                styles.ratingButton,
                driverRating === rating && styles.ratingButtonActive
              ]}
              activeOpacity={0.7}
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
      {/* </View> */}
     


      <Text style={styles.subtitle}>Quick Tags</Text>
      <View style={styles.line}></View>


      <View style={styles.quickTagsContainer}>
          <View style={styles.column}>
            <Pressable
              onPress={() => set_disabled(!disabled)}
              style={[styles.quickTagBox, disabled && styles.pressed]}
              activeOpacity={0.7}
            >
              <Text style={styles.quickTagText}>Disabled</Text>
            </Pressable>
            <Pressable
              onPress={() => set_noshow(!noshow)}
              style={[styles.quickTagBox, noshow && styles.pressed]}
              activeOpacity={0.7}
            >
              <Text style={styles.quickTagText}>No Show</Text>
            </Pressable>
            </View>
            <View style={styles.column}>
            <Pressable
              onPress={() => set_malfunction(!malfunction)}
              style={[styles.quickTagBox, malfunction && styles.pressed]}
              activeOpacity={0.7}
            >
              <Text style={styles.quickTagText}>Malfunction</Text>
            </Pressable>
            <Pressable
              onPress={() => set_defense(!defense)}
              style={[styles.quickTagBox, defense && styles.pressed]}
              activeOpacity={0.7}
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
        onChangeText={setText}
      />

      <TouchableOpacity
        style={[
          styles.buttonSubmit,
          isSubmitting && styles.submitButtonDisabled
        ]}
        onPress={handleSubmit}
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
         // <Text style={styles.submitButtonText}>Submit Report</Text>
          <Text style={styles.submitButtonDisabled}>Submit Report</Text>
        )}
      </TouchableOpacity>
      <SuccessModal
        visible={showReceipt}
        title="Report Submitted!"
        details={[
          { label: 'Confirmation ID:', value: receipt ? `#${receipt.id}` : '' },
          { label: 'Team:', value: receipt?.match_number },
          { label: 'Event:', value: receipt?.regional_code },
          { label: 'Submitted:', value: receipt?.submitted_at ? new Date(receipt.submitted_at).toLocaleTimeString() : '' },
        ]}
        onDismiss={() => {
          setShowReceipt(false);
          router.push("/(login)/home");
        }}
      />

      {/* Inline two-button error modal for submission failures */}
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
    marginBottom: -10, // Add this to reduce gap to Comments title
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