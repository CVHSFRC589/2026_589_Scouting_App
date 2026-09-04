import { router } from "expo-router";
import { TextInput, Pressable, Image, Text, View, StyleSheet, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard,} from "react-native";
import SuccessModal from '../components/SuccessModal';
import { useFonts } from 'expo-font';
import React, { useState, useEffect } from 'react';
import AppCache from "@/data/cache";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";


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

    const [, setText] = useState<string>('');
    const [, setSelectedValue] = useState<string | null>(null);

    const [isSecondDropdownVisible, setSecondDropdownVisible] = useState<boolean>(false);
    const [selectedSecondValue, setSelectedSecondValue] = useState<string | null>(null);
    const [searchSecondQuery, setSearchSecondQuery] = useState<string>('');

    const secondOptions: string[] = [ 'FIRST Championship Curie Division','Socal District Championship','Ventura District Competition', 'Aerospace District Competition',];
    const [regional, setRegional] = useState<string>('')

    // State for password mismatch tracking
    const [passwordMismatch, setPasswordMismatch] = useState<boolean>(false);

    useEffect(() => {
        if (session && !justSignedUp) {
            router.replace("/(login)/home");
        }
    }, [session, justSignedUp]);

    // useEffect for live password mismatch checking
    useEffect(() => {
        if (isSignUp && confirmPassword.length > 0) {
            setPasswordMismatch(password !== confirmPassword);
        } else {
            setPasswordMismatch(false);
        }
    }, [password, confirmPassword, isSignUp]);

    const toggleSecondDropdown = async (): Promise<void> => {
        setSecondDropdownVisible(!isSecondDropdownVisible);
        setSearchSecondQuery('');
    };

    const handleSecondSelect = async (value: string): Promise<void> => {
        setSelectedSecondValue(value);
        if (value === "FIRST Championship Curie Division") {
        setRegional('2026cur')
        }
        else if (value === "Socal District Championship") {
        setRegional('2026cascmp')
        }
        else if (value === "Aerospace District Competition") {
            setRegional('2026caasv')
        }
        else if (value === "Ventura District Competition") {
            setRegional('2026caven')  
        }
        else if (value === "SoCal Showdown") {
            setRegional('2026cass')
        }
        // else if (value === "San Francisco") {
        //     setRegional('2026casnf')
        // }
        // else if (value === "East Bay") {
        //     setRegional('2026caetb')
        // }
        // else if (value === "Demo") {
        //     setRegional('Demo')
        // }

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

    const handleOutsidePress = () => {
        Keyboard.dismiss();
        setText('');
    }
    return (
        <TouchableWithoutFeedback onPress={handleOutsidePress}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                            placeholderTextColor="#BDBDBD"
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
                                    placeholder="Enter your name"
                                    placeholderTextColor="#BDBDBD"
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
                            placeholderTextColor="#BDBDBD"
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
                                    placeholderTextColor="#BDBDBD"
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
                                    placeholder="Enter FRC Team Number"
                                    placeholderTextColor="#BDBDBD"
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
                                        <Text style={[
                                        styles.dropdownButtonText,
                                        { color: selectedSecondValue ? "#000" : "#BDBDBD" }
                                        ]}>
                                        {selectedSecondValue || 'Select Competition'}
                                        </Text>
                                        <Text style={styles.dropdownArrow}>
                                        {isSecondDropdownVisible ? '∧' : '∨'}
                                        </Text>
                                    </View>
                                    </TouchableOpacity>
                                    {isSecondDropdownVisible && (
                                        <View style={styles.dropdownContainer}>
                                            {secondOptions.filter(option =>
                                                option.toLowerCase().includes(searchSecondQuery.toLowerCase())
                                            ).length === 0 ? (
                                                <Text style={styles.noResultsText}>No results found</Text>
                                            ) : (
                                                secondOptions.filter(option =>
                                                    option.toLowerCase().includes(searchSecondQuery.toLowerCase())
                                                ).map((item, index) => (
                                                    <TouchableOpacity key={index} style={styles.option} onPress={async () => {
                                                        await handleSecondSelect(item)
                                                    }}>
                                                        <Text style={styles.optionText}>{item}</Text>
                                                    </TouchableOpacity>
                                                ))
                                            )}
                                        </View>
                                    )}
                                </View>
                            </>
                        )}
                        <View style={styles.container2}></View>

                        <Pressable
                            style={[
                                styles.buttonLogin,
                                (!email || !password || (isSignUp && !username) || (!isSignUp && !regional)) && styles.buttonLoginDisabled
                            ]}
                            onPress={async () => {
                                setAuthError(null);

                                if (!isSignUp && !regional) {
                                    setAuthError('Please select a competition first.');
                                    return;
                                }

                                if (isSignUp) {
                                    if (passwordMismatch) {
                                        setAuthError('Passwords do not match.');
                                        return;
                                    }
                                    const { error } = await signUp(email, password, username, teamNumber ? Number(teamNumber) : null);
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
                                        const { data: { user: signedInUser } } = await supabase.auth.getUser();
                                        const teamNum = signedInUser?.user_metadata?.team_number;
                                    
                                        await AppCache.saveData(Number(teamNum) || 0, regional);
                                        router.replace({ pathname: "/(login)/home", params: { regionalCode: regional } });
                                    }
                                }
                            }}
                            disabled={!email || !password || (isSignUp && !username) || (!isSignUp && !regional) || authLoading}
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
                                { label: 'Next Step:', value: 'Contact a member of 589 if you\'d like to submit reports.' },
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
        backgroundColor: '#0071BC',
        borderWidth: 10,
        borderColor: '#0071BC',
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
        color: '#BDBDBD',
    },
    dropdownButtonText: {
        fontSize: 14,
        color: '#000',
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
        color: '#000',
    },
    noResultsText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#000',
    },
    dropdownButtonDisabled: {
        backgroundColor: '#f0f0f0',
        borderColor: '#ccc',
    },
    buttonLoginDisabled: {
        backgroundColor: "#00BCF0",
        borderWidth: 10,
        borderColor: '#00BCF0',
    },
    loadingText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#BDBDBD',
    },
    errorText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#ff0000',
    },
    mismatchText: {
        color: '#ff0000',
        fontSize: 12,
        marginVertical: '2%',
        fontFamily: 'InterBold',
    },
});

export default Login;