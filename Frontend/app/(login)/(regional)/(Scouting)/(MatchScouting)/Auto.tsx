import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlobalSearchParams, useRouter } from "expo-router";
import BackButton from '../../../../backButton';
import React, { useState, useRef, useEffect } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, Animated } from "react-native";
import * as Haptics from 'expo-haptics';
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import { useAuth } from '@/contexts/AuthContext';
import ProgressBar from '../../../../../components/ProgressBar'


type Data = {
    key: string,
    value: number,
}

const Auto = () => {
    const router = useRouter();
    const { user } = useAuth();
    const {team} = useGlobalSearchParams<{ team:string } > ();
    const {regional: regional_code} = useGlobalSearchParams<{ regional:string } > ();
    const {match} = useGlobalSearchParams<{ match:string } > ();
   
    const [aFS, setAFS] = useState<number>(0);
    const [aFP, setAFP] = useState<number>(0);
    const [aL1, setAL1] = useState<number>(0);
    const [aF1, setAF1] = useState<number>(0);
    const [data, setData] = useState<Data[]>([]);
    const fuelScoredMinus1 = useRef(new Animated.Value(0)).current;
    const fuelScoredMinus5 = useRef(new Animated.Value(0)).current;
    const fuelPassedMinus1 = useRef(new Animated.Value(0)).current;
    const fuelPassedMinus5 = useRef(new Animated.Value(0)).current;
    const fuelScoredPlus1 = useRef(new Animated.Value(0)).current;
    const fuelScoredPlus5 = useRef(new Animated.Value(0)).current;
    const fuelPassedPlus1 = useRef(new Animated.Value(0)).current;
    const fuelPassedPlus5 = useRef(new Animated.Value(0)).current;

    const { scoutingReport, setScoutingReport } = useScoutingReport();
    
    const [counts, setCounts] = useState<{ [key: string]: number }>({
    // FuelScored: scoutingReport.auto_fuel_scored ?? 0,
    // FuelPassed: scoutingReport.auto_fuel_passed ?? 0,
    // Level1: scoutingReport.auto_climb_level1 ? 1 : 0,
    // Fail1: scoutingReport.auto_climb_fail1 ? 1 : 0, 
    });
    
    // useEffect(() => {
    //     setScoutingReport(prev => ({
    //         ...prev,
    //         auto_fuel_scored: counts.FuelScored,
    //         auto_fuel_passed: counts.FuelPassed,
    //         auto_climb_level1: counts.Level1 > 0,
    //         auto_climb_fail1: counts.Fail1 > 0,
    //     }));
    //     }, [counts, setScoutingReport]);



    const saveStreage = async (key: string, value: number) => {
        const saveDatasString = JSON.stringify(value);
        try {
            await AsyncStorage.setItem(key, saveDatasString);
        }
        catch(error) {
            console.log(error);
        }
    }

    const loadStreage = async () => {
        try {
            const aFS1 = await AsyncStorage.getItem('aFS');
            const aFP1 = await AsyncStorage.getItem('aFP');
            const aL11 = await AsyncStorage.getItem('aL1');
            const aF11 = await AsyncStorage.getItem('aF1');
            if(aFS1)
                setAFS((Number(JSON.parse(aFS1))) ?? 0);
            if(aFP1)
                setAFP((Number(JSON.parse(aFP1))) ?? 0);
            if(aL11)
                setAL1((Number(JSON.parse(aL11))) ?? 0);
            if(aF11)
                setAF1((Number(JSON.parse(aF11))) ?? 0);
        } catch(error) {
            console.log(error);
        }
    }

    const incrementCount = (key: string, amount: number) => {
        setCounts((prev) => {
            let newValue = prev[key] + amount;
            if (newValue < 0) {
                newValue = 0;
            }
            if(key === 'FuelScored')
                data[0].value = newValue;
            else if(key === 'FuelPassed')
                data[1].value = newValue;
            return { ...prev, [key]: newValue };
        });
    };

    useEffect(() => {
        loadStreage();
    }, [])
    useEffect(() => {
        setCounts({
            FuelScored: aFS,
            FuelPassed: aFP,
            Level1: aL1,
            Fail1: aF1,
        });
        // console.log(aFS);
        // console.log(aFP);
        // console.log(aL1);
        // console.log(aF1);
        setData([
            {key: 'aFS', value: aFS}, //0
            {key: 'aFP', value: aFP}, //1
            {key: 'aL1', value: aL1}, //2
            {key: 'aF1', value: aF1}, //3
            ]);
    }, [aFS, aFP, aL1, aF1])
   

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

    const bubblyPop = () => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    };


    return (
        <ScrollView>
        <View style={styles.container}>
            <BackButton buttonName="Home Page" datas={data} isHome="!true" />
            <ProgressBar currentStep="Auto" />


            <Text style={styles.title}>Autonomous</Text>


            <Text style={styles.subtitle}>Fuel Scored</Text>
            <View style={styles.line}></View>


            <View style={styles.vertGroup}>
                <View style={styles.sectionGroup}>
                    <View style={styles.buttonRow}>
                        <Animated.View
                            style={[
                                styles.countButton,
                                typeof counts.FuelScored === 'number' && counts.FuelScored === 0
                                    ? { backgroundColor: '#ccc' }
                                    : { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelScoredMinus1.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        const isDisabled = counts.FuelScored === 0;
                                        if (!isDisabled) bubblyPop();
                                        animateButtonPress(fuelScoredMinus1, isDisabled);
                                        incrementCount('FuelScored', -1)
                                    }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelScored === 0 && { color: '#888' }]}>-1</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[
                                styles.countButton,
                                { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelScoredPlus1.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        bubblyPop();
                                        animateButtonPress(fuelScoredPlus1, false);
                                        new Date(Date.now())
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
                            style={[
                                styles.countButton,
                                typeof counts.FuelScored === 'number' && counts.FuelScored === 0
                                    ? { backgroundColor: '#ccc' }
                                    : { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelScoredMinus5.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        const isDisabled = counts.FuelScored === 0;
                                        if (!isDisabled) bubblyPop();
                                        animateButtonPress(fuelScoredMinus5, isDisabled);
                                        incrementCount('FuelScored', -5)
                                    }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelScored === 0 && { color: '#888' }]}>-5</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[
                                styles.countButton,
                                { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelScoredPlus5.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        bubblyPop();
                                        animateButtonPress(fuelScoredPlus5, false);
                                        new Date(Date.now())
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
                   

                <View style={styles.sectionGroup}>
                    <View style={styles.buttonRow}>
                        <Animated.View
                            style={[
                                styles.countButton,
                                typeof counts.FuelPassed === 'number' && counts.FuelPassed === 0
                                    ? { backgroundColor: '#ccc' }
                                    : { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelPassedMinus1.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        const isDisabled = counts.FuelPassed === 0;
                                        if (!isDisabled) bubblyPop();
                                        animateButtonPress(fuelPassedMinus1, isDisabled);
                                        incrementCount('FuelPassed', -1)
                                    }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelPassed === 0 && { color: '#888' }]}>-1</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[
                                styles.countButton,
                                { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelPassedPlus1.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        bubblyPop();
                                        animateButtonPress(fuelPassedPlus1, false);
                                        new Date(Date.now())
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
                            style={[
                                styles.countButton,
                                typeof counts.FuelPassed === 'number' && counts.FuelPassed === 0
                                    ? { backgroundColor: '#ccc' }
                                    : { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelPassedMinus5.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        const isDisabled = counts.FuelPassed === 0;
                                        if (!isDisabled) bubblyPop();
                                        animateButtonPress(fuelPassedMinus5, isDisabled);
                                        incrementCount('FuelPassed', -5)
                                    }}
                                style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}
                            >
                                <Text style={[styles.buttonText, counts.FuelPassed === 0 && { color: '#888' }]}>-5</Text>
                            </Pressable>
                        </Animated.View>


                        <Animated.View
                            style={[
                                styles.countButton,
                                { backgroundColor: '#4fb2f4' },
                                { transform: [{ scale: fuelPassedPlus5.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                            ]}
                        >
                            <Pressable
                                onPress={() => {
                                        bubblyPop();
                                        animateButtonPress(fuelPassedPlus5, false);
                                        new Date(Date.now())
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



            <Text style={styles.subtitle}>Climb</Text>
            <View style={styles.line}></View>
                           
            <View style={styles.climbButtonRow}>
                <Pressable
                    style={[
                        styles.climbButton,
                        counts.Level1 === 1 && styles.selectedClimbButton
                    ]}
                    onPress={() => {
                        setCounts((prev) => {
                            data[2].value = prev.Level1 === 1 ? 0 : 1
                            data[3].value = 0;
                            return {...prev,Level1: prev.Level1 === 1 ? 0 : 1, Fail1: 0}
                        });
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
                        counts.Fail1 === 1 && styles.selectedClimbButton
                    ]}
                    onPress={() => {
                        setCounts((prev) => {
                            data[2].value = 0;
                            data[3].value = prev.Fail1 === 1 ? 0 : 1;
                            return{...prev, Fail1: prev.Fail1 === 1 ? 0 : 1, Level1: 0 }
                        });
                    }}
                >
                    <Text style={[
                        styles.climbButtonText,
                        counts.Fail1 === 1 && styles.selectedClimbButtonText
                    ]}>Fail</Text>
                </Pressable>
            </View>


            <Pressable
                style={styles.buttonSubmit}
                onPress={async () => {
                  
                    setScoutingReport(prev => ({
                        ...prev,
                        submitter_username: user?.user_metadata?.username ?? '',
                        report_type: "match",
                        auto_fuel_scored: counts.FuelScored,
                        auto_fuel_passed: counts.FuelPassed,
                        auto_climb_level1: counts.Level1 > 0,
                        auto_climb_fail: counts.Fail1 > 0,
                        team_number: Number(team),
                        match_number: Number(match),
                        regional_code: regional_code,
                    }));

                    router.push({
                        pathname: './Tele',
                        params: {
                            submitter_username: user?.user_metadata?.username ?? '',
                            report_type: "match",
                            team: team,
                            regional_code: regional_code,
                            match: match,
                        }
                    });
                    for(const dt of data)
                        saveStreage(dt.key, dt.value);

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
        marginBottom: 50,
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
