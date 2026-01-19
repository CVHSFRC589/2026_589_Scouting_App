import { Link, router, useLocalSearchParams, useRouter } from "expo-router";
import BackButton from "../../../../backButton";
import { useFonts } from "expo-font";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, PanResponder, Pressable, TextInput, Dimensions, ScrollView, Alert } from "react-native";
import ProgressBar from '../../../../../components/ProgressBar'
import { robotApiService } from "@/data/processing";




const Post = () => {
  const params = useLocalSearchParams<{
    team_num: string;
    match_num: string;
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




  const pan = useRef(new Animated.Value(0)).current;
  const valueRef = useRef(50);
  const min = 0;
  const max = 100;
  const screenWidth = Dimensions.get('window').width;
  const trackPadding = 20;
  const trackWidth = screenWidth * 0.8;
  const tickCount = 5;
  const tickSpacing = (trackWidth) / (tickCount-1);
 
  const panResponder = PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (e, gestureState) => {
          let newX = gestureState.dx + pan._value;
          if (newX < 0) newX = 0;
          if (newX > trackWidth) newX = trackWidth;
     
          // Move smoothly without snapping during drag
          pan.setValue(newX);
         
          const calculatedRating = Math.round((newX / trackWidth) * 9) + 1;
          valueRef.current = calculatedRating;
          setDriverRating(calculatedRating);
        },
      onPanResponderRelease: () => {
          // Snap to nearest tick only on release
          const nearestTick = Math.round(pan._value / tickSpacing) * tickSpacing;
          Animated.spring(pan, {
              toValue: nearestTick,
              useNativeDriver: false,
              tension: 100,
              friction: 10,
          }).start();
         
          const calculatedRating = Math.round((nearestTick / trackWidth) * 9) + 1;
          valueRef.current = calculatedRating;
          setDriverRating(calculatedRating);
        },
  });


  // Function to handle clicking on a specific rating
  const handleRatingPress = (rating: number) => {
    const targetPosition = ((rating - 1) / 9) * trackWidth;
    Animated.spring(pan, {
      toValue: targetPosition,
      useNativeDriver: false,
      tension: 75,
      friction: 10,
    }).start();
    setDriverRating(rating);
    valueRef.current = rating;
  };
 
  const renderTicks = () => {
      return Array.from({ length: tickCount }).map((_, index) => {
          return (
              <View
                  key={index}
                  style={[
                      styles.tick,
                      {
                          left: `${(index / (tickCount - 1)) * 100}%`,
                      },
                  ]}
              />
          );
      });
  };


  // State for form fields
  const [disabled, set_disabled] = useState<boolean>(false);
  const [noshow, set_noshow] = useState<boolean>(false);
  const [defense, set_defense] = useState<boolean>(false);
  const [malfunction, set_malfunction] = useState<boolean>(false);
  const [driverRating, setDriverRating] = useState<number>(5);


  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);


    try {
      // Log the data instead of submitting to API (for testing)
      const postGameData = {
        team_num: params.team_num ? parseInt(params.team_num) : 0,
        match_num: params.match_num ? parseInt(params.match_num) : 0,
        regional: params.regional || 'test',
        driverRating: driverRating,
        disabled: disabled,
        defence: defense,
        malfunction: malfunction,
        noShow: noshow,
        comments: text,
      };


      console.log('Post-Game Data:', postGameData);


      // Simulate successful submission
      Alert.alert('Success', 'Post-game data logged successfully (API not connected)');
     
      // Navigate back to home
      router.push("/(login)/home");
    } catch (error) {
      Alert.alert(
        'Error',
        'Something went wrong. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <ScrollView>
    <View style={styles.container}>
      <BackButton buttonName="Home Page" />
      <ProgressBar currentStep="Post" />
      <Text style={styles.title}>Post-Game</Text>
      <Text style={styles.subtitle}>Driver Rating</Text>
      <View style={styles.line}></View>


      <View style={styles.sliderContainer}>
        <View style={[styles.track, { width: trackWidth }]}>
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
        </View>


        <View style={styles.numberContainer}>
          <Text style={styles.text}>1</Text>
          <Text style={styles.text}>2</Text>
          <Text style={styles.text}>3</Text>
          <Text style={styles.text}>4</Text>
          <Text style={styles.text}>5</Text>
        </View>
      </View>
     


      <Text style={styles.subtitle}>Quick Tags</Text>
      <View style={styles.line}></View>


      <View style={styles.quickTagsContainer}>
          <View style={styles.column}>
            <Pressable
              onPress={() => set_disabled(!disabled)}
              style={[styles.quickTagBox, disabled && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Disabled</Text>
            </Pressable>
            <Pressable
              onPress={() => set_noshow(!noshow)}
              style={[styles.quickTagBox, noshow && styles.pressed]}
            >
              <Text style={styles.quickTagText}>No Show</Text>
            </Pressable>
            </View>
            <View style={styles.column}>
            <Pressable
              onPress={() => set_malfunction(!malfunction)}
              style={[styles.quickTagBox, malfunction && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Malfunction</Text>
            </Pressable>
            <Pressable
              onPress={() => set_defense(!defense)}
              style={[styles.quickTagBox, defense && styles.pressed]}
            >
              <Text style={styles.quickTagText}>Defense</Text>
            </Pressable>
          </View>
      </View>


      <Text style={styles.subtitle}>Comments</Text>
      <View style={styles.line}></View>


      <TextInput
        style={styles.input}
        placeholder="   Enter Comments"
        value={text}
        onChangeText={setText}
      />


      <View style={{ alignItems: 'center' }}>
        <Pressable
          style={[
            styles.buttonSubmit,
            isSubmitting && { opacity: 0.7 }
          ]}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={styles.buttonText}>
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </Text>
        </Pressable>
      </View>
    </View>
  </ScrollView>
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
    width: '95%',
    marginTop: 5,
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
  input: {
    width: '100%',
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    textAlign: 'left',
    marginBottom: 10,
    marginTop: -20,
    borderRadius: 10,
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
});


export default Post;
