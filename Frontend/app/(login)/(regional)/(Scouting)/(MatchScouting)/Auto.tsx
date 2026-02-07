import { Link, router, useGlobalSearchParams, useRouter } from "expo-router";
import BackButton from '../../../../backButton';
import React, { useState, useRef } from "react";
import { View, Text, Pressable, StyleSheet, Image, ScrollView, Animated } from "react-native";
import { underDampedSpringCalculations } from "react-native-reanimated/lib/typescript/animation/springUtils";
import { time } from "console";
import { start } from "repl";
import { robotApiService } from "@/data/processing";
import { supabase } from '@/lib/supabase';
import { useScoutingReport } from '../../../../_ScoutingReportContext';
// Or, if the file is named differently, adjust accordingly:
// import { useScoutingReport } from '../../scoutingReportContext';
// If the file does not exist, create it at the expected path.
import ProgressBar from '../../../../../components/ProgressBar'
import { stringify } from "querystring";




const Auto = () => {
    const router = useRouter();
    const { scoutingReport, setScoutingReport } = useScoutingReport();
    const {team} = useGlobalSearchParams<{ team:string } > ();
    //regional string needs formatting to match backend naming scheme.
    const {regional: regional_code} = useGlobalSearchParams<{ regional:string } > ();
    const {match} = useGlobalSearchParams<{ match:string } > ();
   
    const [isToggled, setIsToggled] = useState(false);
    const toggle = () => {
        setIsToggled((prev) => !prev); // Toggle the current state
      };

    // Animation values for fuel buttons
    const fuelScoredMinus1 = useRef(new Animated.Value(0)).current;
    const fuelScoredMinus5 = useRef(new Animated.Value(0)).current;
    const fuelPassedMinus1 = useRef(new Animated.Value(0)).current;
    const fuelPassedMinus5 = useRef(new Animated.Value(0)).current;
    const fuelScoredPlus1 = useRef(new Animated.Value(0)).current;
    const fuelScoredPlus5 = useRef(new Animated.Value(0)).current;
    const fuelPassedPlus1 = useRef(new Animated.Value(0)).current;
    const fuelPassedPlus5 = useRef(new Animated.Value(0)).current;


    // Initialize the state variable `count` with an initial value of 0
    const [counts, setCounts] = useState<{ [key: string]: number }>({
        FuelScored: 0,
        FuelPassed: 0,
        Level: 0,
        Fail: 0
    });




    const incrementCount = (key: string, amount: number) => {
        setCounts((prev) => {
            let newValue = prev[key] + amount;
           
            // Ensure value doesn't go negative
            if (newValue < 0) {
                newValue = 0;
            }
       
            return { ...prev, [key]: newValue };
        });
    };




    // arrays of fuel and climb used to format the api request
    const [fuel, setFuel] = useState<Fuel[]>([])
    const [climb, setClimb] = useState<Climb[]>([])
   
    const addClimb = (timedelta: string, where_scored: string) => {
        const climb_data: Fuel = {
            team_number: Number(team),
            match_number: Number(match),
            regional_code: regional_code,
            where_scored: where_scored,
            made: true,
            timestamp: timedelta
        }


        const new_climb = [...climb, climb_data]
        setClimb(new_climb)
    }


    const addFuel = (timedelta: string, level: number) => {
        const fuel_data: Climb = {
            team_number: Number(team),
            match_number: Number(match),
            regional_code: regional_code,
            level: level,
            made: true,
            timestamp: timedelta
        }


        const new_fuels = [...fuel, fuel_data]
        setFuel(new_fuels)
    }




    //note: popping functions remove the last climb added to the array. So we are
    //counting on the scouter to not make long-lasting mistakes (basically just decrease
    //immediately in case of a misclick)
    const popClimb = () => {
        const new_climb = [...climb];


        new_climb.pop();


        setClimb(new_climb);
    }


    const popFuel = (timedelta: string, level: number) => {
        const new_fuel = [...fuel];


        new_fuel.pop();


        setFuel(new_fuel);
    }


    const eventStartTime = new Date(Date.now());


    const createTimeDelta = (t_initial: Date, t_final: Date): string => {
        const delta = t_final.valueOf() - eventStartTime.valueOf();
       
        //should be in seconds. Formatting to a string
        // PT110S
        return `PT${delta/1000}S`
    }

    // Animation function for button press feedback
    const animateButtonPress = (animatedValue: Animated.Value, isDisabled: boolean) => {
        if (isDisabled) return;
        
        Animated.sequence([
            Animated.timing(animatedValue, {
                toValue: 1,
                duration: 150,
                useNativeDriver: false,
            }),
            Animated.timing(animatedValue, {
                toValue: 0,
                duration: 150,
                useNativeDriver: false,
            }),
        ]).start();
    };


    return (
        <ScrollView>
        <View style={styles.container}>
            <BackButton buttonName="Home Page" />
            <ProgressBar currentStep="Auto" />


            <Text style={styles.title}>Autonomous</Text>


            <Text style={styles.subtitle}>Fuel Scored</Text>
            <View style={styles.line}></View>


            <View style={styles.vertGroup}>
                {/* Fuel Scored section */}
                <View style={styles.sectionGroup}>
                    <View style={styles.buttonRow}>
                        <Animated.View
                            style={[styles.countButton, 
                                {
                                    backgroundColor: fuelScoredMinus1.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [counts.FuelScored === 0 ? '#ccc' : '#4fb2f4', '#0071BC']
                                    })
                                },
                                counts.FuelScored === 0 && { backgroundColor: '#ccc' }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelScoredMinus1, counts.FuelScored === 0);
                                    popFuel;
                                    incrementCount('FuelScored', -1)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelScored === 0 && { color: '#888' }]}>-1</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelScoredPlus1.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['#4fb2f4', '#0071BC']
                                    })
                                }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelScoredPlus1, false);
                                    let now = new Date(Date.now())
                                    addFuel(createTimeDelta(eventStartTime, now), 1)
                                    incrementCount('FuelScored', 1)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={styles.buttonText}>+1</Text>
                            </Pressable>
                        </Animated.View>
                    </View>


                    <Text style={styles.centerNumberText}>{counts.FuelScored}</Text>


                    <View style={styles.buttonRow}>
                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelScoredMinus5.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [counts.FuelScored === 0 ? '#ccc' : '#4fb2f4', '#0071BC']
                                    })
                                },
                                counts.FuelScored === 0 && { backgroundColor: '#ccc' }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelScoredMinus5, counts.FuelScored === 0);
                                    popFuel;
                                    incrementCount('FuelScored', -5)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelScored === 0 && { color: '#888' }]}>-5</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelScoredPlus5.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['#4fb2f4', '#0071BC']
                                    })
                                }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelScoredPlus5, false);
                                    let now = new Date(Date.now())
                                    addFuel(createTimeDelta(eventStartTime, now), 2)
                                    incrementCount('FuelScored', 5)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={styles.buttonText}>+5</Text>
                            </Pressable>
                        </Animated.View>
                    </View>
                </View>


                <Text style={styles.subtitle}>Fuel Passed</Text>
                <View style={styles.line}></View>
                   
                {/* Fuel Passed section */}
                <View style={styles.sectionGroup}>
                    <View style={styles.buttonRow}>
                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelPassedMinus1.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [counts.FuelPassed === 0 ? '#ccc' : '#4fb2f4', '#0071BC']
                                    })
                                },
                                counts.FuelPassed === 0 && { backgroundColor: '#ccc' }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelPassedMinus1, counts.FuelPassed === 0);
                                    popFuel;
                                    incrementCount('FuelPassed', -1)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelPassed === 0 && { color: '#888' }]}>-1</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelPassedPlus1.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['#4fb2f4', '#0071BC']
                                    })
                                }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelPassedPlus1, false);
                                    let now = new Date(Date.now())
                                    addFuel(createTimeDelta(eventStartTime, now), 3)
                                    incrementCount('FuelPassed', 1)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={styles.buttonText}>+1</Text>
                            </Pressable>
                        </Animated.View>
                    </View>


                    <Text style={styles.centerNumberText}>{counts.FuelPassed}</Text>


                    <View style={styles.buttonRow}>
                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelPassedMinus5.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [counts.FuelPassed === 0 ? '#ccc' : '#4fb2f4', '#0071BC']
                                    })
                                },
                                counts.FuelPassed === 0 && { backgroundColor: '#ccc' }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelPassedMinus5, counts.FuelPassed === 0);
                                    popFuel;
                                    incrementCount('FuelPassed', -5)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelPassed === 0 && { color: '#888' }]}>-5</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[styles.countButton,
                                {
                                    backgroundColor: fuelPassedPlus5.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['#4fb2f4', '#0071BC']
                                    })
                                }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                    animateButtonPress(fuelPassedPlus5, false);
                                    let now = new Date(Date.now())
                                    addFuel(createTimeDelta(eventStartTime, now), 4)
                                    incrementCount('FuelPassed', 5)
                                }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={styles.buttonText}>+5</Text>
                            </Pressable>
                        </Animated.View>
                    </View>
                </View>
            </View>


            {/* CLIMB SECTION */}
            <Text style={styles.subtitle}>Climb</Text>
            <View style={styles.line}></View>
                           
            <View style={styles.climbButtonRow}>
                <Pressable
                    style={[
                        styles.climbButton,
                        counts.Level1 === 1 && styles.selectedClimbButton
                    ]}
                    onPress={() => {
                        setCounts(prev => ({
                            ...prev,
                            Level1: prev.Level1 === 1 ? 0 : 1,
                            Fail: 0  // Unselect Fail when Level 1 is selected
                        }));
                    }}
                >
                    <Text style={[
                        styles.climbButtonText,
                        counts.Level1 === 1 && styles.selectedClimbButtonText
                    ]}>Level 1</Text>
                </Pressable>
               
                <Pressable
                    style={[
                        styles.climbButton,
                        counts.Fail === 1 && styles.selectedClimbButton
                    ]}
                    onPress={() => {
                        setCounts(prev => ({
                            ...prev,
                            Fail: prev.Fail === 1 ? 0 : 1,
                            Level1: 0  // Unselect Level 1 when Fail is selected
                        }));
                    }}
                >
                    <Text style={[
                        styles.climbButtonText,
                        counts.Fail === 1 && styles.selectedClimbButtonText
                    ]}>Fail</Text>
                </Pressable>
            </View>


            <Pressable
                style={styles.buttonSubmit}
                onPress={async () => {
                    // Create your team match object
                    // const team_match_auto: TeamMatchAuto = {
                    //     auto_fuel_scored: counts.FuelScored > 0,
                    //     auto_fuel_passed: counts.FuelPassed > 0,
                    //     auto_climb_level1: counts.Level1 === 1,
                    //     auto_climb_failed: counts.Fail === 1,
                    // };

                    // Insert auto data into Supabase
                    // try {
                        // Save Auto data to context
                    //     setScoutingReport(prev => ({
                    //         ...prev,
                    //         submitter_username: "test",
                    //         report_type: "match", // <-- add this line
                    //         auto_fuel_scored: counts.FuelScored,
                    //         auto_fuel_passed: counts.FuelPassed,
                    //         auto_climb_level1: counts.Level1 > 0,    // Convert count to boolean
                    //         auto_climb_fail: counts.Fail > 0,        // Convert count to boolean
                    //     }));

                    //     const { data, error } = await supabase
                    //         .from('scouting_reports')
                    //         .insert({
                    //             submitter_username: "test",
                    //             report_type: "match",
                    //             auto_fuel_scored: counts.FuelScored,
                    //             auto_fuel_passed: counts.FuelPassed,
                    //             auto_climb_level1: counts.Level1 > 0,
                    //             auto_climb_fail: counts.Fail > 0,
                    //             team_number: Number(team),
                    //             match_number: Number(match),
                    //             regional_code: regional_code,
                    //         })
                    //         .select()
                    //         .single();
                    //     if (error) {
                    //         console.error('Error submitting auto report:', error);
                    //         // Optionally show error to user
                    //         return;
                    //     }
                    //     // Optionally show success to user
                    // } catch (err) {
                    //     console.error('Failed to submit auto report:', err);
                    //     return;
                    // }

                    // // Navigate to Tele page with Expo Router
                    // router.push({
                    //     pathname: './Tele',
                    //     params: {
                    //         submitter_username: "test",
                    //         report_type: "match",
                    //         team: team,
                    //         regional_code: regional_code,
                    //         match: match,
                    //         // If you need to pass the auto data, stringify it:
                    //         // autoData: JSON.stringify(team_match_auto)
                    //     }
                    // });
                    setScoutingReport(prev => ({
                        ...prev,
                        submitter_username: "test",
                        report_type: "match",
                        auto_fuel_scored: counts.FuelScored,
                        auto_fuel_passed: counts.FuelPassed,
                        auto_climb_level1: counts.Level1 > 0,
                        auto_climb_fail: counts.Fail > 0,
                        team_number: Number(team),
                        match_number: Number(match),
                        regional_code: regional_code,
                    }));

                    // Navigate to Tele page
                    router.push({
                        pathname: './Tele',
                        params: {
                            submitter_username: "test",
                            report_type: "match",
                            team: team,
                            regional_code: regional_code,
                            match: match,
                        }
                    });

                }}
            >
                <Text style={styles.climbCountButtonText}>Next</Text>
            </Pressable>


        </View>


        </ScrollView>
    );
};


const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-start',
        padding: 25,
    },
    horGroup: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        width: '100%',
    },


    climbHorGroup: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
    },


    vertGroup: {
        width: '100%',
        marginBottom: 40,
    },


    sectionGroup: {
        width: '100%',
        gap: 10,
        alignItems: 'center',
    },


    centerNumberText: {
        fontFamily: 'InterBold',
        fontSize: 50,
        color: '#000',
        marginVertical: -40,
    },


    buttonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: "5%",
    },


    climbVertGroup: {
        width: '50%',
        justifyContent: 'center',
    },


    climbButGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '90%',
        alignContent: 'center',
    },
    title: {
        fontFamily: 'Koulen',
        fontSize: 40,
        textAlign: 'left',
    },
    subtitle: {
        fontFamily: 'InterBold',
        fontSize: 32,
        textAlign: 'left',
        color: '#0071BC',
    },
    line: {
        width: '100%',
        height: 2,
        backgroundColor: '#000',
        marginBottom: 20,
        borderRadius: 5,
    },
    buttonText: {
        fontFamily: 'InterBold',
        fontSize: 40,
        color: '#fff',
        marginLeft: -5,
    },
    countButton: {
        width: 100,
        height: 100,
        backgroundColor: '#4fb2f4',
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    numberText: {
        fontFamily: 'InterBold',
        fontSize: 40,
        color: '#000',
    },


    climbCountButton: {
        width: 40,
        height: 40,
        backgroundColor: '#4fb2f4',
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    climbCountButtonText: {
        fontFamily: 'InterBold',
        fontSize: 15,
        color: '#fff',
    },
   
    climbNumberText: {
        fontFamily: 'InterBold',
        fontSize: 25,
        color: '#000',
    },


    climbSubtitle: {
        fontFamily: 'InterBold',
        fontSize: 20,
        color: '#000',
        justifyContent: 'center',
    },


    buttonSubmit: {
        width: 200,
        height: 40,
        borderRadius: 10,
        backgroundColor: '#00BCF0',
        marginTop: 40,
        alignSelf: 'center',
        justifyContent: 'center',
        alignItems: 'center',
    },
    quickTagBox: {
        width: '80%',
        height: 40,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#0071BC",
        borderRadius: 10,
        alignSelf: 'center',
        marginTop: 20,
      },
      quickTagText: {
        fontFamily: "InterBold",
        fontSize: 14,
        color: "#F5FAFA",
      },
      pressed: {
        backgroundColor: "#041347",
      },
    climbButtonRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: 15,
        marginTop: 10,
    },
    climbButton: {
        flex: 1,
        height: 50,
        backgroundColor: '#0071BC',
        borderWidth: 1,
        borderColor: '#0071BC',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 5,
        marginVertical: -13,
    },
    selectedClimbButton: {
        backgroundColor: '#041347',
        borderColor: '#041347',
    },
    climbButtonText: {
        fontFamily: 'InterBold',
        fontSize: 18,
        color: '#fff',
    },
    selectedClimbButtonText: {
        color: '#fff',
    },
});


export default Auto;
