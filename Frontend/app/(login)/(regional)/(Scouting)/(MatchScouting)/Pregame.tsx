import AsyncStorage from '@react-native-async-storage/async-storage';
import {useRouter } from "expo-router";
import BackButton from '../../../../backButton';
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, TouchableOpacity, TextInput, ScrollView, Image } from "react-native";
import ErrorModal from '../../../../../components/ErrorModal';
import ProgressBar from '../../../../../components/ProgressBar'
import { useScoutingReport } from '../../../../_ScoutingReportContext';
import AppCache from "@/data/cache";
import { tbaService, TBATeamSimple } from '@/data/tbaService';
import { supabase } from '@/lib/supabase';

let nextButtonClicked = false; // flag to track if next button has been clicked once for in-progress report warning

type Data = {
    key: string,
    value: number,
}

interface RobotOption {
    value: string;
    label: string;
}

const fakeTeams: RobotOption[] = [
    { value: '589', label: 'Team 589 (Dev)' },
    { value: '1', label: 'Scoring, L1' },
    { value: '2', label: 'Passing, L2' },
    { value: '3', label: 'Scoring & Passing, L3' },
    { value: '4', label: 'Scoring & Passing, L1 & L2 & L3' },
    { value: '5', label: 'None' },
];

const Pregame = () => {
    const router = useRouter();
    const [imageErrors, setImageErrors] = useState<{[key: string]: boolean}>({});
    const [regional, setRegional] = useState<string>('');
    const [scoutTeamNumber, setScoutTeamNumber] = useState<number | null>(null);

    useEffect(() => {
        const getRegional = async () => {
            const cache = await AppCache.getData();
            setRegional(cache?.regional || '');
            setScoutTeamNumber(cache?.teamNumber ?? null);
        };
        getRegional();
    }, []);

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
    const [auto_starting_position, setAutoStartingPosition] = useState<number | null>(null);
    const [tM, setTM] = useState<number>(-1);
    const [mN, setMN] = useState<number>(-1);
    const [sTP, setSTP] = useState<number>(-1);
    const [data, setData] = useState<Data[]>([]);
    const { setScoutingReport } = useScoutingReport();
    const [showError, setShowError] = useState(false);
    const [errorMessage, setErrorMessage] = useState('Please fill out all fields');
    const [isNextActive, setIsNextActive] = useState(false);

    const loadStreage = async () => {
        try {
            const tM1 = await AsyncStorage.getItem('tM');
            const mN1 = await AsyncStorage.getItem('mN');
            const sTP1 = await AsyncStorage.getItem('sTP');
            nextButtonClicked = false; // reset the next button click flag when loading storage
            if(tM1) setTM(Number(JSON.parse(tM1)));
            if(mN1) setMN(Number(JSON.parse(mN1)));
            if(sTP1) setSTP(Number(JSON.parse(sTP1)));
        } catch(error) { console.log(error); }
    }           

    useEffect(() => { loadStreage(); }, [])

    useEffect(() => {
        setData([
            {key: 'tM', value: tM},
            {key: 'mN', value: mN},
            {key: 'sTP', value: sTP},
        ]);
    }, [tM, mN, sTP])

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
                String(match.match_number ?? '').includes(query)
            );
            setFilteredMatches(filtered);
        }
    };

    useEffect(() => {
        if (!regional) return;
        const loadTBATeams = async () => {
            try {
                let teams = await tbaService.getEventTeams(regional);
                const team589: TBATeamSimple = { 
                    team_number: 589, nickname: 'Falkon Robotics', key: 'frc589', 
                    city: 'La Crescenta', state_prov: 'California', country: 'USA' 
                };
                if (!teams.some(team => team.team_number === 589)) teams = [...teams, team589];
                setTbaTeams(teams);
            } catch (error) {
                console.error('Failed to load TBA teams:', error);
                setTbaTeams([]);
            }
        };
        loadTBATeams();
    }, [regional]);

    useEffect(() => {
        if (regional === 'Demo' || regional === 'demo') {
            const loadDemoMatches = async () => {
                let demoMatches = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => ({
                    key: `demo_qm${num}`,
                    match_number: num,
                    comp_level: 'qm',
                    alliances: {
                        red: { team_keys: [], score: 0 },
                        blue: { team_keys: [], score: 0 }
                    }
                }));

                if (selectedTeam) {
                    const { data: existingReports, error } = await supabase
                        .from('scouting_reports')
                        .select('match_number')
                        .eq('team_number', selectedTeam)
                        .eq('regional_code', regional);

                    if (existingReports && existingReports.length > 0) {
                        const scoutedMatchNumbers = existingReports.map(r => r.match_number);
                        demoMatches = demoMatches.filter(match => !scoutedMatchNumbers.includes(match.match_number));
                    }
                    if (error) console.error('Error fetching existing reports:', error);
                }

                setTbaMatches(demoMatches);
                setFilteredMatches(demoMatches);
            };
            loadDemoMatches();
        }
    }, [regional, selectedTeam]);

    useEffect(() => {
        if (regional === 'Demo' || regional === 'demo') return;
        if (!regional || !selectedTeam) {
            setTbaMatches([]);
            setFilteredMatches([]);
            return;
        }

        const loadTBAMatches = async () => {
            try {
                const matches = await tbaService.getEventMatches(regional);
                const teamKey = `frc${selectedTeam}`;
                let teamMatches = matches.filter(match => 
                    match.alliances.red.team_keys.includes(teamKey) ||
                    match.alliances.blue.team_keys.includes(teamKey)
                );

                const { data: existingReports, error } = await supabase
                    .from('scouting_reports')
                    .select('match_number')
                    .eq('team_number', selectedTeam)
                    .eq('regional_code', regional);

                if (existingReports && existingReports.length > 0) {
                    const scoutedMatchNumbers = existingReports.map(r => r.match_number);
                    teamMatches = teamMatches.filter(match => !scoutedMatchNumbers.includes(match.match_number));
                }
                if (error) console.error('Error fetching existing reports:', error);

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

    useEffect(() => {
        const robots: RobotOption[] = [
            ...tbaTeams.map(team => ({
                value: String(team.team_number ?? ''),
                label: `Team ${team.team_number ?? ''} - ${team.nickname || 'Unknown'}`
            })),
            ...(regional.toLowerCase() !== 'demo' && tbaTeams.length === 0 ? fakeTeams : [])
        ];
        setFilteredTeams(robots);
    }, [tbaTeams, regional]);

    const handleTeamSearch = (query: string) => {
        setSearchQuery(query);
        const allRobots: RobotOption[] = tbaTeams.map(team => ({
            value: String(team.team_number ?? ''),
            label: `Team ${team.team_number ?? ''} - ${team.nickname || 'Unknown'}`
        }));
        if(query.trim() === '') {
            setFilteredTeams(allRobots);
        } else {
            const filtered = allRobots.filter((option) =>
                option.label.toLowerCase().includes(query.toLowerCase()) ||
                option.value.includes(query)
            );
            setFilteredTeams(filtered);
        }
    }

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
            <BackButton buttonName="Home Page" datas={data} isHome="!true" />
            <ProgressBar currentStep="Pre" />
            <Text style={styles.title}>Pregame</Text>
            <Text style={styles.Smallsubtitle}>Team</Text>

            <View style={styles.searchableDropdown}>
                <TextInput
                    style={[styles.searchInput, selectedTeam !== null && { color: '#000' }]}
                    placeholder={selectedTeam ? `${selectedTeam}` : "Select Team Number"}
                    placeholderTextColor={selectedTeam ? '#000' : "#BDBDBD"}
                    value={searchQuery}
                    onChangeText={handleTeamSearch}
                    onFocus={() => setDropdownVisible(true)}
                    keyboardType="numeric"
                />
                <TouchableOpacity onPress={() => setDropdownVisible(!isDropdownVisible)}>
                    <Text style={styles.dropdownArrow}>{isDropdownVisible ? '∧' : '∨'}</Text>
                </TouchableOpacity>
            </View>

            {isDropdownVisible && (
                <View style={styles.dropdownList}>
                    <ScrollView nestedScrollEnabled={true} keyboardShouldPersistTaps="handled" style={{ maxHeight: 200 }}>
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
                                                    ? require('../../../../../assets/images/FIRST-Icon1.png')
                                                    : { uri: `https://www.thebluealliance.com/avatar/2026/frc${item.value}.png` }
                                            }
                                            style={styles.teamAvatar}
                                            resizeMode="contain"
                                            onError={() => setImageErrors(prev => ({ ...prev, [item.value]: true }))}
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

            <View style={styles.searchableDropdown}>
                <TextInput
                    style={[styles.searchInput, selectedMatch !== null && { color: '#000' }]}
                    placeholder={selectedMatch ? `${selectedMatch}` : "Select Match Number"}
                    placeholderTextColor={selectedMatch ? '#000' : "#BDBDBD"}
                    value={matchSearchQuery}
                    onChangeText={handleMatchSearch}
                    onFocus={() => setMatchDropdownVisible(true)}
                    showSoftInputOnFocus={false}
                    keyboardType="numeric"
                />
                <TouchableOpacity onPress={() => setMatchDropdownVisible(!isMatchDropdownVisible)}>
                    <Text style={styles.dropdownArrow}>{isMatchDropdownVisible ? '∧' : '∨'}</Text>
                </TouchableOpacity>
            </View>

            {isMatchDropdownVisible && (
                <View style={styles.dropdownList}>
                    <ScrollView nestedScrollEnabled={true} keyboardShouldPersistTaps="handled" style={{ maxHeight: 200 }}>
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
                                    <Text style={styles.optionText}>Match {match.match_number}</Text>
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
                    style={[styles.positionButton, auto_starting_position === 0 && styles.selectedPositionButton]}
                    onPress={() => setAutoStartingPosition(auto_starting_position === 0 ? null : 0)}
                >
                    <Text style={styles.positionButtonText}>Outpost</Text>
                </Pressable>
                <Pressable
                    style={[styles.positionButton, auto_starting_position === 50 && styles.selectedPositionButton]}
                    onPress={() => setAutoStartingPosition(auto_starting_position === 50 ? null : 50)}
                >
                    <Text style={styles.positionButtonText}>Tower</Text>
                </Pressable>
                <Pressable
                    style={[styles.positionButton, auto_starting_position === 100 && styles.selectedPositionButton]}
                    onPress={() => setAutoStartingPosition(auto_starting_position === 100 ? null : 100)}
                >
                    <Text style={styles.positionButtonText}>Depot</Text>
                </Pressable>
            </View>

            <View style={styles.buttonContainer}>
                <Pressable style={[styles.button, isNextActive && styles.buttonContainerSelected]} onPress={async () => {
                    if (!isNextActive) {
                        setIsNextActive(true);
                        const error = await nextButton(
                            selectedTeam, tM, selectedMatch, mN,
                            auto_starting_position, sTP, regional,
                            false, setScoutingReport, router, scoutTeamNumber
                        );
                        setIsNextActive(false);
                        if (error) {
                            setIsNextActive(false);
                            setErrorMessage(error);
                            setShowError(true);
                        }
                    }
                }}>
                    <Text style={styles.buttonText}>Next</Text>
                </Pressable>
            </View>

            <ErrorModal
                visible={showError}
                message={errorMessage}
                onDismiss={() => setShowError(false)}
            />
        </View>
        </ScrollView>
    );
};


async function nextButton(
    team_num: number | null,
    tM: number,
    match_number: number | null,
    mN: number,
    auto_starting_position: number | null,
    sTP: number,
    regional: string,
    skipValidation: boolean = false,
    setScoutingReport: any,
    router: any,
    scoutTeamNumber: number | null,
) {
    if (!regional || scoutTeamNumber === null) return "Please fill out all fields";

    const INTERNAL_REGIONALS = ['Demo', '2026caven', '2026caasv', '2026cacmp', '2026cascmp'];
    const is589Scout = scoutTeamNumber === 589;
    const isInternal = INTERNAL_REGIONALS.includes(regional);

    if (is589Scout && !isInternal) return "589 scouts can only submit to internal regionals.";
    if (!is589Scout && isInternal) return "Public scouts cannot submit to 589 regionals.";

    if (!skipValidation && (
        team_num == null ||
        match_number == null ||
        auto_starting_position === null
    )) {
        return "Please fill out all fields";
    }

    // Check if a match report already exists for this team + match + regional
    const { data: existingReport, error: checkError } = await supabase
        .from('scouting_reports')
        .select('id')
        .eq('team_number', team_num)
        .eq('match_number', match_number)
        .eq('regional_code', regional)
        .eq('report_type', 'match')
        .limit(1);

    if (checkError) {
        console.error('Error checking for duplicate match report:', checkError);
    } else if (existingReport && existingReport.length > 0) {
        return `A match report for Team ${team_num} in Match ${match_number} has already been submitted. Please select a different team or match.`;
    }

    // Check if a match report is currently in progress for selected options
    const { data: inProgressReports, error: inProgressError } = await supabase
        .from('in_progress_reports')
        .select('submitter_username')
        .eq('match_number', match_number)
        .eq('team_number', team_num)
        .eq('regional_code', regional);
    
        if (inProgressError) {
            console.error('Error checking for in-progress match report:', inProgressError);
        } else if (inProgressReports && inProgressReports.length > 0 && !nextButtonClicked) {
            nextButtonClicked = true;
            return `A match report for Team ${team_num} in Match ${match_number} is currently in progress by ${inProgressReports[0].submitter_username}. If you want to continue, click "next" again.`;
        }

    const finalTeamNum = team_num ?? 589;
    const finalMatchNum = match_number ?? 1;

    let startingPositionStr = '';
    if (auto_starting_position === 0) startingPositionStr = 'outpost';
    else if (auto_starting_position === 50) startingPositionStr = 'tower';
    else if (auto_starting_position === 100) startingPositionStr = 'depot';

    if (!(team_num === tM && match_number === mN && auto_starting_position === sTP)) {
        try {
            const keys = await AsyncStorage.getAllKeys();
            for (const a of keys) {
                if (!(a === 'sb-zrgralboiwmbunmsrehz-auth-token' || a === 'app_cache_data'))
                    await AsyncStorage.removeItem(a);
            }
        } catch(error) { console.log(error); }
        try {
            await AsyncStorage.setItem('tM', JSON.stringify(team_num));
            await AsyncStorage.setItem('mN', JSON.stringify(match_number));
            await AsyncStorage.setItem('sTP', JSON.stringify(auto_starting_position));
        } catch(error) { console.log(error); }
    }

    setScoutingReport((prev: any) => ({
        ...prev,
        team_number: finalTeamNum,
        regional_code: regional,
        match_number: finalMatchNum,
        starting_position: startingPositionStr,
        report_type: 'match',
    }));
    const { data: { user } } = await supabase.auth.getUser();
    const { data: submitInProgress, error: submitInProgressError } = await supabase
    .from('in_progress_reports')
    .insert({
            regional_code: regional,
            team_number: finalTeamNum,
            match_number: finalMatchNum,
            submitter_username: user?.identities?.[0]?.identity_data?.username || 'Unknown',
        })
    .select('id, regional_code, team_number, match_number, submitter_username')
    .single();
    router.push(`./Auto?team=${finalTeamNum.toString()}&regional=${regional}&match=${finalMatchNum.toString()}`);
}


const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'flex-start', padding: 25 },
    group: { flexDirection: 'row' },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { fontFamily: 'Koulen', fontSize: 40, textAlign: 'left' },
    Smallsubtitle: { fontFamily: 'InterBold', fontSize: 16, textAlign: 'left', color: '#0071BC', marginTop: 10 },
    text: { fontFamily: "InterBold", fontSize: 16, textAlign: "center", color: "#0071BC" },
    dropdownButton: { height: 45, width: '100%', justifyContent: 'center', borderWidth: 2, borderColor: '#BDBDBD', borderRadius: 10, paddingHorizontal: 10, backgroundColor: '#fff' },
    searchableDropdown: { height: 45, width: '100%', flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: '#BDBDBD', borderRadius: 10, paddingHorizontal: 10, backgroundColor: '#fff' },
    searchInput: { flex: 1, height: '100%', fontSize: 14 },
    dropdownArrow: { fontSize: 18, color: '#BDBDBD', marginLeft: 8 },
    dropdownList: { width: '100%', borderWidth: 1, borderColor: '#ccc', borderRadius: 8, backgroundColor: '#fff', maxHeight: 200, overflow: 'hidden' },
    option: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
    optionText: { fontSize: 14, color: '#000' },
    noResultsText: { textAlign: 'center', padding: 15, fontSize: 16, color: '#000' },
    button: { width: '48%', height: 40, backgroundColor: '#00BCF0', marginTop: 50, marginBottom: 20, borderRadius: 5, justifyContent: 'center', alignItems: 'center' },
    buttonText: { fontFamily: 'InterBold', fontSize: 15, color: '#fff' },
    buttonContainer: { justifyContent: 'space-between', alignItems: 'center', width: '100%', marginTop: 0 },
    buttonContainerSelected: { backgroundColor: '#0096c7', transform: [{ scale: 1.03 }], },
    skipButton: { width: '48%', height: 40, backgroundColor: '#FF6B6B', marginBottom: -30, borderRadius: 5, justifyContent: 'center', alignItems: 'center' },
    skipButtonText: { fontFamily: 'InterBold', fontSize: 15, color: '#fff' },
    buttonRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 15, marginTop: 10 },
    positionButton: { flex: 1, height: 45, backgroundColor: '#0071BC', borderWidth: 1, borderColor: '#0071BC', borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginHorizontal: 5 },
    selectedPositionButton: { backgroundColor: '#041347', borderColor: '#041347' },
    positionButtonText: { fontFamily: 'InterBold', fontSize: 16, color: '#fff' },
    teamAvatar: { width: 20, height: 20, borderRadius: 5, backgroundColor: '#fff', borderWidth: 1, borderColor: '#0071BC', marginLeft: 10 },
});

export default Pregame;