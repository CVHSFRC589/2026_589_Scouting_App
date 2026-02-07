import { Link, router } from "expo-router";
import { TextInput, Pressable, Button, Image, Text, View, StyleSheet, TouchableOpacity, FlatList, ScrollView, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard,} from "react-native";
import SuccessModal from '../components/SuccessModal';
import { inputStyles } from "@/styles/common";
import { useFonts } from 'expo-font';
import React, { useState, useEffect } from 'react';
import { robotApiService } from "@/data/processing";
import AppCache from "@/data/cache";
import { useAuth } from "@/contexts/AuthContext";

interface RobotOption {
    value: string;
    label: string;
}

const Login: React.FC = () => {
    const { session, signIn, signUp, loading: authLoading } = useAuth();

    // Auth form state
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');
    const [username, setUsername] = useState<string>('');
    const [teamNumber, setTeamNumber] = useState<string>('');
    const [isSignUp, setIsSignUp] = useState<boolean>(false);
    const [authError, setAuthError] = useState<string | null>(null);

    const [justSignedUp, setJustSignedUp] = useState<boolean>(false);
    const [showSignUpSuccess, setShowSignUpSuccess] = useState(false);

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

    // State for password mismatch tracking
    const [passwordMismatch, setPasswordMismatch] = useState<boolean>(false);

    useEffect(() => {
        if (session && !justSignedUp) {
            router.replace("/(login)/home");
        }
    }, [session, justSignedUp]);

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
        if (regional) {
            fetchRobots(regional);
        }
    }, [regional]);

    // useEffect for live password mismatch checking
    useEffect(() => {
        if (isSignUp && confirmPassword.length > 0) {
            setPasswordMismatch(password !== confirmPassword);
        } else {
            setPasswordMismatch(false);
        }
    }, [password, confirmPassword, isSignUp]);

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
    };

    const handleSecondSelect = async (value: string): Promise<void> => {
        setSelectedSecondValue(value);
        if (value === "Aerospace") {
            setRegional('2026caae')
        }
        else if (value === "Ventura") {
            setRegional('2026caven')
        }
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
    const handleOutsidePress = () => {
        Keyboard.dismiss();
        setText('');
    }
    return (
        <TouchableWithoutFeedback onPress={handleOutsidePress}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                // keyboardVerticalOffset={100}
                style={{ flex: 1 , backgroundColor: 'transparent'}}
            >
                <ScrollView
                    contentContainerStyle={styles.container3}
                >
                    <View style={styles.container}>
                        <Image source={require('../assets/images/589_logo.png')} style={styles.logo} />
                        <Text style={styles.title}>{isSignUp ? 'Sign Up' : 'Login'}</Text>
                        <Text style={styles.subtitle}>Welcome to the 589 Scouting App!</Text>

                        <Text style={styles.Smallsubtitle}>Email</Text>
                        <TextInput
                            style={styles.dropdownButton}
                            placeholder="Enter Email"
                            value={email}
                            onChangeText={setEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                        />

                        {isSignUp && (
                            <>
                                <Text style={styles.Smallsubtitle}>Username</Text>
                                <TextInput
                                    style={styles.dropdownButton}
                                    placeholder="Enter Username"
                                    value={username}
                                    onChangeText={setUsername}
                                    autoCapitalize="none"
                                />
                            </>
                        )}

                        <Text style={styles.Smallsubtitle}>Password</Text>
                        <TextInput
                            style={styles.dropdownButton}
                            placeholder="Enter Password"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                        />

                        {isSignUp && (
                            <>
                                <Text style={styles.Smallsubtitle}>Confirm Password</Text>
                                <TextInput
                                    style={styles.dropdownButton}
                                    placeholder="Re-enter Password"
                                    value={confirmPassword}
                                    onChangeText={setConfirmPassword}
                                    secureTextEntry
                                />
                                {/* Live mismatch indicator */}
                                {passwordMismatch && (
                                    <Text style={styles.mismatchText}>Passwords do not match</Text>
                                )}
                                <Text style={styles.Smallsubtitle}>Team Number</Text>
                                <TextInput
                                    style={styles.dropdownButton}
                                    placeholder="Enter Team Number"
                                    value={teamNumber}
                                    onChangeText={setTeamNumber}
                                    keyboardType="numeric"
                                />
                            </>
                        )}

                        {authError && <Text style={styles.errorText}>{authError}</Text>}

                        {/* Competition Dropdown - only show during login */}
                        {!isSignUp && (
                            <>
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
                            </>
                        )}
                        <View style={styles.container2}></View>

                        <Pressable
                            style={[
                                styles.buttonLogin,
                                (!email || !password || (isSignUp && (!username || !teamNumber)) || (!isSignUp && !regional)) && styles.buttonLoginDisabled
                            ]}
                            onPress={async () => {
                                setAuthError(null);

                                // Validate competition is selected (only for login)
                                if (!isSignUp && !regional) {
                                    setAuthError('Please select a competition first.');
                                    return;
                                }

                                if (isSignUp) {
                                    // Check password match before signing up
                                    if (passwordMismatch) {
                                        setAuthError('Passwords do not match.');
                                        return;
                                    }
                                    const { error } = await signUp(email, password, username, Number(teamNumber));
                                    if (error) {
                                        setAuthError(error.message);
                                    } else {
                                        setJustSignedUp(true);
                                        setShowSignUpSuccess(true);
                                        setIsSignUp(false);

                                        setPassword('');
                                        setConfirmPassword('');
                                        setUsername('');
                                        setTeamNumber('');
                                    }
                                } else {
                                    setJustSignedUp(false);

                                    const { error } = await signIn(email, password);
                                    if (error) {
                                        setAuthError(error.message);
                                    } else {
                                        await AppCache.updateRegional(regional);
                                        // If successful, the session useEffect will redirect
                                    }
                                }
                            }}
                            disabled={!email || !password || (isSignUp && (!username || !teamNumber)) || (!isSignUp && !regional) || authLoading}
                        >
                            <Text style={styles.buttonText}>
                                {authLoading ? 'Loading...' : (isSignUp ? 'Sign Up' : 'Log In')}
                            </Text>
                        </Pressable>

                        <Pressable
                            style={styles.buttonLogin}
                            onPress={() => {
                                if (isSignUp) setJustSignedUp(false);
                                setIsSignUp(!isSignUp);
                            }}
                        >
                            <Text style={styles.buttonText}>{isSignUp ? 'Back to Login' : 'Create Account'}</Text>
                        </Pressable>

                        <SuccessModal
                            visible={showSignUpSuccess}
                            title="Account Created!"
                            details={[
                                { label: 'Next Step:', value: 'Check your email to confirm your account. Check spam if you don\'t see it.' },
                            ]}
                            onDismiss={() => setShowSignUpSuccess(false)}
                        />
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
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
    container3: {
        flexGrow: 1,
        justifyContent: 'center',
        // alignItems: 'center',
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
        paddingHorizontal: '10%',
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
        marginRight: 5,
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
    Smallsubtitle: {
        fontFamily: 'InterBold',
        fontSize: 16,
        textAlign: 'left',
        color: '#0071BC',
        marginTop: 10,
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
    // Style for mismatch text
    mismatchText: {
        color: '#ff0000',
        fontSize: 12,
        marginTop: -8,
        marginBottom: 8,
        fontFamily: 'InterBold',
    },
});

export default Login;