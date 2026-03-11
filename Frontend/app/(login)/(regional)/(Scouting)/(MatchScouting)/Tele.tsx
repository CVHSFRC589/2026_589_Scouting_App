import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlobalSearchParams, useRouter } from "expo-router";
import BackButton from '../../../../backButton';
import React, { useState, useRef, useEffect } from "react";
import { View, Text, Pressable, StyleSheet, Image,ScrollView, Animated } from "react-native";
import * as Haptics from 'expo-haptics';
import ProgressBar from '../../../../../components/ProgressBar'
import { useScoutingReport } from '../../../../_ScoutingReportContext';


type Data = {
    key: string,
    value: number,
}

const Tele = () => {
    const router = useRouter();
    const {team} = useGlobalSearchParams<{ team:string } > ();

    const {regional} = useGlobalSearchParams<{ regional:string } > ();
    const {match} = useGlobalSearchParams<{ match:string } > ();
   
    const [tFS, setTFS] = useState<number>(0);
    const [tFP, setTFP] = useState<number>(0);
    const [tL1, setTL1] = useState<number>(0);
    const [tL2, setTL2] = useState<number>(0);
    const [tL3, setTL3] = useState<number>(0);
    const [tF1, setTF1] = useState<number>(0);
    const [tF2, setTF2] = useState<number>(0);
    const [tF3, setTF3] = useState<number>(0);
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
        // FuelScored: scoutingReport.tele_fuel_scored ?? 0,
        // FuelPassed: scoutingReport.tele_fuel_passed ?? 0,
        // Level1: scoutingReport.tele_climb_level1 ? 1 : 0,
        // Level2: scoutingReport.tele_climb_level2 ? 1 : 0,
        // Level3: scoutingReport.tele_climb_level3 ? 1 : 0,
        // Fail1: scoutingReport.tele_climb_fail1 ? 1 : 0, 
        // Fail2: scoutingReport.tele_climb_fail2 ? 1 : 0,
        // Fail3: scoutingReport.tele_climb_fail3 ? 1 : 0,
        });
        
        // useEffect(() => {
        //     setScoutingReport(prev => ({
        //         ...prev,
        //         tele_fuel_scored: counts.FuelScored,
        //         tele_fuel_passed: counts.FuelPassed,
        //         tele_climb_level1: counts.Level1 > 0,
        //         tele_climb_level2: counts.Level2 > 0,
        //         tele_climb_level3: counts.Level3 > 0,
        //         tele_climb_fail1: counts.Fail1 > 0,
        //         tele_climb_fail2: counts.Fail2 > 0,
        //         tele_climb_fail3: counts.Fail3 > 0,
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
            const tFS1 = await AsyncStorage.getItem('tFS');
            const tFP1 = await AsyncStorage.getItem('tFP');
            const tL11 = await AsyncStorage.getItem('tL1');
            const tL21 = await AsyncStorage.getItem('tL2');
            const tL31 = await AsyncStorage.getItem('tL3');
            const tF11 = await AsyncStorage.getItem('tF1');
            const tF21 = await AsyncStorage.getItem('tF2');
            const tF31 = await AsyncStorage.getItem('tF3');
            if(tFS1)
                setTFS((Number(JSON.parse(tFS1))) ?? 0);
            if(tFP1)
                setTFP((Number(JSON.parse(tFP1))) ?? 0);
            if(tL11)
                setTL1((Number(JSON.parse(tL11))) ?? 0);
            if(tL21)
                setTL2((Number(JSON.parse(tL21))) ?? 0);
            if(tL31)
                setTL3((Number(JSON.parse(tL31))) ?? 0);
            if(tF11)
                setTF1((Number(JSON.parse(tF11))) ?? 0);
            if(tF21)
                setTF2((Number(JSON.parse(tF21))) ?? 0);
            if(tF31)
                setTF3((Number(JSON.parse(tF31))) ?? 0);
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
        setData([
            {key: 'tFS', value: tFS}, //0
            {key: 'tFP', value: tFP}, //1
            {key: 'tL1', value: tL1}, //2
            {key: 'tL2', value: tL2}, //3
            {key: 'tL3', value: tL3}, //4
            {key: 'tF1', value: tF1}, //5
            {key: 'tF2', value: tF2}, //6
            {key: 'tF3', value: tF3}, //7
        ]);
        setCounts({
        FuelScored: tFS,
        FuelPassed: tFP,
        Level1: tL1,
        Level2: tL2,
        Level3: tL3,
        Fail1: tF1 ? 1 : 0,
        Fail2: tF2 ? 1 : 0,
        Fail3: tF3 ? 1 : 0,
        })
    }, [tFS, tFP, tL1, tL2, tL3, tF1, tF2, tF3])
    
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
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    };


    return (
        <ScrollView>
        <View style={styles.container}>
            <BackButton buttonName="Home Page" datas={data} isHome="!true" />
            <ProgressBar currentStep="Tele" />


            <Text style={styles.title}>Teleoperation</Text>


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
                                        incrementCount('FuelScored', -1);
                                        data[0].value = counts.FuelScored;
                                        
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
                                        incrementCount('FuelScored', 1);
                                        data[0].value = counts.FuelScored;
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
                                        incrementCount('FuelScored', -5);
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
                                        incrementCount('FuelScored', 5);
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
           
            <View style={styles.climbContainer}>
                <Image
                source={require("@/assets/images/Climb4x.png")}
                style={styles.ClimbImage}
                resizeMode="contain"
                />
                <View style={styles.climbButtonsContainer}>
                    <View style={styles.climbButtonRow}>
                        <Pressable
                            style={[
                                styles.climbButton,
                                counts.Level3 === 1 && styles.selectedClimbButton
                            ]}
                            onPress={() => {
                                setCounts((prev) => {
                                    data[2].value = 0;
                                    data[3].value = 0;
                                    data[4].value = prev.Level3 === 1 ? 0 : 1;
                                    data[5].value = 0;
                                    data[6].value = 0;
                                    data[7].value = 0;
                                    return{
                                        ...prev,
                                        Level3: prev.Level3 === 1 ? 0 : 1,
                                        Level1: 0,
                                        Level2: 0,
                                        Fail1: 0,
                                        Fail2: 0,
                                        Fail3: 0,
                                }});
                            }}
                        >
                            <Text style={[
                                styles.climbButtonText,
                                counts.Level3 === 1 && styles.selectedClimbButtonText
                            ]}>Level 3</Text>
                        </Pressable>
                       
                        <Pressable
                            style={[
                                styles.climbButton,
                                counts.Fail3 === 1 && styles.selectedClimbButton
                            ]}
                            onPress={() => {
                                setCounts((prev) => {
                                    data[2].value = 0;
                                    data[3].value = 0;
                                    data[4].value = 0;
                                    data[5].value = 0;
                                    data[6].value = 0;
                                    data[7].value = prev.Fail3 === 1 ? 0 : 1;
                                    return {
                                        ...prev,
                                        Fail3: prev.Fail3 === 1 ? 0 : 1,
                                        Level1: 0,
                                        Level2: 0,
                                        Level3: 0,
                                        Fail1: 0,
                                        Fail2: 0,
                                }});
                            }}
                        >
                            <Text style={[
                                styles.climbButtonText,
                                counts.Fail3 === 1 && styles.selectedClimbButtonText
                            ]}>Fail</Text>
                        </Pressable>
                    </View>

                    <View style={styles.climbButtonRow}>
                        <Pressable
                            style={[
                                styles.climbButton,
                                counts.Level2 === 1 && styles.selectedClimbButton
                            ]}
                            onPress={() => {
                                setCounts((prev) => {
                                    data[2].value = 0;
                                    data[3].value = prev.Level2 === 1 ? 0 : 1;
                                    data[4].value = 0;
                                    data[5].value = 0;
                                    data[6].value = 0;
                                    data[7].value = 0;
                                    return {
                                        ...prev,
                                        Level2: prev.Level2 === 1 ? 0 : 1,
                                        Level1: 0,
                                        Level3: 0,
                                        Fail1: 0,
                                        Fail2: 0,
                                        Fail3: 0,
                                }});
                            }}
                        >
                            <Text style={[
                                styles.climbButtonText,
                                counts.Level2 === 1 && styles.selectedClimbButtonText
                            ]}>Level 2</Text>
                        </Pressable>
                       
                        <Pressable
                            style={[
                                styles.climbButton,
                                counts.Fail2 === 1 && styles.selectedClimbButton
                            ]}
                            onPress={() => {
                                setCounts((prev) => {
                                    data[2].value = 0;
                                    data[3].value = 0;
                                    data[4].value = 0;
                                    data[5].value = 0;
                                    data[6].value = prev.Fail2 === 1 ? 0 : 1;
                                    data[7].value = 0;
                                    return {
                                        ...prev,
                                        Fail2: prev.Fail2 === 1 ? 0 : 1,
                                        Level1: 0,
                                        Level2: 0,
                                        Level3: 0,
                                        Fail1: 0,
                                        Fail3: 0,
                                }});
                            }}
                        >
                            <Text style={[
                                styles.climbButtonText,
                                counts.Fail2 === 1 && styles.selectedClimbButtonText
                            ]}>Fail</Text>
                        </Pressable>
                    </View>

                    <View style={styles.climbButtonRow}>
                        <Pressable
                            style={[
                                styles.climbButton,
                                counts.Level1 === 1 && styles.selectedClimbButton
                            ]}
                            onPress={() => {
                                setCounts((prev) => {
                                    data[2].value = prev.Level1 === 1 ? 0 : 1;
                                    data[3].value = 0;
                                    data[4].value = 0;
                                    data[5].value = 0;
                                    data[6].value = 0;
                                    data[7].value = 0;
                                    return {
                                        ...prev,
                                        Level1: prev.Level1 === 1 ? 0 : 1,
                                        Level2: 0,
                                        Level3: 0,
                                        Fail1: 0,
                                        Fail2: 0,
                                        Fail3: 0,
                                }});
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
                                    data[3].value = 0;
                                    data[4].value = 0;
                                    data[5].value = prev.Fail1 === 1 ? 0 : 1;
                                    data[6].value = 0;
                                    data[7].value = 0;
                                    return {
                                        ...prev,
                                        Fail1: prev.Fail1 === 1 ? 0 : 1,
                                        Level1: 0,
                                        Level2: 0,
                                        Level3: 0,
                                        Fail2: 0,
                                        Fail3: 0,
                                }});
                            }}
                        >
                            <Text style={[
                                styles.climbButtonText,
                                counts.Fail1 === 1 && styles.selectedClimbButtonText
                            ]}>Fail</Text>
                        </Pressable>
                    </View>
                </View>
            </View>


            <Pressable
                style={styles.buttonSubmit}
                onPress={() => {
                    setScoutingReport(prev => ({
                        ...prev,
                        tele_fuel_scored: counts.FuelScored,
                        tele_fuel_passed: counts.FuelPassed,
                        tele_climb_level1: counts.Level1 > 0,
                        tele_climb_level2: counts.Level2 > 0,
                        tele_climb_level3: counts.Level3 > 0,
                        tele_climb_fail1: counts.Fail1 > 0,
                        tele_climb_fail2: counts.Fail2 > 0,
                        tele_climb_fail3: counts.Fail3 > 0,
                    }));
                    router.push({
                        pathname: './Post',
                        params: {
                            team: team,
                            regional: regional,
                            match: match,
                        }
                    });
                    for(const d of data)
                        saveStreage(d.key, d.value);
                }}
            >
                <Text style={styles.NextButtonText}>Next</Text>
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


    FuelCountButton: {
        width: 40,
        height: 40,
        backgroundColor: '#4fb2f4',
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    NextButtonText: {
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
        marginBottom: 40,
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
    climbContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
        width: '100%',
    },
    ClimbImage: {
        width: 120,
        height: 180,
    },
    climbButtonsContainer: {
        flex: 1,
    },
});


export default Tele;
