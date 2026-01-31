import { Link, router } from "expo-router";
import { TextInput, Pressable, Button, Image, Text, View, StyleSheet, TouchableOpacity, FlatList, Alert } from "react-native";
import { useFonts } from 'expo-font';
import React, { useState, useEffect } from 'react';
import { robotApiService } from "@/data/processing";
import AppCache from "@/data/cache";
import { useAuth } from "@/contexts/AuthContext";

// interface Robot {
//     team_num: number;
//     rank_value: number;
//     picture_path: string;
//     vision_sys: string;
//     drive_train: string;
//     ground_intake: boolean;
//     source_intake: boolean;
//     L1_scoring: boolean;
//     L2_scoring: boolean;
//     L3_scoring: boolean;
//     L4_scoring: boolean;
//     remove: boolean;
//     processor: boolean;
//     net: boolean;
//     climb_deep: boolean;
//     climb_shallow: boolean;
//     matches: any[];
//     avg_algae_scored: number;
//     avg_algae_removed: number;
//     avg_algae_processed: number;
//     avg_algae: number;
//     avg_L1: number;
//     avg_L2: number;
//     avg_L3: number;
//     avg_L4: number;
//     avg_coral: number;
// }

/*
TODO:
- fix login issues, search bar formatting
- bug fixes (see phone for bugs)
- fix back button on pregame
- more analytics
- fix robotdisplay. 
- see why graphs aren't displaying correctly
- see the data. 
*/

interface RobotOption {
    value: string;
    label: string;
}

const Login: React.FC = () => {
    const { session, signIn, signUp, loading: authLoading } = useAuth();

    // Auth form state
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [teamNumber, setTeamNumber] = useState<string>('');
    const [isSignUp, setIsSignUp] = useState<boolean>(false);
    const [authError, setAuthError] = useState<string | null>(null);

    const [text, setText] = useState<string>('');
    const [isDropdownVisible, setDropdownVisible] = useState<boolean>(false);
    const [selectedValue, setSelectedValue] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [robots, setRobots] = useState<Robot[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const [isSecondDropdownVisible, setSecondDropdownVisible] = useState<boolean>(false);
    const [selectedSecondValue, setSelectedSecondValue] = useState<string | null>(null);
    const [searchSecondQuery, setSearchSecondQuery] = useState<string>('');

    const secondOptions: string[] = ['Ventura', 'Aerospace'];
    const [regional, setRegional] = useState<string>('')

    // Redirect if already logged in
    useEffect(() => {
        if (session) {
            router.replace("/(login)/home");
        }
    }, [session]);
    
    const fetchRobots = async (regional: string): Promise<void> => {
        setLoading(true);
        setError(null);
        try {
            const robotData = await robotApiService.getAllRobots(regional);
            setRobots(robotData);
        } catch (err) {
            setError('Failed to fetch robot data');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRobots(regional);
    }, [regional]);

    // useEffect(() => {
    //     if (regional) {
    //         fetchRobots(regional);
    //     }
    // }, [regional]);


    const toggleDropdown = (): void => {
        setDropdownVisible(!isDropdownVisible);
        setSearchQuery('');
    };

    const handleSelect = (value: string): void => {
        setSelectedValue(value);
        setDropdownVisible(false);
    };

    const handleSearch = (query: string): void => {
        setSearchQuery(query);
    };

    const toggleSecondDropdown = async (): Promise<void> => {
        setSecondDropdownVisible(!isSecondDropdownVisible);
        setSearchSecondQuery('');
        // await fetchRobots(regional);
    };

    const handleSecondSelect = async (value: string): Promise<void> => {
        setSelectedSecondValue(value);
        if (value == "Aerospace") {
            setRegional('as')
        }
        else if (value == "Ventura") {
            setRegional('ve')
        }
        
        setLoading(true);
        setSecondDropdownVisible(false);
        setSelectedValue(null);
    };

    const [fontLoaded] = useFonts({
        'Koulen': require('../assets/fonts/Koulen-Regular.ttf'),
        'InterBold': require('../assets/fonts/Inter_18pt-Bold.ttf'),
        'InterExtraBold': require('../assets/fonts/Inter_18pt-ExtraBold.ttf')
    });

    if (!fontLoaded) {
        return <View style={styles.container}><Text>Loading...</Text></View>;
    }

    const filteredRobots: RobotOption[] = robots
        .filter(robot => 
            robot.team_num.toString().includes(searchQuery.toLowerCase())
        )
        .map(robot => ({
            value: robot.team_num.toString(),
            label: `Team ${robot.team_num}`
        }));

    return (
        <View style={styles.container}>
            <Image source={require('../assets/images/589_logo.png')} style={styles.logo} />
            <Text style={styles.title}>{isSignUp ? 'Sign Up' : 'Login'}</Text>
            <Text style={styles.subtitle}>Welcome to the 589 Scouting App!</Text>
            <Text style={styles.Smallsubtitle}>Email</Text>
            <TextInput
                style={styles.input}
                placeholder="Enter Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
            />
            <Text style={styles.Smallsubtitle}>Password</Text>
            <TextInput
                style={styles.input}
                placeholder="Enter Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
            />
            {isSignUp && (
                <>
                    <Text style={styles.Smallsubtitle}>Team Number</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter Team Number"
                        value={teamNumber}
                        onChangeText={setTeamNumber}
                        keyboardType="numeric"
                    />
                </>
            )}
            {authError && <Text style={styles.errorText}>{authError}</Text>}
            {/* Competition Dropdown */}
            <Text style={styles.Smallsubtitle}>Competition</Text> 
            <View style={{ position: 'relative' }}>
                <TouchableOpacity style={styles.dropdownButton} onPress={toggleSecondDropdown}>
                    <View style={styles.dropdownContent}>
                        <Text style={styles.dropdownButtonText}>
                            {selectedSecondValue || 'Select Competition'}
                        </Text>
                        <Text style={styles.dropdownArrow}>
                            {isSecondDropdownVisible ? '∧' : '∨'}
                        </Text>
                    </View>
                </TouchableOpacity>
                {isSecondDropdownVisible && (
                    <View style={styles.dropdownContainer}>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search..."
                            value={searchSecondQuery}
                            onChangeText={(text: string) => setSearchSecondQuery(text)}
                        />
                        <FlatList
                            data={secondOptions.filter(option => 
                                option.toLowerCase().includes(searchSecondQuery.toLowerCase())
                            )}
                            keyExtractor={(item: string, index: number) => index.toString()}
                            renderItem={({ item }: { item: string }) => (
                                <TouchableOpacity style={styles.option} onPress={async () => {
                                    await handleSecondSelect(item)
                                }}>
                                    <Text style={styles.optionText}>{item}</Text>
                                </TouchableOpacity>
                            )}
                            ListEmptyComponent={() => (
                                <Text style={styles.noResultsText}>No results found</Text>
                            )}
                        />
                    </View>
                )}
            </View>

            <View style={styles.container2}></View>

            

            <Pressable
                style={[
                    styles.buttonLogin,
                    (!email || !password || (isSignUp && !teamNumber)) && styles.buttonLoginDisabled
                ]}
                onPress={async () => {
                    setAuthError(null);
                    if (isSignUp) {
                        const { error } = await signUp(email, password, Number(teamNumber));
                        if (error) {
                            setAuthError(error.message);
                        } else {
                            Alert.alert('Success', 'Check your email to confirm your account! Check spam if you don\'t see it.');
                        }
                    } else {
                        const { error } = await signIn(email, password);
                        if (error) {
                            setAuthError(error.message);
                        }
                        // If successful, the session useEffect will redirect
                    }
                }}
                disabled={!email || !password || (isSignUp && !teamNumber) || authLoading}
            >
                <Text style={styles.buttonText}>{authLoading ? 'Loading...' : (isSignUp ? 'Sign Up' : 'Log In')}</Text>
            </Pressable>
            <Pressable
                style={styles.buttonLogin}
                onPress={() => setIsSignUp(!isSignUp)}
            >
                <Text style={styles.buttonText}>{isSignUp ? 'Back to Login' : 'Create Account'}</Text>
            </Pressable>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        padding: 25,
    },
    container2: {
        justifyContent: 'center',
        padding: 5,
    },
    title: {
        fontFamily: 'Koulen',
        fontSize: 45,
        alignSelf: 'flex-start',
        marginBottom: -10,
    },
    subtitle: {
        fontFamily: 'BPoppins',
        fontSize: 15,
        color: 'rgba(127, 127, 127, 255)',
        marginBottom: 10,
    },
    logo: {
        width: 100,
        height: 100,
        marginBottom: -15,
    },
    buttonLogin: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: '29%',
        borderRadius: 10,
        backgroundColor: 'rgba(0, 130, 190, 255)',
        borderWidth: 10,
        borderColor: 'rgba(0, 130, 190, 0)',
        marginTop: 10,
    },
    buttonText: {
        fontSize: 16,
        color: 'white',
        fontFamily: 'BPoppins',
        fontWeight: 'bold',
    },
    dropdownButton: {
        height: 45,
        width: '100%',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#949494',
        borderRadius: 8,
        paddingHorizontal: 10,
        backgroundColor: '#fff',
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
    dropdownContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dropdownArrow: {
        fontSize: 18,
        color: '#949494',
    },
    dropdownButtonText: {
        fontSize: 14,
        color: '#949494',
    },
    dropdownContainer: {
        position: 'absolute',
        top: '100%',
        left: 0,
        right: 0,
        zIndex: 100,
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        backgroundColor: '#fff',
        maxHeight: 200,
    },
    searchInput: {
        height: 40,
        borderBottomWidth: 1,
        borderBottomColor: '#ccc',
        paddingHorizontal: 10,
        fontSize: 16,
        backgroundColor: '#f8f8f8',
    },
    Smallsubtitle: {
        fontFamily: 'InterBold',
        fontSize: 16,
        textAlign: 'left',
        color: '#0071BC',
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
    dropdownButtonDisabled: {
        backgroundColor: '#f0f0f0',
        borderColor: '#ccc',
    },
    buttonLoginDisabled: {
        backgroundColor: 'rgba(0, 130, 190, 0.5)',
    },
    loadingText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#666',
    },
    errorText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#ff0000',
    },
});

export default Login;