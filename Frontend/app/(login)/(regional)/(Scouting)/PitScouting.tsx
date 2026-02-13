import { useRouter } from "expo-router";
import BackButton from '../../../backButton';
import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image, StyleSheet, TextInput, ScrollView, Platform, TouchableOpacity, SafeAreaView, KeyboardAvoidingView } from "react-native";
import { useFonts } from "expo-font";
import { inputStyles } from "@/styles/common";
import AppCache from "@/data/cache";
import * as ImagePicker from 'expo-image-picker';
import { useScoutingReport } from '../../../_ScoutingReportContext';
import SuccessModal from '../../../../components/SuccessModal';
import ErrorModal from '../../../../components/ErrorModal';
import { useAuth } from '@/contexts/AuthContext';

const PitScouting = () => {
    const { user } = useAuth();
    const scrollViewRef = useRef<ScrollView>(null);
    const { scoutingReport, setScoutingReport } = useScoutingReport();
    const [photo, setPhoto] = useState<string | null>(null);
    const router = useRouter();

    const [comments, setComments] = useState('');
    const [fontLoaded] = useFonts({
        'Koulen': require('../../../../assets/fonts/Koulen-Regular.ttf'),
        'InterBold': require('../../../../assets/fonts/Inter_18pt-Bold.ttf'),
        'InterExtraBold': require('../../../../assets/fonts/Inter_18pt-ExtraBold.ttf'),
    });

    // Form data
    const [team, setTeam] = useState<string>('');
    const [regional, setRegional] = useState<string>("");
    const [vision, setVision] = useState<string>("");
    const [driveTrain, setDriveTrain] = useState<string>("");
    const [fuelCapacity, setFuelCapacity] = useState<string>("");
    const [ground_intake, set_ground_intake] = useState<boolean>(false);
    const [outpost_intake, set_outpost_intake] = useState<boolean>(false);

    const [L1, set_L1] = useState<boolean>(false);
    const [L2, set_L2] = useState<boolean>(false);
    const [L3, set_L3] = useState<boolean>(false);
    const [no_climb, set_no_climb] = useState<boolean>(false);

    const [trench, set_trench] = useState<boolean>(false);
    const [bump, set_bump] = useState<boolean>(false);

    const [showSuccess, setShowSuccess] = useState(false);
    const [showError, setShowError] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    // Request camera permissions on mount
    useEffect(() => {
        const getPermission = async () => {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                console.log('Camera permission denied');
            }
        };
        getPermission();
    }, []);

    useEffect(() => {
        const getRegional = async () => {
            let cache = await AppCache.getData();
            console.log("Full cache data:", JSON.stringify(cache));
            console.log("Regional value:", cache?.regional);
            setRegional(cache?.regional || '');
        };
        getRegional();
    }, []);

    const openCamera = async () => {
        try {
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1], // Changed to 1:1 square
                quality: 0.8,
            });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                setPhoto(result.assets[0].uri);
                console.log("Picture taken:", result.assets[0].uri);
            }
        } catch (error) {
            console.error('Error opening camera:', error);
        }
    };

    const uploadImageToSupabase = async (imageUri: string, teamNumber: number) => {
        try {
            const { supabase } = await import("@/lib/supabase");
            
            const timestamp = new Date().getTime();
            const fileName = `team_${teamNumber}_${timestamp}.jpg`;
            
            const response = await fetch(imageUri);
            const blob = await response.blob();
            
            const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as ArrayBuffer);
                reader.onerror = reject;
                reader.readAsArrayBuffer(blob);
            });

            const { data, error } = await supabase.storage
                .from('Pit Scouting Robot Images')
                .upload(fileName, arrayBuffer, {
                    contentType: 'image/jpeg',
                    upsert: false
                });

            if (error) {
                console.error('Error uploading image:', error);
                throw error;
            }

            const { data: urlData } = supabase.storage
                .from('Pit Scouting Robot Images')
                .getPublicUrl(fileName);

            console.log('Image uploaded successfully:', urlData.publicUrl);
            return urlData.publicUrl;
        } catch (error) {
            console.error('Failed to upload image:', error);
            throw error;
        }
    };
    
    const scrollToPosition = (yCoordinate: number) => {
        setTimeout(() => {
            scrollViewRef.current?.scrollTo({ y: yCoordinate, animated: true });
            console.log("scrolled to " + yCoordinate);
        }, 100);
    };

    if (!fontLoaded) {
        return (
            <View style={styles.container}>
                <Text>Loading...</Text>
            </View>
        );
    }
  
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1, backgroundColor: 'transparent' }}
            >
                <ScrollView ref={scrollViewRef}>
                    <View style={styles.container}>
                        <BackButton buttonName="Home Page" />
                        <Text style={styles.title}>Pit Scouting</Text>

                        <Text style={styles.Smallsubtitle}>Team</Text> 
                        <TextInput
                            style={inputStyles.input}
                            placeholder="Enter Team Number"
                            value={team}
                            keyboardType="number-pad"
                            onChangeText={setTeam}
                        />

                        <Text style={styles.Smallsubtitle}>Vision System</Text> 
                        <TextInput
                            style={inputStyles.input}
                            placeholder="Enter Vision System"
                            value={vision}
                            onChangeText={setVision}
                        />

                        <Text style={styles.Smallsubtitle}>Drive Train</Text> 
                        <TextInput
                            style={inputStyles.input}
                            placeholder="Enter Drive Train"
                            value={driveTrain}
                            onChangeText={setDriveTrain}
                        />

                        <Text style={styles.Smallsubtitle}>Maximum Fuel Capacity</Text> 
                        <TextInput
                            style={inputStyles.input}
                            placeholder="Enter Fuel Capacity"
                            value={fuelCapacity}
                            onChangeText={setFuelCapacity}
                            keyboardType="numeric"
                        />
                        
                        <Text style={[styles.Smallsubtitle, { marginTop: 10 }]}>Intake</Text>
                        <View style={styles.group}>
                            <Pressable 
                                onPress={() => set_ground_intake(!ground_intake)}
                                style={[styles.button, ground_intake ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>Ground</Text>
                            </Pressable>
            
                            <Pressable
                                onPress={() => set_outpost_intake(!outpost_intake)}
                                style={[styles.button, outpost_intake ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>Outpost</Text>
                            </Pressable>
                        </View>
                        
                        <Text style={[styles.Smallsubtitle, { marginTop: 10 }]}>Climb</Text>
                        <View style={styles.group}>
                            <Pressable 
                                onPress={() => {
                                    if (!no_climb) set_L1(!L1);
                                }}
                                style={[styles.button, L1 ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>L1</Text>
                            </Pressable>
                            <Pressable 
                                onPress={() => {
                                    if (!no_climb) set_L2(!L2);
                                }}
                                style={[styles.button, L2 ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>L2</Text>
                            </Pressable>
                            <Pressable 
                                onPress={() => {
                                    if (!no_climb) set_L3(!L3);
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
                                style={[styles.button, no_climb ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>None</Text>
                            </Pressable>
                        </View>
                        
                        <Text style={[styles.Smallsubtitle, { marginTop: 10 }]}>Terrain</Text>
                        <View style={styles.group}>
                            <Pressable 
                                onPress={() => set_bump(!bump)}
                                style={[styles.button, bump ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>Bump</Text>
                            </Pressable>
            
                            <Pressable
                                onPress={() => set_trench(!trench)}
                                style={[styles.button, trench ? styles.pressed : styles.button]}
                            >
                                <Text style={styles.buttonText}>Trench</Text>
                            </Pressable>
                        </View>
                        
                        <Text style={[styles.Smallsubtitle, { marginTop: 10 }]}>Comments</Text> 
                        <TextInput
                            style={inputStyles.input}
                            placeholder="Enter Comments"
                            value={comments}
                            onChangeText={(text) => setComments(text.slice(0, 70))}
                        />

                        <Text style={styles.Smallsubtitle}>Photo</Text>
                        <TouchableOpacity style={styles.button5} onPress={openCamera}>
                            <Image source={require('../../../../assets/images/Camera.png')} style={styles.CameraIcon} />
                            <Text style={styles.buttonText}>Open Camera</Text>
                        </TouchableOpacity>

                        {/* Display taken photo */}
                            {photo && <Image source={{ uri: photo }} style={styles.photoPreview} />}                    
                        </View>

                    <Pressable 
                        style={styles.buttonSubmit}
                        onPress={async () => {
                            // Validate required fields
                            if (!team || team === '') {
                                setErrorMessage('Please enter a team number before submitting.');
                                setShowError(true);
                                return;
                            }

                            if (!regional || regional === '') {
                                setErrorMessage('Regional code is not loaded. Please wait a moment and try again.');
                                setShowError(true);
                                return;
                            }

                            let imageUrl = '';

                            try {
                                // Upload image to Supabase Storage if photo exists
                                if (photo) {
                                    imageUrl = await uploadImageToSupabase(photo, Number(team));
                                }

                                // Prepare the report data
                                const reportData = {
                                    submitter_username: user?.user_metadata?.username ?? 'test',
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
                                    robot_photo_url: imageUrl,
                                    report_type: 'pit',
                                    submitted_at: new Date().toISOString(),
                                    driver_rating: 1,
                                };

                                // Update context
                                setScoutingReport((prev: any) => ({
                                    ...prev,
                                    ...reportData,
                                }));

                                // Insert into database
                                const { supabase } = await import("@/lib/supabase");
                                const { data, error } = await supabase
                                    .from('scouting_reports')
                                    .insert({
                                        ...scoutingReport,
                                        ...reportData,
                                    })
                                    .select()
                                    .single();

                                if (error) {
                                    console.error('Error submitting pit report:', error);
                                    setErrorMessage('Submission Error: ' + error.message);
                                    setShowError(true);
                                    return;
                                }

                                setShowSuccess(true);
                            } catch (err: any) {
                                console.error('Failed to submit pit report:', err);
                                setErrorMessage('Submission Error: ' + (err.message || 'Failed to submit report.'));
                                setShowError(true);
                            }
                        }}
                    >
                        <Text style={styles.algaeCountButtonText}>Submit</Text>
                    </Pressable>

                    <SuccessModal
                        visible={showSuccess}
                        title="Pit Report Submitted!"
                        details={[
                            { label: 'Team:', value: team },
                            { label: 'Event:', value: regional },
                        ]}
                        onDismiss={() => {
                            setShowSuccess(false);
                            router.push("/(login)/home");
                        }}
                    />

                    <ErrorModal
                        visible={showError}
                        message={errorMessage}
                        onDismiss={() => setShowError(false)}
                    />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-start',
        padding: 25,
    },
    group: {
        flexDirection: 'row',
        gap: '1%',
        marginBottom: 5
    },
    title: {
        fontFamily: 'Koulen',
        fontSize: 45,
        alignSelf: 'flex-start',
        marginBottom: -10,
    },
    Smallsubtitle: {
        fontFamily: 'InterBold',
        fontSize: 16,
        textAlign: 'left',
        color: '#0071BC',
    },
    pressed: {
        backgroundColor: "#041347",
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
        alignSelf: 'center',
        justifyContent: 'center',
        alignItems: 'center',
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
    CameraIcon: {
        width: 30,
        height: 30,
        marginRight: 5,
        resizeMode: 'contain',
    },
    photoPreview: {
        width: '100%',
        aspectRatio: 1, // Forces 1:1 square
        resizeMode: 'cover',
        borderRadius: 10,
        marginTop: 10,
    },
});

export default PitScouting;