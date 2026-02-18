import { Link, router, useRouter } from "expo-router";
import BackButton from '../../../../backButton';
import React, { useEffect, useRef, useState, useCallback } from "react";
import { View, Text, StyleSheet, Pressable, TouchableOpacity, TextInput, FlatList, Dimensions, ScrollView, Image } from "react-native";
import ErrorModal from '../../../../../components/ErrorModal';
import ProgressBar from '../../../../../components/ProgressBar'
import { robotApiService } from "@/data/processing";
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import AppCache from "@/data/cache";
import { tbaService, TBATeamSimple } from '@/data/tbaService';


let aws_url = "ec2-18-220-35-32.us-east-2.compute.amazonaws.com"


const Pregame = () => {
    const router = useRouter();
    const [imageErrors, setImageErrors] = useState<{[key: string]: boolean}>({});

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
    const [filteredTeams, setFilteredTeams] = useState<RobotOption[]>([]);
    const [selectedMatch, setSelectedMatch] = useState<number | null>(null);
    const [tbaTeams, setTbaTeams] = useState<TBATeamSimple[]>([]);
    const [tbaMatches, setTbaMatches] = useState<any[]>([]);
    const [isMatchDropdownVisible, setMatchDropdownVisible] = useState(false);
    const [matchSearchQuery, setMatchSearchQuery] = useState<string>('');
    const [filteredMatches, setFilteredMatches] = useState<any[]>([]);


    //match dropdown functions
   
    const [auto_starting_position, setAutoStartingPosition] = useState<number | null>(null);
    const { scoutingReport, setScoutingReport } = useScoutingReport();
    const [showError, setShowError] = useState(false);
    interface RobotOption {
        value: string;
        label: string;
    }

    const handleTeamSelect = (value: number) => {
        setSelectedTeam(value);
        setSearchQuery('');
        setDropdownVisible(false);
    };
    const handleMatchSearch = (query: string) => {
    setMatchSearchQuery(query);
    
    if (query.trim() === '') {
        setFilteredMatches(tbaMatches);
    } else {
        const filtered = tbaMatches.filter((match) =>
            match.match_number.toString().includes(query)
        );
        setFilteredMatches(filtered);
    }
};
    // Add this useEffect after your existing regional useEffect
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

// Add special handling for Demo regional
useEffect(() => {
    if (regional === 'Demo' || regional === 'demo') {
        // Create fake matches for Demo
        const demoMatches = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => ({
            key: `demo_qm${num}`,
            match_number: num,
            comp_level: 'qm',
            alliances: {
                red: { team_keys: [], score: 0 },
                blue: { team_keys: [], score: 0 }
            }
        }));
        
        setTbaMatches(demoMatches);
        setFilteredMatches(demoMatches);
    }
}, [regional]);

useEffect(() => {
    // Skip TBA API for Demo regional
    if (regional === 'Demo' || regional === 'demo') {
        return;
    }

    if (!regional || !selectedTeam) {
        setTbaMatches([]);
        setFilteredMatches([]);
        return;
    }

    const loadTBAMatches = async () => {
        try {
            const matches = await tbaService.getEventMatches(regional);
            
            // Filter matches that include the selected team
            const teamKey = `frc${selectedTeam}`;
            const teamMatches = matches.filter(match => 
                match.alliances.red.team_keys.includes(teamKey) ||
                match.alliances.blue.team_keys.includes(teamKey)
            );

            // Sort by match number
            teamMatches.sort((a, b) => a.match_number - b.match_number);
            
            setTbaMatches(teamMatches);
            setFilteredMatches(teamMatches);
        } catch (error) {
            console.error('Failed to load TBA matches:', error);
            setTbaMatches([]);
            setFilteredMatches([]);
        }
    };

    loadTBAMatches();
}, [regional, selectedTeam]);

// FIX: Move fakeTeams definition before it's used, wrap in useMemo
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
    },
];

// Add a new useEffect to update filteredTeams whenever tbaTeams changes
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
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [tbaTeams, regional]); // fakeTeams is constant, no need to include

const [iconUrl, setIconUrl] = useState<string | null>(null);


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


        const handleMatchSelect = (match: number | null) => {
            setSelectedMatch(match);
            // rest of your logic
        };

    return (
        <ScrollView>
        <View style={styles.container}>
            <BackButton buttonName="Home Page" />
            <ProgressBar currentStep="Pre" />
            <Text style={styles.title}>Pregame</Text>
            <Text style={styles.Smallsubtitle}>Team</Text>

            {/* Team Number Searchable Dropdown */}
            <View style={styles.searchableDropdown}>
                <TextInput
                    style={[styles.searchInput, selectedTeam !== null && { color: '#000' }]}
                    placeholder={selectedTeam ? `${selectedTeam}` : "Select Team Number"}
                    placeholderTextColor={selectedTeam ? '#000' : "#BDBDBD"}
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
                                        {/* <Image
                                            source={{ uri: `https://www.thebluealliance.com/avatar/2026/frc ${item.value}.png` }}
                                            style={styles.teamAvatar}
                                            resizeMode="contain"
                                            defaultSource={require('../../../../../assets/images/589_logo.png')}
                                        /> */}
                                        <Image
                                            source={
                                                imageErrors[item.value]
                                                    ? require('../../../../../assets/images/FIRST-Icon1.png')
                                                    : { uri: `https://www.thebluealliance.com/avatar/2026/frc ${item.value}.png` }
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
           

            <Text style={styles.Smallsubtitle}>Match</Text>

            {/* Match Number Searchable Dropdown */}
            <View style={styles.searchableDropdown}>
                <TextInput
                    style={[styles.searchInput, selectedMatch !== null && { color: '#000' }]}
                    placeholder={selectedMatch ? `${selectedMatch}` : "Select Match Number"}
                    placeholderTextColor={selectedMatch ? '#000' : "#BDBDBD"}
                    value={matchSearchQuery}
                    onChangeText={handleMatchSearch}
                    onFocus={() => setMatchDropdownVisible(true)}
                    keyboardType="numeric"
                />
                <TouchableOpacity onPress={() => setMatchDropdownVisible(!isMatchDropdownVisible)}>
                    <Text style={styles.dropdownArrow}>
                        {isMatchDropdownVisible ? '∧' : '∨'}
                    </Text>
                </TouchableOpacity>
            </View>

            {isMatchDropdownVisible && (
                <View style={styles.dropdownList}>
                    <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 200 }}>
                        {filteredMatches && filteredMatches.length > 0 ? (
                            filteredMatches.map((match) => (
                                <TouchableOpacity
                                    key={match.key}
                                    style={styles.option}
                                    onPress={() => {
                                        setSelectedMatch(match.match_number);
                                        setMatchSearchQuery('');
                                        setMatchDropdownVisible(false);
                                    }}
                                >
                                    <Text style={styles.optionText}>
                                        Match {match.match_number}
                                    </Text>
                                </TouchableOpacity>
                            ))
                        ) : (
                            <Text style={styles.noResultsText}>
                                {selectedTeam ? 'No matches found for this team' : 'Please select a team first'}
                            </Text>
                        )}
                    </ScrollView>
                </View>
            )}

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
        justifyContent: 'space-between',
    },
    title: {
        fontFamily: 'Koulen',
        fontSize: 40,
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


export default Pregame;