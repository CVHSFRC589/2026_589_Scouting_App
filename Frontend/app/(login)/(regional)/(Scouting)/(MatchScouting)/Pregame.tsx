import { useRouter } from "expo-router";
import BackButton from '../../../../backButton';
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, TouchableOpacity, TextInput, FlatList, Dimensions, ScrollView } from "react-native";
import ErrorModal from '../../../../../components/ErrorModal';
import ProgressBar from '../../../../../components/ProgressBar'
import { robotApiService } from "@/data/processing";
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import AppCache from "@/data/cache";
import { tbaService, TBATeamSimple } from '@/data/tbaService';

let aws_url = "ec2-18-220-35-32.us-east-2.compute.amazonaws.com"


const Pregame = () => {
    const router = useRouter();

    // Regional from local storage
    const [regional, setRegional] = useState<string>('');

    useEffect(() => {
        const getRegional = async () => {
            const cache = await AppCache.getData();
            console.log("Pregame - Regional from cache:", cache?.regional);
            setRegional(cache?.regional || '');
        };
        getRegional();
    }, []);

    //robot dropdown functions
    const [isDropdownVisible, setDropdownVisible] = useState(false);
    const [selectedTeam, setSelectedTeam] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filteredTeams, setFilteredTeams] = useState<RobotOption[]>([]);    const [selectedMatch, setSelectedMatch] = useState<number | null>(null);
    const [tbaTeams, setTbaTeams] = useState<TBATeamSimple[]>([]);


    //match dropdown functions
   
    const [auto_starting_position, setAutoStartingPosition] = useState<number | null>(null);
    const { scoutingReport, setScoutingReport } = useScoutingReport();
    const [showError, setShowError] = useState(false);
    interface RobotOption {
        value: string;
        label: string;
    }
   
    // Team Number Dropdown functions
    const toggleTeamDropdown = async () => {
        setDropdownVisible(!isDropdownVisible);
        setSearchQuery('');
        await fetchRobots(regional);
    };


    const handleTeamSelect = (value: number) => {
        setSelectedTeam(value);
        setDropdownVisible(false);
    };

    const handleTeamSearch = (query: string) => {
    setSearchQuery(query);
    
    // Create the full list of robots
    const allRobots: RobotOption[] = [
        ...tbaTeams.map(team => ({
            value: team.team_number.toString(),
            label: `Team ${team.team_number} - ${team.nickname || 'Unknown'}`
        })),
        ...(regional.toLowerCase() !== 'demo' && tbaTeams.length === 0 ? fakeTeams : [])
    ];
    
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
                
                setTbaTeams(teams);
            } catch (error) {
                console.error('Failed to load TBA teams:', error);
                setTbaTeams([]);
            }
        };

        loadTBATeams();
    }, [regional]);

    useEffect(() => {
    const robots: RobotOption[] = [
        ...tbaTeams.map(team => ({
            value: team.team_number.toString(),
            label: `Team ${team.team_number} - ${team.nickname || 'Unknown'}`
        })),
        // Only include fake teams if NOT demo (for actual development)
        ...(regional.toLowerCase() !== 'demo' && tbaTeams.length === 0 ? fakeTeams : [])
    ];
    setFilteredTeams(robots);
}, [tbaTeams, regional]);

        const handleMatchSelect = (match: number | null) => {
            setSelectedMatch(match);
            // rest of your logic
        };


    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);


    const fetchRobots = async (regional: string): Promise<void> => {
        setLoading(true);
        setError(null);
        try {
            const robotData = await robotApiService.getAllRobots(regional);
        } catch (err) {
            setError('Failed to fetch robot data');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };



    // Add fake teams for development
    const fakeTeams: RobotOption[] = [
        {
            value: '589',
            label: 'Team 589 (Dev)'
        },
        {
            value: '1',
            label: 'Scoring, L1' // fuel scoring, l1, bump, ground
        },
        {
            value: '2',
            label: 'Passing, L2' // fuel passing, l2, trench, outpost
        },
        {
            value: '3',
            label: 'Scoring & Passing, L3' // scoring and passing, l3, trench & bump, ground
        },
        {
            value: '4',
            label: 'Scoring & Passing, L1 & L2 & L3' // any
        },
        {
            value: '5',
            label: 'None' // none
        }
    ];


    return (
        <ScrollView>
        <View style={styles.container}>
            <BackButton buttonName="Home Page" />
            <ProgressBar currentStep="Pre" />


            <Text style={styles.title}>Pregame</Text>


            <Text style={styles.Smallsubtitle}>Team</Text>


            { /* Team Number Dropdown */ }
            <TouchableOpacity style={styles.dropdownButton} onPress={toggleTeamDropdown}>
                <View style={styles.dropdownContent}>
                    <Text style={styles.dropdownButtonText}>
                        {selectedTeam || 'Select Team Number'}
                    </Text>
                    <Text style={styles.dropdownArrow}>
                        {isDropdownVisible ? '∧' : '∨'}
                    </Text>
                </View>
            </TouchableOpacity>


            {isDropdownVisible && (
                <View style={styles.dropdownContainer}>
                    <TextInput
                        style={styles.dropdownSearch}
                        placeholder="Search..."
                        value={searchQuery}
                        onChangeText={handleTeamSearch}
                    />
                    <ScrollView nestedScrollEnabled={true}>
                        {filteredTeams && filteredTeams.length > 0 ? (
                            filteredTeams.map((item) => (
                                <TouchableOpacity
                                    key={item.value}
                                    style={styles.option}
                                    onPress={() => handleTeamSelect(Number(item.value))}
                                >
                                    <Text style={styles.optionText}>{item.label}</Text>
                                </TouchableOpacity>
                            ))
                        ) : (
                            <Text style={styles.noResultsText}>No results found</Text>
                        )}
                    </ScrollView>
                </View>
            )}
           
            <Text style={styles.Smallsubtitle}>Match</Text>
            <TextInput
                style={styles.dropdownButton}
                placeholder="Match Number"
                value={selectedMatch?.toString() || ""}
                onChangeText={(text: string) => {
                    if (text === "") {
                        handleMatchSelect(null); // or undefined, depending on your type
                    } else {
                        handleMatchSelect(Number(text));
                    }
                }}
                keyboardType="numeric"
            />


            <Text style={styles.Smallsubtitle}>Starting Position</Text>
            <View style={styles.buttonRow}>
                <Pressable
                    style={[
                        styles.positionButton,
                        auto_starting_position === 0 && styles.selectedPositionButton
                    ]}
                    onPress={() => setAutoStartingPosition(auto_starting_position === 0 ? null : 0)}
                >
                    <Text style={styles.positionButtonText}>Outpost</Text>
                </Pressable>
               
                <Pressable
                    style={[
                        styles.positionButton,
                        auto_starting_position === 50 && styles.selectedPositionButton
                    ]}
                    onPress={() => setAutoStartingPosition(auto_starting_position === 50 ? null : 50)}
                >
                    <Text style={styles.positionButtonText}>Tower</Text>
                </Pressable>
               
                <Pressable
                    style={[
                        styles.positionButton,
                        auto_starting_position === 100 && styles.selectedPositionButton
                    ]}
                    onPress={() => setAutoStartingPosition(auto_starting_position === 100 ? null : 100)}
                >
                    <Text style={styles.positionButtonText}>Depot</Text>
                </Pressable>
            </View>


            <View style={styles.buttonContainer}>
                <Pressable style={styles.button} onPress={async () => {
                    const error = await nextButton(selectedTeam, selectedMatch, auto_starting_position, regional, false, setScoutingReport, router);
                    if (error) setShowError(true);
                }}>
                    <Text style={styles.buttonText}>Next</Text>
                </Pressable>
            </View>

            <ErrorModal
                visible={showError}
                message="Please fill out all fields"
                onDismiss={() => setShowError(false)}
            />
        </View>
        </ScrollView>
    );
};


async function nextButton(
    team_num: number | null,
    match_number: number | null,
    auto_starting_position: number | null,
    regional: string,
    skipValidation: boolean = false,
    setScoutingReport: any,
    router: any
) {
    console.log("Selected Team: " + team_num);
    console.log("Selected Match: " + match_number);
    console.log("Selected Regional: " + regional);
    console.log("Starting Position: " + auto_starting_position);

    if (!skipValidation && (team_num == null || match_number == null || auto_starting_position == null)) {
        return "Please fill out all fields";
    }

    // Use fake data if skipping
    const finalTeamNum = team_num ?? 589;
    const finalMatchNum = match_number ?? 1;
    const finalStartingPos = auto_starting_position ?? 0;

    // let teamMatch: TeamMatchPregame = {
    //     team_num: finalTeamNum,
    //     match_number: finalMatchNum,
    //     regional: regional!,
    //     auto_starting_position: finalStartingPos
    // };

    // console.log("Sending data to server: ", teamMatch);

    // if (!skipValidation) {
    //     await robotApiService.sendPregameData(teamMatch);
    // }

    // Map numeric starting position to string
    let startingPositionStr = '';
    if (auto_starting_position === 0) startingPositionStr = 'outpost';
    else if (auto_starting_position === 50) startingPositionStr = 'tower';
    else if (auto_starting_position === 100) startingPositionStr = 'depot';

    setScoutingReport((prev: any) => ({
        ...prev,
        team_number: finalTeamNum,
        regional_code: regional,
        match_number: finalMatchNum,
        starting_position: startingPositionStr,
        report_type: 'match',  // This is a match scouting report
    }));

    // Always navigate to Auto page
    router.push(`./Auto?team=${finalTeamNum.toString()}&regional=${regional}&match=${finalMatchNum.toString()}`);
}


const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-start',
        padding: 25,
    },
    group: {
        flexDirection: 'row',
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    title: {
        fontFamily: 'Koulen',
        fontSize: 40,
        marginBottom: 20,
        textAlign: 'left',
    },
    Smallsubtitle: {
        fontFamily: 'InterBold',
        fontSize: 16,
        textAlign: 'left',
        color: '#0071BC',
        marginTop: 10,
    },
    text: {
        fontFamily: "InterBold",
        fontSize: 16,
        textAlign: "center",
        color: "#0071BC",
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
    dropdownSearch: {
        height: 45,
        width: '100%',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#BDBDBD',
        borderRadius: 5,
        paddingHorizontal: 10,
        backgroundColor: '#fff',
    },
    dropdownContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dropdownArrow: {
        fontSize: 18,
        color: '#000',
    },
    dropdownButtonText: {
        fontSize: 14,
        color: '#000',
    },
    dropdownContainer: {
        width: '100%',
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        marginBottom: 10,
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
        color: '#333',
    },
    noResultsText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#999',
    },
    button: {
        width: '48%',
        height: 40,
        backgroundColor: '#00BCF0',
        marginTop: 50,
        marginBottom: 20,
        borderRadius: 5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    buttonText: {
        fontFamily: 'InterBold',
        fontSize: 15,
        color: '#fff',
    },
    buttonContainer: {
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        marginTop: 0,
    },
    skipButton: {
        width: '48%',
        height: 40,
        backgroundColor: '#FF6B6B',
        marginBottom: -30,
        borderRadius: 5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    skipButtonText: {
        fontFamily: 'InterBold',
        fontSize: 15,
        color: '#fff',
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: 15,
        marginTop: 10,
    },
    positionButton: {
        flex: 1,
        height: 45,
        backgroundColor: '#0071BC',
        borderWidth: 1,
        borderColor: '#0071BC',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 5,
    },
    selectedPositionButton: {
        backgroundColor: '#041347',
        borderColor: '#041347',
    },
    positionButtonText: {
        fontFamily: 'InterBold',
        fontSize: 16,
        color: '#fff',
    },
});


export default Pregame;
