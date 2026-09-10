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
    const [authSubmitting, setAuthSubmitting] = useState(false);

    const [justSignedUp, setJustSignedUp] = useState<boolean>(false);
    const [showSignUpSuccess, setShowSignUpSuccess] = useState(false);

    const [isSecondDropdownVisible, setSecondDropdownVisible] = useState<boolean>(false);
    const [selectedSecondValue, setSelectedSecondValue] = useState<string | null>(null);
    const [searchSecondQuery, setSearchSecondQuery] = useState<string>('');

    const secondOptions: string[] = [ 'FIRST Championship Curie Division','Socal District Championship','Ventura District Competition', 'Aerospace District Competition', 'SoCal Showdown'];
    const [regional, setRegional] = useState<string>('')

    const passwordMismatch = isSignUp && confirmPassword.length > 0 && password !== confirmPassword;
    const formIncomplete =
        !email.trim() ||
        !password ||
        (isSignUp && (!username.trim() || !confirmPassword)) ||
        (!isSignUp && !regional);

    useEffect(() => {
        if (session && !justSignedUp && !isSignUp) {
            router.replace("/(login)/home");
        }
    }, [session, justSignedUp, isSignUp]);

    const toggleSecondDropdown = (): void => {
        setSecondDropdownVisible((visible) => !visible);
        setSearchSecondQuery('');
    };

    const handleSecondSelect = (value: string): void => {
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
    };

    const handleAuthSubmit = async () => {
        if (authSubmitting || authLoading) return;

        const normalizedEmail = email.trim();
        const normalizedUsername = username.trim();
        setAuthError(null);

        if (!normalizedEmail || !password) {
            setAuthError('Please enter your email and password.');
            return;
        }
        if (!isSignUp && !regional) {
            setAuthError('Please select a competition first.');
            return;
        }

        let parsedTeamNumber: number | null = null;
        if (isSignUp) {
            if (!normalizedUsername) {
                setAuthError('Please enter a username.');
                return;
            }
            if (!confirmPassword || password !== confirmPassword) {
                setAuthError('Passwords do not match.');
                return;
            }
            if (teamNumber.trim()) {
                if (!/^\d+$/.test(teamNumber.trim()) || Number(teamNumber) <= 0) {
                    setAuthError('Team number must be a positive whole number.');
                    return;
                }
                parsedTeamNumber = Number(teamNumber);
            }
        }

        setAuthSubmitting(true);
        if (isSignUp) {
            // Set this before calling Supabase so an immediate SIGNED_IN event cannot
            // navigate away before the account-created message is shown.
            setJustSignedUp(true);
        } else {
            setJustSignedUp(false);
        }

        try {
            if (isSignUp) {
                const { error } = await signUp(
                    normalizedEmail,
                    password,
                    normalizedUsername,
                    parsedTeamNumber,
                );
                if (error) {
                    setJustSignedUp(false);
                    setAuthError(error.message);
                    return;
                }

                setShowSignUpSuccess(true);
                setIsSignUp(false);
                setPassword('');
                setConfirmPassword('');
                setUsername('');
                setTeamNumber('');
                return;
            }

            const { error } = await signIn(normalizedEmail, password);
            if (error) {
                setAuthError(error.message);
                return;
            }

            const { data, error: userError } = await supabase.auth.getUser();
            if (userError) throw userError;
            const teamNum = data.user?.user_metadata?.team_number;

            await AppCache.saveData(Number(teamNum) || 0, regional);
            router.replace({ pathname: "/(login)/home", params: { regionalCode: regional } });
        } catch (error) {
            setJustSignedUp(false);
            setAuthError(error instanceof Error ? error.message : 'Authentication failed. Please try again.');
        } finally {
            setAuthSubmitting(false);
        }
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
    }
    return (
        <TouchableWithoutFeedback onPress={handleOutsidePress}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 , backgroundColor: 'transparent'}}
            >
                <ScrollView
                    contentContainerStyle={styles.container3}
                    keyboardShouldPersistTaps="handled"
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
                            autoComplete="email"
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
                                    autoComplete="username-new"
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
                            autoComplete={isSignUp ? "new-password" : "current-password"}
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
                                    autoComplete="new-password"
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
                                                ).map((item) => (
                                                    <TouchableOpacity key={item} style={styles.option} onPress={() => handleSecondSelect(item)}>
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
                                (formIncomplete || authSubmitting || authLoading) && styles.buttonLoginDisabled
                            ]}
                            onPress={handleAuthSubmit}
                            disabled={formIncomplete || authSubmitting || authLoading}
                        >
                            <Text style={styles.buttonText}>
                                {authLoading || authSubmitting ? 'Loading...' : (isSignUp ? 'Sign Up' : 'Log In')}
                            </Text>
                        </Pressable>

                        <Pressable
                            style={styles.buttonLogin}
                            onPress={() => {
                                if (isSignUp) setJustSignedUp(false);
                                setAuthError(null);
                                setConfirmPassword('');
                                setIsSignUp((value) => !value);
                            }}
                            disabled={authSubmitting}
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
        fontFamily: 'InterBold',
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
        fontFamily: 'InterBold',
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
