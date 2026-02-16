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
import { tbaService, TBATeamSimple } from '@/data/tbaService';
import { supabase } from "@/lib/supabase";
import { permission } from "process";

interface RobotOption {
    value: string;
    label: string;
}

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
    const [team, setTeam] = useState<number | null>(null);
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
    const [imageErrors, setImageErrors] = useState<{[key: string]: boolean}>({});

    // Team dropdown states
    const [isDropdownVisible, setDropdownVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filteredTeams, setFilteredTeams] = useState<RobotOption[]>([]);
    const [tbaTeams, setTbaTeams] = useState<TBATeamSimple[]>([]);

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

    // Load TBA teams when regional changes
    useEffect(() => {
        if (!regional) return;

        const loadTBATeams = async () => {
            try {
                let teams: TBATeamSimple[];
                
                if (regional.toLowerCase() === 'demo') {
                    teams = await tbaService.getTeamsInYear(2025);
                } else {
                    teams = await tbaService.getEventTeams(regional);
                }
                


                // check each team against the teams within the scouting db
                const { data: existingTeams, error } = await supabase.from('teams')
                    .select('team_number')
                    .eq('regional_code', regional);

                // for each team number, if it exisits in "teams", remove it from "teams"
                if (existingTeams && existingTeams.length > 0) {
                    const existingTeamNumbers = existingTeams.map(team => team.team_number);
                    teams = teams.filter(team => !existingTeamNumbers.includes(team.team_number));
                }

                if (error) {
                    console.error('Error fetching existing teams from scouting_reports:', error);
                }
                
                setTbaTeams(teams);
            } catch (error) {
                console.error('Failed to load TBA teams:', error);
                setTbaTeams([]);
            }
        };

        loadTBATeams();
    }, [regional]);

    // Update filtered teams when tbaTeams changes
    useEffect(() => {
        const robots: RobotOption[] = tbaTeams.map(team => ({
            value: team.team_number.toString(),
            label: `Team ${team.team_number} - ${team.nickname || 'Unknown'}`
        }));
        setFilteredTeams(robots);
    }, [tbaTeams, regional]);

    // Team dropdown functions
    const toggleTeamDropdown = () => {
        setDropdownVisible(!isDropdownVisible);
        setSearchQuery('');
    };

    const handleTeamSelect = (value: number) => {
        setTeam(value);
        setSearchQuery('');
        setDropdownVisible(false);
    };

    const handleTeamSearch = (query: string) => {
        setSearchQuery(query);
        
        const allRobots: RobotOption[] = tbaTeams.map(team => ({
            value: team.team_number.toString(),
            label: `Team ${team.team_number} - ${team.nickname || 'Unknown'}`
        }));
        
        if (query.trim() === '') {
            setFilteredTeams(allRobots);
        } else {
            const filtered = allRobots.filter((option) =>
                option.label.toLowerCase().includes(query.toLowerCase()) ||
                option.value.includes(query)
            );
            setFilteredTeams(filtered);
        }
    };

    // Function to get team logo URL from Supabase
    const getTeamLogoUrl = (teamNumber: string) => {
        const { data } = supabase.storage
            .from('team-logos')
            .getPublicUrl(`team_${teamNumber}.png`);
        return data.publicUrl;
    };

    const openCamera = async () => {
        try {
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1],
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
                        
                        {/* Team Number Searchable Dropdown */}
                        <View style={styles.searchableDropdown}>
                            <TextInput
                                style={[styles.searchInput, team !== null && { color: '#000' }]}
                                placeholder={team ? `${team}` : "Select Team Number"}
                                placeholderTextColor={team ? '#000' : "#BDBDBD"}
                                value={searchQuery}
                                onChangeText={handleTeamSearch}
                                onFocus={() => setDropdownVisible(true)}
                            />
                            <TouchableOpacity onPress={() => setDropdownVisible(!isDropdownVisible)}>
                                <Text style={styles.dropdownArrow}>
                                    {isDropdownVisible ? '∧' : '∨'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {isDropdownVisible && (
                            <View style={styles.dropdownList}>
                                <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 200 }}>
                                    {filteredTeams && filteredTeams.length > 0 ? (
                                        filteredTeams.map((item) => (
                                            <TouchableOpacity
                                                key={item.value}
                                                style={styles.option}
                                                onPress={() => handleTeamSelect(Number(item.value))}
                                            >
                                                <View style={styles.row}>
                                                    <Text style={styles.optionText}>{item.label}</Text>
                                                    <Image
                                                        source={
                                                            imageErrors[item.value]
                                                                ? require('../../../../assets/images/FIRST-Icon1.png')
                                                                : { uri: `https://www.thebluealliance.com/avatar/2026/frc${item.value}.png` }
                                                        }
                                                        style={styles.teamAvatar}
                                                        resizeMode="contain"
                                                        onError={() => {
                                                            setImageErrors(prev => ({ ...prev, [item.value]: true }));
                                                        }}
                                                    />
                                                </View>
                                            </TouchableOpacity>
                                        ))
                                    ) : (
                                        <Text style={styles.noResultsText}>No results found</Text>
                                    )}
                                </ScrollView>
                            </View>
                        )}

                        <Text style={styles.Smallsubtitle}>Vision System</Text> 
                        <TextInput
                            style={styles.dropdownButton}
                            placeholder="Enter Vision System"
                            placeholderTextColor="#BDBDBD"
                            value={vision}
                            onChangeText={setVision}
                        />

                        <Text style={styles.Smallsubtitle}>Drive Train</Text> 
                        <TextInput
                            style={styles.dropdownButton}
                            placeholder="Enter Drive Train"
                            placeholderTextColor="#BDBDBD"
                            value={driveTrain}
                            onChangeText={setDriveTrain}
                        />

                        <Text style={styles.Smallsubtitle}>Maximum Fuel Capacity</Text> 
                        <TextInput
                            style={styles.dropdownButton}
                            placeholder="Enter Fuel Capacity"
                            placeholderTextColor="#BDBDBD"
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
                            style={styles.dropdownButton}
                            placeholder="Enter Comments"
                            placeholderTextColor="#BDBDBD"
                            value={comments}
                            onChangeText={(text) => setComments(text.slice(0, 70))}
                        />

                        <Text style={styles.Smallsubtitle}>Photo</Text>
                        <TouchableOpacity style={styles.button5} onPress={openCamera}>
                            <Image source={require('../../../../assets/images/Camera.png')} style={styles.CameraIcon} />
                            <Text style={styles.buttonText}>Open Camera</Text>
                        </TouchableOpacity>

                        {photo && <Image source={{ uri: photo }} style={styles.photoPreview} />}                    
                    </View>

                    <Pressable 
                        style={styles.buttonSubmit}
                        onPress={async () => {
                            // Validate required fields
                            if (!team) {
                                setErrorMessage('Please select a team before submitting.');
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
                                    imageUrl = await uploadImageToSupabase(photo, team);
                                }

                                // Prepare the report data
                                const reportData = {
                                    submitter_username: user?.user_metadata?.username ?? 'test',
                                    team_number: team,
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
                                    submitted_id: user?.id
                                })
                                .select()
                                .single();

                            if (error) {
                                console.error('Error submitting pit report:', error);
                                
                                const errorMsg = error.message?.toLowerCase() || '';
                                const isPermissionError = errorMsg.includes('row-level') || 
                                                        errorMsg.includes('unauthorized') ||
                                                        errorMsg.includes('security policy') ||
                                                        errorMsg.includes('table')
                                
                                if (isPermissionError) {
                                    setErrorMessage('You do not have the permissions to submit a report. Please contact the administrator if you believe this is an error.');
                                } else {
                                    setErrorMessage('Submission Error: ' + error.message);
                                }
                                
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
                            { label: 'Team:', value: team?.toString() || '' },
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
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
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
        marginTop: 10,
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
        marginTop: 10,
        marginBottom: 20,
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
        aspectRatio: 1,
        resizeMode: 'cover',
        borderRadius: 10,
        marginTop: 10,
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
    searchableDropdown: {
        height: 45,
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#BDBDBD',
        borderRadius: 10,
        paddingHorizontal: 10,
        backgroundColor: '#fff',
    },
    searchInput: {
        flex: 1,
        height: '100%',
        fontSize: 14,
        color: '#000',
    },
    dropdownArrow: {
        fontSize: 18,
        color: '#BDBDBD',
        marginLeft: 8,
    },
    dropdownList: {
        width: '100%',
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        backgroundColor: '#fff',
        maxHeight: 200,
        overflow: 'hidden',
    },
    option: {
        padding: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    optionText: {
        fontSize: 14,
        color: '#000',
    },
    noResultsText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#000',
    },
    teamAvatar: {
        width: 20,
        height: 20,
        borderRadius: 5,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#0071BC',
        marginLeft: 10,
    },
});

export default PitScouting;