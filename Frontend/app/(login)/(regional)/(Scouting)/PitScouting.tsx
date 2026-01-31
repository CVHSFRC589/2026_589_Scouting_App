import { Link, router, useRouter } from "expo-router";
import BackButton from '../../../backButton';
import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image, StyleSheet, TextInput, ScrollView, Linking, Platform, TouchableOpacity, Modal, SafeAreaView, KeyboardAvoidingView } from "react-native";
import { useFonts } from "expo-font";
import { robotApiService } from "@/data/processing";
import AppCache from "@/data/cache";
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
// Update the path below to the correct location of _ScoutingReportContext
import { useScoutingReport } from '../../../_ScoutingReportContext';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

const PitScouting = () => {
    const scrollViewRef = useRef<ScrollView>(null);

    const { scoutingReport, setScoutingReport } = useScoutingReport();

    const [facing, setFacing] = useState<CameraType>('back');
    const [permission, requestPermission] = useCameraPermissions();
    const cameraRef = useRef(null);
    const [photo, setPhoto] = useState(null);
    const [isCameraVisible, setIsCameraVisible] = useState(false);

    const router = useRouter();
  const [comments, setComments] = useState('');
  const [fontLoaded] = useFonts({
    'Koulen': require('../../../../assets/fonts/Koulen-Regular.ttf'),
    'InterBold': require('../../../../assets/fonts/Inter_18pt-Bold.ttf'),
    'InterExtraBold': require('../../../../assets/fonts/Inter_18pt-ExtraBold.ttf'),
  });


//   const [activeButtons, setActiveButtons] = useState([false, false]);

//     const toggleButton = (index) => {
//     setActiveButtons((prev) => {
//         const newState = [...prev];
//         newState[index] = !newState[index];
//         return newState;
//     });
//     };
    //const [ground_intake, set_ground_intake] = useState<boolean>(false)



    //form data
    const [team, setTeam] = useState(0)
    const [regional, setRegional] = useState<string>("")
    const [vision, setVision] = useState<string>("")
    const [driveTrain, setDriveTrain] = useState<string>("")
    const [fuelCapacity, setFuelCapacity] = useState<string>("")
    const [ground_intake, set_ground_intake] = useState<boolean>(false)
    const [outpost_intake, set_outpost_intake] = useState<boolean>(false)

    const [L1, set_L1] = useState<boolean>(false)
    const [L2, set_L2] = useState<boolean>(false)
    const [L3, set_L3] = useState<boolean>(false)
    const [no_climb, set_no_climb] = useState<boolean>(false)

    const [trench, set_trench] = useState<boolean>(false)
    const [bump, set_bump] = useState<boolean>(false)

    
    useEffect(() => {
        const getRegional = async () => {
            let cache = await AppCache.getData();
            setRegional(cache!.regional);
    
            
        }
        getRegional();
    }, []);

    if (!permission) {
        return <View />;
      }
   
      if (!permission?.granted) {
        return (
          <View style={styles.container}>
            <Text style={styles.message}>We need camera access to continue.</Text>
            <Pressable
              onPress={async () => {
                const newPermission = await requestPermission();
                
                if (!newPermission.granted && Platform.OS === 'ios') {
                  Linking.openURL('app-settings:'); // Open iOS settings if denied
                }
              }}
              style={styles.buttonSubmit}
            >
              <Text style={styles.algaeCountButtonText}>Grant Permission</Text>
            </Pressable>
          </View>
        );
      }
     
    //   useEffect(() => {
    //     (async () => {
    //       if (!permission || !permission.granted) {
    //         const newPermission = await requestPermission();
    //         if (!newPermission.granted && Platform.OS === 'ios') {
    //           alert("Go to Settings to enable camera permissions.");
    //         }
    //       }
    //     })();
    //   }, []);


      function toggleCameraFacing() {
        setFacing(current => (current === 'back' ? 'front' : 'back'));
      }


      const takePicture = async () => {
        if (cameraRef.current) {
            const photo = await cameraRef.current.takePictureAsync();
            setPhoto(photo.uri);
            console.log("Picture taken:", photo.uri);
        }
    };
    
    const scrollToPosition = (yCoordinate: number) =>{
        setTimeout(() => {
            scrollViewRef.current?.scrollTo({y: yCoordinate, animated: true});
            console.log("scrolled to " + yCoordinate);
        }, 100);
    }

    
    
if(!fontLoaded){
    return <View style={styles.container}><Text> Loading...</Text></View>;
}
  
    return (
        //Backend robot pit scouting schema + table needs alteration to match this better. 
        <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }}>
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            // keyboardVerticalOffset={100}
            style={{ flex: 1 , backgroundColor: 'transparent'}}
        >
            <ScrollView ref={scrollViewRef}>
            <View style={styles.container}>
            <BackButton buttonName="Home Page" />
                <Text style={styles.title}>Pit Scouting</Text>

                <Text style={styles.Smallsubtitle}>Team</Text> 
                <TextInput
                    style={styles.input}
                    placeholder="Enter Team Number"
                    value={team}
                    keyboardType="number-pad"
                    onChangeText={setTeam}
                />

                <Text style={styles.Smallsubtitle}>Vision System</Text> 
                <TextInput
                    style={styles.input}
                    placeholder="Enter Vision System"
                    value={vision}
                    onChangeText={setVision}
                />

                <Text style={styles.Smallsubtitle}>Drive Train</Text> 
                <TextInput
                    style={styles.input}
                    placeholder="Enter Drive Train"
                    value={driveTrain}
                    onChangeText={setDriveTrain}
                />
                <Text style={styles.Smallsubtitle}>Maximum Fuel Capacity</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Enter Fuel Capacity"
                    value={fuelCapacity}
                    keyboardType="number-pad"
                    onChangeText={setFuelCapacity}
                />
                
                <Text style={styles.Smallsubtitle}>Intake</Text>
                <View style={styles.group}>
                    <Pressable 
                        onPress={() => {
                            set_ground_intake(!ground_intake)
                        }}
                        style={[styles.button, ground_intake ? styles.pressed : styles.button]}
                        >
                        <Text style={styles.buttonText}>Ground</Text>
                    </Pressable>
    
                    <Pressable
                        onPress={() => {
                            set_outpost_intake(!outpost_intake)
                        }}
                        style={[styles.button, outpost_intake ? styles.pressed : styles.button]}
                        >
                        <Text style={styles.buttonText}>Outpost</Text>
                    </Pressable>
                </View>
                
                
                <Text style={styles.Smallsubtitle}>Climb</Text>
                <View style={styles.group}>
                    <Pressable 
                        onPress={() => {
                            if(!no_climb)
                            set_L1(!L1)
                        }}
                        style={[styles.button, L1 ? styles.pressed : styles.button]}
                    >
                        <Text style={styles.buttonText}>L1</Text>
                    </Pressable>
                    <Pressable 
                        onPress={() => {
                            if(!no_climb)
                            set_L2(!L2)
                        }}
                        style={[styles.button, L2 ? styles.pressed : styles.button]}
                    >
                        <Text style={styles.buttonText}>L2</Text>
                    </Pressable>
                    <Pressable 
                        onPress={() => {
                            if(!no_climb)
                            set_L3(!L3)
                        }}
                        style={[styles.button, L3 ? styles.pressed : styles.button]}
                    >
                        <Text style={styles.buttonText}>L3</Text>
                    </Pressable>
                    <Pressable 
                        onPress={() => {
                            const newNoClimb = !no_climb;
                            set_no_climb(newNoClimb);
                            if (newNoClimb) {
                                set_L1(false);
                                set_L2(false);
                                set_L3(false);
                            }
                        }}
                        style={[styles.button, no_climb ? styles.pressed : styles.button ]}
                    >
                        <Text style={styles.buttonText}>None</Text>
                    </Pressable>
                    
                </View>
                
                <Text style={styles.Smallsubtitle}>Terrain</Text>
                <View style={styles.group}>
                    <Pressable 
                        onPress={() => {
                            set_bump(!bump)
                        }}
                        style={[styles.button, bump ? styles.pressed : styles.button]}
                        >
                        <Text style={styles.buttonText}>Bump</Text>
                    </Pressable>
    
                    <Pressable
                        onPress={() => {
                            set_trench(!trench)
                        }}
                        style={[styles.button, trench ? styles.pressed : styles.button]}
                        >
                        <Text style={styles.buttonText}>Trench</Text>
                    </Pressable>
                </View>
                
                <Text style={styles.Smallsubtitle}>Comments</Text> 

                    <TextInput
                        style={styles.input}
                        placeholder="Enter Comments"
                        value={comments}
                        onChangeText={(text) => setComments(text.slice(0, 70))}
                    />
                <Text style={styles.Smallsubtitle}>Photo</Text>
                <TouchableOpacity style={styles.button5} onPress={() => setIsCameraVisible(true)}>
                    <Image source={require('../../../../assets/images/Camera.png')} style={styles.CameraIcon} />
                    <Text style={styles.buttonText}>Open Camera</Text>
                </TouchableOpacity>


                <Modal
                    animationType="slide"
                    transparent={false}
                    visible={isCameraVisible}
                    onRequestClose={() => setIsCameraVisible(false)}
                >
                    <View style={styles.container2}>
                        {/* Close Button (X) */}
                        <TouchableOpacity style={styles.closeButton} onPress={() => setIsCameraVisible(false)}>
                            <Text style={styles.closeButtonText}> X </Text>
                        </TouchableOpacity>


                        <CameraView ref={cameraRef} style={styles.camera} facing={facing} />


                        <View style={styles.buttonContainer}>
                            <TouchableOpacity style={styles.button2} onPress={async () => {
                                await takePicture();
                                setIsCameraVisible(false); // Close modal after taking picture
                            }}>
                                <Text style={styles.text2}>⬤</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.button4} onPress={toggleCameraFacing}>
                        <Image source={require('../../../../assets/images/Refresh.png')} style={styles.flipCameraIcon} />
                        </TouchableOpacity>
                        </View>
                    </View>
                </Modal>


                {/* Display taken photo */}
                {photo && <Image source={{ uri: photo }} style={{ width: '100%', height: 500 }} />}
                                </View>

                
                <Pressable style={styles.buttonSubmit} onPress={async () => {
                    setScoutingReport((prev: any) => ({
                        ...prev,
                        team_number: Number(team),
                        regional_code: regional,
                        vision_system: vision,
                        drivetrain_type: driveTrain,
                        fuel_capacity: fuelCapacity,
                        ground_intake: ground_intake,
                        outpost_intake: outpost_intake,
                        pit_climb_l1: L1,
                        pit_climb_l2: L2,
                        pit_climb_l3: L3,
                        pit_no_climb: no_climb,
                        can_bump: bump,
                        can_trench: trench,
                        pit_comments: comments,
                        robot_photo_url: photo || '',
                        report_type: 'pit',
                        submitted_at: new Date().toISOString(),
                        driver_rating: 1, // Default value for pit scouting
                    }));
                    try {
                        const { supabase } = await import("@/lib/supabase");
                        const { data, error } = await supabase
                            .from('scouting_reports')
                            .insert({
                                ...scoutingReport,
                                team_number: Number(team),
                                regional_code: regional,
                                vision_system: vision,
                                drivetrain_type: driveTrain,
                                fuel_capacity: fuelCapacity,
                                ground_intake: ground_intake,
                                outpost_intake: outpost_intake,
                                pit_climb_l1: L1,
                                pit_climb_l2: L2,
                                pit_climb_l3: L3,
                                pit_no_climb: no_climb,
                                can_bump: bump,
                                can_trench: trench,
                                pit_comments: comments,
                                robot_photo_url: photo || '',
                                report_type: 'pit',
                                submitted_at: new Date().toISOString(),
                                driver_rating: 1, // Default value for pit scouting
                            })
                            .select()
                            .single();
                        if (error) {
                            console.error('Error submitting pit report:', error);
                            alert('Submission Error: ' + error.message);
                            return;
                        }
                        alert('Pit report submitted to Supabase!');
                        router.push("/(login)/home");
                    } catch (err) {
                        console.error('Failed to submit pit report:', err);
                        alert('Submission Error: Failed to submit report.');
                    }
                }}>
                    <Text style={styles.algaeCountButtonText}>Submit</Text>
                </Pressable>
            {/* </View> */}
            </ScrollView>
        </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1, // Makes sure the container takes up the whole screen
        justifyContent: 'flex-start', // Centers content to the top of the page
        padding: 25, // Optional: Adds padding to the container
    },

    group: {
        flexDirection: 'row',
        gap: '1%',
        marginBottom: 5
    },
   
    title:{
        fontFamily: 'Koulen',
        fontSize: 45,
        alignSelf: 'flex-start',
        marginBottom: -10,
        //  left: 50,
    },
    Smallsubtitle: {
        fontFamily: 'InterBold',
        fontSize: 16,
        textAlign: 'left',
        color: '#0071BC',
    },
    box: {
        width:'100%',
        height: 40,
        backgroundColor: 'gray',
    },
    pressed: {
        backgroundColor: "#041347", // Change background color on press
    },
    button: {
        flex: 1,
        width: '100%',
        flexDirection: "row",
        height: 35,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#0071BC",
        borderRadius: 10,
    },

    buttonText: {
        fontFamily: "InterBold",
        fontSize: 14,
        color: "#F5FAFA",
    },
    buttonImage: {
        width: '15%',  // Adjust percentage based on need
        aspectRatio: 1,  // Ensures the width and height remain proportional
        resizeMode: "contain",
    },
    cameraButton: {
        width: '20%', // Full width
        flexDirection: "row", // Arrange items in a row
        alignItems: "center", // Center items vertically
        justifyContent: "space-evenly",  
    },
    cameraContent: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-evenly",
    },
    input: {
        width: '100%',
        height: 40,
        borderColor: 'gray',
        borderWidth: 1,
        textAlign: 'left',
        marginBottom: 10,
        borderRadius: 10,
      },
      text: {
        fontSize: 16,
      },
      algaeCountButtonText: {
        fontFamily: 'InterBold',
        fontSize: 15,
        color: '#fff',
    },
      buttonSubmit: {
        width: 200,
        height: 40,
        borderRadius: 10,
        backgroundColor: '#00BCF0',
        marginTop: 40,
        marginBottom: 60,
        alignSelf: 'center', // This will center the button within its container
        justifyContent: 'center',  // Ensure the text is centered vertically inside the button
        alignItems: 'center',
    },
    previewImage: {
        width: "100%",
        height: 200,
        marginTop: 10,
        borderRadius: 10,
    },
    message: {
        textAlign: 'center',
        paddingBottom: 10,
        fontFamily: 'Inter',
        fontSize: 20,
    },
    button2: {
        width: 55,
        height: 55,
        borderRadius: 35,
        borderWidth: 2,
        borderColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
        //marginBottom: 10,
    },
    button4: {
        width: 65,
        height: 65,
        borderRadius: 35,
        borderWidth: 4,
        borderColor: 'transparent',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
        //marginBottom: 10,
    },
    button5: {
        flex: 1,
        width: '100%',
        flexDirection: "row",
        height: 35,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#0071BC",
        borderRadius: 10,
        marginBottom: 10,
    },
    button3: {
        width: '90%',
        flexDirection: "row",
        height: 40,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#0071BC",
        borderRadius: 10,
        marginBottom: 20,
        alignSelf: "center",
        marginTop: 20,
    },
    closeButton: {
        position: 'absolute',
        top: 20,
        right: 20,
        backgroundColor: 'transparent',
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    closeButtonText: {
        color: '#ffffff',
        fontSize: 25,
        fontWeight: 'bold',
    },
    text2: {
        fontFamily: 'InterBold',
        fontSize: 30,
        color: 'white',
    },
    flipCameraIcon: {
        width: 30,
        height: 30,
        resizeMode: 'contain',
    },
    CameraIcon: {
        width: 30,
        height: 30,
        marginRight: 5,
        resizeMode: 'contain',
    },
    buttonContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 10,
        paddingHorizontal: 50,
        gap: '17%',
    },
    container2: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: 'black',
        paddingTop: 80,
        paddingBottom: 30,
    },
    camera: {
        flex: 1,
        width: '100%',
        height: 600,
    },



    });

export default PitScouting;