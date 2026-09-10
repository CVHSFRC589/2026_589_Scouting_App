import React, { useState, useEffect, useCallback, JSX } from "react";
import {
  TextInput,
  View,
  ScrollView,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Stack, useLocalSearchParams, useGlobalSearchParams } from "expo-router";
import { useFonts } from "expo-font";
import BackButton from "@/components/BackButton";
import { supabase } from "@/lib/supabase";
import ErrorModal from '../../../../components/ErrorModal';
import Svg, { Rect, Text as SvgText, Line } from "react-native-svg";
import AppCache from "@/data/cache";
import { useAuth } from "@/contexts/AuthContext";
import { getAuthenticatedUsername } from '@/services/scoutingService';

interface MatchReport {
  id: number;
  team_number: number;
  match_number: number;
  regional_code: string;
  submitter_username: string;
  submitted_at: string;
  starting_position: string;
  auto_fuel_scored: number;
  auto_fuel_passed: number;
  tele_fuel_scored: number;
  tele_fuel_passed: number;
  auto_climb_level1: boolean;
  auto_climb_fail: boolean;
  tele_climb_level1: boolean;
  tele_climb_level2: boolean;
  tele_climb_level3: boolean;
  tele_climb_fail1: boolean;
  tele_climb_fail2: boolean;
  tele_climb_fail3: boolean;
  driver_rating: number;
  match_comments: string;
  was_disabled?: boolean;
  was_no_show?: boolean;
  played_defense?: boolean;
  had_malfunction?: boolean;
}

const MatchData = () => {
  const { team } = useGlobalSearchParams<{ team: string }>();
  const { user } = useAuth();
  const params = useLocalSearchParams();

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [, setMatchReports] = useState<MatchReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setTeamNumber] = useState<number>(0);
  const [, setAllMatches] = useState<MatchReport[]>([]);
  const [currentMatch, setCurrentMatch] = useState<MatchReport | null>(null);
  const [, setSelectedMatchNumber] = useState<number | null>(null);
  const [, setTeamComments] = useState<MatchReport[]>([]);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [regional, setRegional] = useState<string>('');
  const [tempDis, setTempDis] = useState(false);
  const [tempNo, setTempNo] = useState(false);
  const [tempDef, setTempDef] = useState(false);
  const [tempMal, setTempMal] = useState(false);
  const [tagDisabled, setTagDisabled] = useState<boolean>(false);
  const [tagNoShow, setTagNoShow] = useState<boolean>(false);
  const [tagDefense, setTagDefense] = useState<boolean>(false);
  const [tagMalfunction, setTagMalfunction] = useState<boolean>(false);
  const [isEditingTags, setIsEditingTags] = useState(false);
  const [tempDriverRating, setTempDriverRating] = useState(3);
  const [isEditingDriverRating, setIsEditingDriverRating] = useState(false);
  const [isSavingTags, setIsSavingTags] = useState(false);
  const [isSavingDriverRating, setIsSavingDriverRating] = useState(false);
  const [driverRating, setDriverRating] = useState(3);
  const [isSavingStartingPosition, setIsSavingStartingPosition] = useState(false);
  const [isEditingStartingPosition, setIsEditingStartingPosition] = useState(false);
  const [tempStartingPosition, setTempStartingPosition] = useState("");
  const [startingPosition, setStartingPosition] = useState("");
  const [isSavingAutoL1, setIsSavingAutoL1] = useState(false);
  const [isEditingAutoL1, setIsEditingAutoL1] = useState(false);
  const [autoL1Success, setAutoL1Success] = useState(false);
  const [autoL1Fail, setAutoL1Fail] = useState(false);
  const [autoL1Status, setAutoL1Status] = useState("");
  const [isSavingTele, setIsSavingTele] = useState(false);
  const [isEditingTele, setIsEditingTele] = useState(false);
  const [teleL1Status, setTeleL1Status] = useState<"success" | "fail" | "none">("none");
  const [teleL1Success, setTeleL1Success] = useState(false);
  const [teleL1Fail, setTeleL1Fail] = useState(false);
  const [teleL2Status, setTeleL2Status] = useState<"success" | "fail" | "none">("none");
  const [teleL2Success, setTeleL2Success] = useState(false);
  const [teleL2Fail, setTeleL2Fail] = useState(false);
  const [teleL3Status, setTeleL3Status] = useState<"success" | "fail" | "none">("none");
  const [teleL3Success, setTeleL3Success] = useState(false);
  const [teleL3Fail, setTeleL3Fail] = useState(false);
  const [isEditingFuel, setIsEditingFuel] = useState(false);
  const [isSavingFuel, setIsSavingFuel] = useState(false);
  const [tempTotalFuel, setTempTotalFuel] = useState(0);
  const [tempAutoFuelScored, setTempAutoFuelScored] = useState("");
  const [tempAutoFuelPassed, setTempAutoFuelPassed] = useState("");
  const [tempTeleFuelScored, setTempTeleFuelScored] = useState("");
  const [tempTeleFuelPassed, setTempTeleFuelPassed] = useState("");
  const [totalFuel, setTotalFuel] = useState(0);
  const [autoFuelScored, setAutoFuelScored] = useState(0);
  const [autoFuelPassed, setAutoFuelPassed] = useState(0);
  const [teleFuelScored, setTeleFuelScored] = useState(0);
  const [teleFuelPassed, setTeleFuelPassed] = useState(0);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState("");
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [robotComments, setRobotComments] = useState<RobotComment[]>([]);
  const [matchNumber, setMatchNumber] = useState(0);
  const rawRoles = user?.app_metadata?.roles;
  const roles: string[] = Array.isArray(rawRoles)
    ? rawRoles
    : typeof rawRoles === 'string'
      ? [rawRoles]
      : [];
  const canEdit = (roles.includes('mentor') || roles.includes('scout'));
  const isMentor = roles.includes('mentor');
  interface RobotComment {
  id: number;
  team_num: number;
  regional_code: string;
  comment: string;
  commenter: string;
  created_at: string;
}

  useEffect(() => {
  const loadRegional = async () => {
    const cache = await AppCache.getData();
    if (cache?.regional) setRegional(cache.regional);
  };
  loadRegional();
}, []);

const loadRobotComments = useCallback(async (matchNum?: number) => {
  const numToUse = matchNum ?? matchNumber;
  if (!team || !regional) return;
  if(!numToUse) return;
  try {
    if(!numToUse) return;
    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .eq('team_num', Number(team))
      .eq('regional_code', regional)
      .eq('match_num', numToUse)
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Error loading robot comments:', error);
      return;
    }
    setRobotComments(data || []);
  } catch (err) {
    console.error('Error loading robot comments:', err);
  }
}, [team, regional, matchNumber]);

  const fetchAllMatches = useCallback(async (teamNum: number, regionalCode: string) => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('match_reports')
        .select('*')
        .eq('team_number', teamNum)
        .eq('regional_code', regionalCode)
        .order('match_number', { ascending: true });

      if (error) {
        console.error('Error fetching matches:', error);
        setErrorMessage('Error loading matches: ' + error.message);
        setShowError(true);
        setLoading(false);
        return;
      }

      if (!data || data.length === 0) {
        setErrorMessage('No match data found for Team ' + teamNum);
        setShowError(true);
        setAllMatches([]);
        setCurrentMatch(null);
        setLoading(false);
        return;
      }

      setAllMatches(data);
      setMatchReports(data);
      
      const commentsData = data.filter(match => 
        match.match_comments && match.match_comments.trim() !== ''
      );
      setTeamComments(commentsData);
      
      const initialMatchNumber = params.matchNumber ? Number(params.matchNumber) : data[0].match_number;
      const initialMatch = data.find(m => m.match_number === initialMatchNumber) || data[0];
      
      setCurrentMatch(initialMatch);
      setTagDisabled(initialMatch?.was_disabled || false);
      setTagNoShow(initialMatch?.was_no_show || false);
      setTagDefense(initialMatch?.played_defense || false);
      setTagMalfunction(initialMatch?.had_malfunction || false);
      setTempDef(initialMatch?.played_defense || false);
      setTempNo(initialMatch?.was_no_show || false);
      setTempDis(initialMatch?.was_disabled || false);
      setTempMal(initialMatch?.had_malfunction || false);
      setSelectedMatchNumber(initialMatch.match_number);
      setTempDriverRating(initialMatch.driver_rating);
      setDriverRating(initialMatch.driver_rating);
      setStartingPosition(initialMatch.starting_position);
      setTempStartingPosition(initialMatch.starting_position);
      setAutoL1Success(initialMatch.auto_climb_level1);
      setAutoL1Fail(initialMatch.auto_climb_fail);
      if(initialMatch.auto_climb_level1 === true)
        setAutoL1Status("success");
      else if(initialMatch.auto_climb_fail === true)
        setAutoL1Status("fail");
      else
        setAutoL1Status("none");
      setTeleL1Success(initialMatch.tele_climb_level1);
      setTeleL2Success(initialMatch.tele_climb_level2);
      setTeleL3Success(initialMatch.tele_climb_level3);
      setTeleL1Fail(initialMatch.tele_climb_fail1);
      setTeleL2Fail(initialMatch.tele_climb_fail2);
      setTeleL3Fail(initialMatch.tele_climb_fail3);
      setTeleL1Status((initialMatch.tele_climb_level1 ? "success" : initialMatch.tele_climb_fail1 ? "fail" : "none"));
      setTeleL2Status((initialMatch.tele_climb_level2 ? "success" : initialMatch.tele_climb_fail2 ? "fail" : "none"));
      setTeleL3Status((initialMatch.tele_climb_level3 ? "success" : initialMatch.tele_climb_fail3 ? "fail" : "none"));
      const initialAutoFuelScored = initialMatch.auto_fuel_scored ?? 0;
      const initialAutoFuelPassed = initialMatch.auto_fuel_passed ?? 0;
      const initialTeleFuelScored = initialMatch.tele_fuel_scored ?? 0;
      const initialTeleFuelPassed = initialMatch.tele_fuel_passed ?? 0;
      const initialTotalFuel =
        initialAutoFuelScored +
        initialAutoFuelPassed +
        initialTeleFuelScored +
        initialTeleFuelPassed;
      setTempAutoFuelScored(String(initialAutoFuelScored));
      setTempAutoFuelPassed(String(initialAutoFuelPassed));
      setTempTeleFuelScored(String(initialTeleFuelScored));
      setTempTeleFuelPassed(String(initialTeleFuelPassed));
      setTempTotalFuel(initialTotalFuel);
      setAutoFuelScored(initialAutoFuelScored);
      setAutoFuelPassed(initialAutoFuelPassed);
      setTeleFuelScored(initialTeleFuelScored);
      setTeleFuelPassed(initialTeleFuelPassed);
      setTotalFuel(initialTotalFuel);
      setMatchNumber(initialMatchNumber);
      await loadRobotComments(initialMatchNumber);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch matches:', err);
      setErrorMessage('Failed to load match data: ' + (err instanceof Error ? err.message : 'Unknown error'));
      setShowError(true);
      setLoading(false);
    }
  }, [params.matchNumber, loadRobotComments]);

  useEffect(() => {
  const teamNum = params.team ? Number(params.team) : 0;
  setTeamNumber(teamNum);

  if (teamNum > 0 && regional) {
    fetchAllMatches(teamNum, regional);
  } else {
    setLoading(false);
  }
}, [params.team, params.matchNumber, fetchAllMatches, regional]);

  const toggleQuickTag = useCallback(async () => {
    if (!currentMatch || !isEditingTags) return;
    setIsSavingTags(true);
    try {
      let oldValDef = tagDefense;
      let oldValDis = tagDisabled;
      let oldValMal = tagMalfunction;
      let oldValNo = tagNoShow;

      setTagDefense(tempDef);
      setTagDisabled(tempDis);
      setTagMalfunction(tempMal);
      setTagNoShow(tempNo);

      const { error } = await supabase
        .from('scouting_reports')
        .update({ was_disabled: tempDis, was_no_show: tempNo, played_defense: tempDef, had_malfunction: tempMal})
        .eq('report_type', 'match')
        .eq('id', currentMatch.id);
      if(error) {
        console.error(`Error updating Quick Tags`, error);
        setTagDefense(oldValDef);
        setTagDisabled(oldValDis);
        setTagMalfunction(oldValMal);
        setTagNoShow(oldValNo);
        setTempDef(oldValDef);
        setTempDis(oldValDis);
        setTempMal(oldValMal);
        setTempNo(oldValNo);
      }
    } catch (err) {
      console.error(`Error changing Quick Tags:`, err);
      setErrorMessage(`Error updating Quick tag`);
      setShowError(true);
    } finally {
      setIsSavingTags(false);
    }
  }, [currentMatch, tagDisabled, tagNoShow, tagDefense, tagMalfunction, isEditingTags, tempDef, tempDis, tempMal, tempNo]);

  const toggleDriverRating = useCallback(async (rating: number) => {
    if(!currentMatch || !isEditingDriverRating) return;
    setIsSavingDriverRating(true);

    try {
      let oldValue = driverRating;
      setDriverRating(rating)
      const { error } = await supabase
        .from('scouting_reports')
        .update({driver_rating: rating})
        .eq('report_type', 'match')
        .eq('id', currentMatch.id);
      if(error) {
        console.error(`Error updating ${rating}:`, error);
        setDriverRating(oldValue)
      }
    } catch(err) {
      console.error(`Error setting driverRating to ${rating}`, err);
    } finally {
      setIsSavingDriverRating(false);
    }
  }, [currentMatch, driverRating, isEditingDriverRating]);

  const toggleStartingPosition = useCallback(async (sP: string) => {
    if(!currentMatch || !isEditingStartingPosition) return;
    setIsSavingStartingPosition(true);
    try {
      let oldValue = startingPosition;
      setStartingPosition(sP);
      const { error } = await supabase
        .from('scouting_reports')
        .update({starting_position: sP})
        .eq('report_type', 'match')
        .eq('id', currentMatch.id);
      if(error) {
        console.error(`Error updating ${sP}`, error);
        setStartingPosition(oldValue);
        setTempStartingPosition(oldValue);
      }
    } catch(err) {
      console.error(`Error setting startinPosition to ${sP}`, err);
    } finally {
      setIsSavingStartingPosition(false);
    }
  }, [currentMatch, startingPosition, isEditingStartingPosition])

  const toggleAutoL1Climb = useCallback(async (climb: string) => {
    if(!currentMatch || !isEditingAutoL1) return;
    setIsSavingAutoL1(true);
    try {
      let oldL1Success = autoL1Success;
      let oldL1Fail = autoL1Fail;
      let passValueSuccess = true;
      let passValueFail = false;
      if(climb === "fail") {
        setAutoL1Fail(true);
        setAutoL1Success(false);
        passValueFail = true;
        passValueSuccess = false;
      }
      else if(climb === "success") {
        setAutoL1Fail(false);
        setAutoL1Success(true);
        passValueFail = false;
        passValueSuccess = true;
      }
      else if(climb === "none") {
        setAutoL1Fail(false);
        setAutoL1Success(false);
        passValueFail = false;
        passValueSuccess = false;
      }
      const { error } = await supabase
        .from('scouting_reports')
        .update({auto_climb_level1: passValueSuccess, auto_climb_fail: passValueFail})
        .eq('report_type', 'match')
        .eq('id', currentMatch.id);
      if(error) {
        console.error(`Error updating Auto Climb to ${climb}`, error);
        setAutoL1Fail(oldL1Fail);
        setAutoL1Success(oldL1Success);
        setAutoL1Status(oldL1Success ? "success" : oldL1Fail ? "fail" : "none")
      }
    } catch(err) {
      console.error(`Error setting Auto Climb to ${climb}`, err);
    } finally {
      setIsSavingAutoL1(false);
    }
  }, [currentMatch, autoL1Fail, autoL1Success, isEditingAutoL1])
  
  const toggleTeleClimb = useCallback(async (
    status: "success" | "fail" | "none",
    climb: "l1" | "l2" | "l3",
  ) => {
    if(!currentMatch || !isEditingTele) return;
    setIsSavingTele(true);

    try {
      let oldValSuccess = (climb === "l1" ? teleL1Success : climb === "l2" ? teleL2Success : teleL3Success);
      let oldValFail = (climb === "l1" ? teleL1Fail : climb === "l2" ? teleL2Fail : teleL3Fail);
      let passValSuccess: boolean;
      let passValFail: boolean;
      if(status === "success")
      {
        passValSuccess = true;
        passValFail = false;
      }
      else if(status === "fail")
      {
        passValSuccess = false;
        passValFail = true;
      }
      else
      {
        passValSuccess = false;
        passValFail = false;
      }
      if(climb === "l1")
      {
        setTeleL1Fail(passValFail);
        setTeleL1Success(passValSuccess);
        const { error } =  await supabase
          .from('scouting_reports')
          .update({tele_climb_level1: passValSuccess, tele_climb_fail1: passValFail})
          .eq('report_type', 'match')
          .eq('id', currentMatch.id);
        if(error) {
          setTeleL1Success(oldValSuccess);
          setTeleL1Fail(oldValFail);
          setTeleL1Status(oldValSuccess ? "success" : oldValFail ? "fail" : "none");
          console.error(`Error updating tele climbl1`, error);
        }
      }
      else if(climb === "l2")
      {
        setTeleL2Fail(passValFail);
        setTeleL2Success(passValSuccess);
        const { error } =  await supabase
          .from('scouting_reports')
          .update({tele_climb_level2: passValSuccess, tele_climb_fail2: passValFail})
          .eq('report_type', 'match')
          .eq('id', currentMatch.id);
        if(error) {
          setTeleL2Success(oldValSuccess);
          setTeleL2Fail(oldValFail);
          setTeleL2Status(oldValSuccess ? "success" : oldValFail ? "fail" : "none");
          console.error(`Error updating tele climbl2`, error);
        }
      }
      else
      {
        setTeleL3Fail(passValFail);
        setTeleL3Success(passValSuccess);
        const { error } =  await supabase
          .from('scouting_reports')
          .update({tele_climb_level3: passValSuccess, tele_climb_fail3: passValFail})
          .eq('report_type', 'match')
          .eq('id', currentMatch.id);
        if(error) {
          setTeleL3Success(oldValSuccess);
          setTeleL3Fail(oldValFail);
          setTeleL3Status(oldValSuccess ? "success" : oldValFail ? "fail" : "none");
          console.error(`Error updating tele climbl3`, error);
        }
      }
    } catch(err) {
      console.error(`Error changing tele climb: `, err);
    } finally {
      setIsSavingTele(false);
    }
  }, [currentMatch, teleL1Fail, teleL1Success, teleL2Fail, teleL2Success, teleL3Fail, teleL3Success, isEditingTele])

  const toggleFuel = useCallback(async () =>{
    if(!currentMatch || !isEditingFuel) return;

    const nextAutoFuelPassed = Number(tempAutoFuelPassed || 0);
    const nextAutoFuelScored = Number(tempAutoFuelScored || 0);
    const nextTeleFuelPassed = Number(tempTeleFuelPassed || 0);
    const nextTeleFuelScored = Number(tempTeleFuelScored || 0);
    if (
      ![
        nextAutoFuelPassed,
        nextAutoFuelScored,
        nextTeleFuelPassed,
        nextTeleFuelScored,
      ].every((value) => Number.isInteger(value) && value >= 0)
    ) {
      setErrorMessage('Fuel counts must be non-negative whole numbers.');
      setShowError(true);
      return;
    }

    setIsSavingFuel(true);
    try {
      let oldTotalFuel = totalFuel;
      let oldAutoPassed = autoFuelPassed;
      let oldAutoScored = autoFuelScored;
      let oldTelePassed = teleFuelPassed;
      let oldTeleScored = teleFuelScored;
      const nextTotalFuel =
        nextAutoFuelPassed +
        nextAutoFuelScored +
        nextTeleFuelPassed +
        nextTeleFuelScored;
      setTotalFuel(nextTotalFuel);
      setAutoFuelPassed(nextAutoFuelPassed);
      setAutoFuelScored(nextAutoFuelScored);
      setTeleFuelPassed(nextTeleFuelPassed);
      setTeleFuelScored(nextTeleFuelScored);
      setTempTotalFuel(nextTotalFuel);
      setTempAutoFuelPassed(tempAutoFuelPassed === "" ? "0" : tempAutoFuelPassed);
      setTempAutoFuelScored(tempAutoFuelScored === "" ? "0" : tempAutoFuelScored);
      setTempTeleFuelPassed(tempTeleFuelPassed === "" ? "0" : tempTeleFuelPassed);
      setTempTeleFuelScored(tempTeleFuelScored === "" ? "0" : tempTeleFuelScored);
      const { error } = await supabase
        .from('scouting_reports')
        .update({
          tele_fuel_scored: nextTeleFuelScored,
          tele_fuel_passed: nextTeleFuelPassed,
          auto_fuel_passed: nextAutoFuelPassed,
          auto_fuel_scored: nextAutoFuelScored,
        })
        .eq('report_type', 'match')
        .eq('id', currentMatch.id);
      if(error) {
        setTotalFuel(oldTotalFuel);
        setAutoFuelPassed(oldAutoPassed);
        setAutoFuelScored(oldAutoScored);
        setTeleFuelPassed(oldTelePassed);
        setTeleFuelScored(oldTeleScored);
        setTempTotalFuel((oldTotalFuel));
        setTempAutoFuelPassed(String(oldAutoPassed));
        setTempAutoFuelScored(String(oldAutoScored));
        setTempTeleFuelPassed(String(oldTelePassed));
        setTempTeleFuelScored(String(oldTeleScored));
        console.error(`Error updating Fuel`, error);
      }
    } catch(err) {
      console.error(`Error updating Fuel`, err);
    } finally {
      setIsSavingFuel(false);
    }
  }, [isEditingFuel, tempAutoFuelPassed, tempAutoFuelScored, tempTeleFuelPassed, tempTeleFuelScored, autoFuelPassed, autoFuelScored, currentMatch, teleFuelPassed, teleFuelScored, totalFuel])

  
  function changeAutoL1(climb: string) {
    if(climb === "success")
    {
      if(autoL1Success === false)
        setAutoL1Status("success");
      else if(autoL1Success === true)
        setAutoL1Status("none");
    }
    else if(climb === "fail")
    {
      if(autoL1Fail === false)
        setAutoL1Status("fail");
      
      else if(autoL1Fail === true)
        setAutoL1Status("none");
    }
  }
  const handleSubmitComment = async () => {
    if (!newComment.trim()) {
      setCommentError('Please enter a comment.');
      return;
    }

    setIsSubmittingComment(true);
    setCommentError(null);

    try {
      const commenter = await getAuthenticatedUsername();

      const { error } = await supabase
        .from('comments')
        .insert({
          match_num: matchNumber,
          team_num: Number(team),
          regional_code: regional,
          created_at: new Date().toISOString(),
          commenter,
          comment: newComment.trim(),

        });

      if (error) {
        console.error('Error submitting comment:', error);
        setCommentError('Failed to submit comment. Please try again.');
        return;
      }

      setNewComment('');
      setShowCommentModal(false);
      await loadRobotComments();
    } catch (error: unknown) {
      console.error('Error submitting comment:', error);
      setCommentError(
        'Failed to submit comment: ' +
          (error instanceof Error ? error.message : 'Unknown error'),
      );
    } finally {
      setIsSubmittingComment(false);
    }
  };

  function changeTele(climb: string, status: string, sF: string) 
  {
    let fail: boolean;
    let success: boolean;
    if(sF === "success")
    {
      if(status === "success")
      {
        fail = false;
        success = false;
      }
      else
      {
        success = true;
        fail = false;
      }
    }
    else
    {
      if(status === "fail")
      {
        fail = false;
        success = false;
      }
      else
      {
        fail = true;
        success = false;
      }
    }
    if(climb === "l1")
    {
      setTeleL1Status((success ? "success" : fail ? "fail" : "none"));
      setTeleL2Status("none");
      setTeleL3Status("none");
    }
    else if(climb === "l2")
    {

      setTeleL2Status((success ? "success" : fail ? "fail" : "none"));
      setTeleL1Status("none");
      setTeleL3Status("none");
    }
    else
    {
      setTeleL3Status((success ? "success" : fail ? "fail" : "none"));
      setTeleL2Status("none");
      setTeleL1Status("none");
    }
  }

  if (!fontLoaded || loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#0071BC" />
        <Text style={{ marginTop: 10 }}>Loading match data...</Text>
      </View>
    );
  }

  if (!currentMatch) {
    return (
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <Text>No match data available</Text>
      </View>
    );
  }

const renderFuelBarChart = () => {
  const barWidth = 90;
  const chartHeight = 225;
  const chartPadding = { top: 10, right: 5, bottom: 15, left: 40 };
  const totalChartWidth = 100;

  
  const autoScored = currentMatch?.auto_fuel_scored || 0;
  const teleScored = currentMatch?.tele_fuel_scored || 0;
  const autoPassed = currentMatch?.auto_fuel_passed || 0;
  const telePassed = currentMatch?.tele_fuel_passed || 0;

  const maxValue = autoScored + teleScored + autoPassed + telePassed;
  const yAxisMax = Math.ceil(maxValue / 10) * 10 || 10;
  const yAxisStep = yAxisMax / 5;

  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const x = 8;
  let currentY = chartHeight - chartPadding.bottom;
  const bars: JSX.Element[] = [];

  
  if (teleScored > 0) {
    const height = (teleScored / yAxisMax) * plotHeight;
    currentY -= height;
    const isTopSegment = autoScored === 0 && telePassed === 0 && autoPassed === 0;

    if (isTopSegment) {
      const roundRadius = Math.min(8, height * 0.5);
      const capHeight = roundRadius * 2;
      
      bars.push(
        <React.Fragment key="tele-scored">
          <Rect x={x} y={currentY + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFA500" />
          <Rect x={x} y={currentY} width={barWidth} height={capHeight} fill="#FFA500" rx={roundRadius} ry={roundRadius} />
        </React.Fragment>
      );
    } else {
      bars.push(
        <Rect key="tele-scored" x={x} y={currentY} width={barWidth} height={height} fill="#FFA500" />
      );
    }
  }

  
  if (autoScored > 0) {
    const height = (autoScored / yAxisMax) * plotHeight;
    currentY -= height;
    const isTopSegment = telePassed === 0 && autoPassed === 0;

    if (isTopSegment) {
      const roundRadius = Math.min(8, height * 0.5);
      const capHeight = roundRadius * 2;
      
      bars.push(
        <React.Fragment key="auto-scored">
          <Rect x={x} y={currentY + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFB84D" />
          <Rect x={x} y={currentY} width={barWidth} height={capHeight} fill="#FFB84D" rx={roundRadius} ry={roundRadius} />
        </React.Fragment>
      );
    } else {
      bars.push(
        <Rect key="auto-scored" x={x} y={currentY} width={barWidth} height={height} fill="#FFB84D" />
      );
    }
  }
  
  if (telePassed > 0) {
    const height = (telePassed / yAxisMax) * plotHeight;
    currentY -= height;
    const isTopSegment = autoPassed === 0;

    if (isTopSegment) {
      const roundRadius = Math.min(8, height * 0.5);
      const capHeight = roundRadius * 2;
      
      bars.push(
        <React.Fragment key="tele-passed">
          <Rect x={x} y={currentY + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFD700" />
          <Rect x={x} y={currentY} width={barWidth} height={capHeight} fill="#FFD700" rx={roundRadius} ry={roundRadius} />
        </React.Fragment>
      );
    } else {
      bars.push(
        <Rect key="tele-passed" x={x} y={currentY} width={barWidth} height={height} fill="#FFD700" />
      );
    }
  }

  
  if (autoPassed > 0) {
    const height = (autoPassed / yAxisMax) * plotHeight;
    
    const roundRadius = Math.min(8, height * 0.5);
    const capHeight = roundRadius * 2;
    
    bars.push(
      <React.Fragment key="auto-passed">
        <Rect x={x} y={currentY - height + roundRadius} width={barWidth} height={Math.max(0, height - roundRadius)} fill="#FFE699" />
        <Rect x={x} y={currentY - height} width={barWidth} height={capHeight} fill="#FFE699" rx={roundRadius} ry={roundRadius} />
      </React.Fragment>
    );
  }

  return (
    <View style={{ flexDirection: "row" }}>
      <View style={{ width: chartPadding.left, height: chartHeight }}>
        <Svg width={chartPadding.left} height={chartHeight}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const value = yAxisMax - i * yAxisStep;
            const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;
            return (
              <SvgText key={i} x={chartPadding.left - 15} y={y + 15} fontSize="12" fill="#000" textAnchor="end">
                {Math.round(value)}
              </SvgText>
            );
          })}
        </Svg>
      </View>

      <View style={styles.chartContainer}>
        <Svg width={totalChartWidth + chartPadding.right} height={chartHeight}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const y = chartPadding.top + (i * (chartHeight - chartPadding.top - chartPadding.bottom)) / 5;
            return (
              <Line key={i} x1={0} y1={y} x2={totalChartWidth + chartPadding.right} y2={y} stroke="#e0e0e0" strokeWidth="1" />
            );
          })}
          {bars}
        </Svg>
      </View>
    </View>
  );
};




  const renderClimbRow = ({ status, climb }: { status: "success" | "fail" | "none"; climb: "l1" | "l2" | "l3"  }) => (
    <View style={styles.climbRow}>
      <Pressable
        disabled={!isEditingTele || isSavingTele}
        onPress={() => changeTele(climb, status, "success")}
        style={[
          styles.climbChoiceButton,
          styles.climbSuccessButton,
          status === "success" && styles.climbChoiceSelected,
          status === "none" && styles.climbNone,
        ]}
      >
        <Text style={styles.climbChoiceText}>Success</Text>
      </Pressable>
      <Pressable
        disabled={!isEditingTele || isSavingTele}
        onPress={() => changeTele(climb, status, "fail")}
        style={[
          styles.climbChoiceButton,
          styles.climbFailButton,
          status === "fail" && styles.climbChoiceSelected,
          status === "none" && styles.climbNone,
        ]}
      >
        <Text style={styles.climbChoiceText}>Fail</Text>
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{flex: 1}}
      >
      <ScrollView>
        <View style={styles.container}>
          <Stack.Screen options={{ headerShown: false }} />
          <BackButton buttonName="Home Page" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0 }}>
            <Text style={styles.teamnumber}>{currentMatch?.team_number}</Text>
            <Text style={styles.title}>MATCH DATA</Text>
          </View>
          <Text style={styles.miniSubtitle}>Match Number: {currentMatch?.match_number}</Text>

          {
            isMentor ?
            (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.subtitle}>Fuel</Text>
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingFuel) {
                      setTempTotalFuel((totalFuel || 0));
                      setTempAutoFuelPassed(String(autoFuelPassed || 0));
                      setTempAutoFuelScored(String(autoFuelScored || 0));
                      setTempTeleFuelPassed(String(teleFuelPassed || 0));
                      setTempTeleFuelScored(String(teleFuelScored || 0));
                      setIsEditingFuel(false);
                    } else {
                      setIsEditingFuel(true);
                    }
                  }}
                  style={styles.editButton}
                >
                  <Image
                    source={require("../../../../assets/images/editpencil4x.png")}
                    style={styles.editButtonImage}
                  />
                </TouchableOpacity>
              </View>
            )
            :
            (
              <Text style={styles.subtitle}>Fuel</Text>
            )
          }
          <View style={styles.line}></View>
          {(() => {
            return (
              <>
                <View style={styles.fuelRow}>
                  <View style={{ width: 140 }}>
                    {renderFuelBarChart()}
                  </View>
                  <View style={styles.fuelStats}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={styles.fuelTotalText}>Total Fuel: {tempTotalFuel}</Text>
                    </View>

                    <View style={styles.fuelStatLine}>
                      <View style={[styles.fuelDot, { backgroundColor: "#FFE699" }]} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={styles.fuelStatText}>Auto Passed: </Text>
                          <TextInput
                            keyboardType="numeric"
                            style={[styles.fuelStatTextEdit, !isEditingFuel && {borderColor: 'transparent', paddingHorizontal: 0}]}
                            placeholder={"0"}
                            placeholderTextColor={"#999"}
                            value={String(tempAutoFuelPassed)}
                            editable={isEditingFuel}
                            onChangeText={(text) => setTempAutoFuelPassed(text)}
                          />
                        </View>
                      </View>
                    
                    <View style={styles.fuelStatLine}>
                      <View style={[styles.fuelDot, { backgroundColor: "#FFD700" }]} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1}}>
                          <Text style={styles.fuelStatText}>Tele Passed: </Text>
                          <TextInput
                            keyboardType="numeric"
                            style={[styles.fuelStatTextEdit, !isEditingFuel && {borderColor: 'transparent', paddingHorizontal: 0}]}
                            placeholder={"0"}
                            placeholderTextColor={"#999"}
                            value={String(tempTeleFuelPassed)}
                            editable={isEditingFuel}
                            onChangeText={(text) => setTempTeleFuelPassed(text)}
                          />
                        </View>
                      </View>
                    
                    <View style={styles.fuelStatLine}>
                      <View style={[styles.fuelDot, { backgroundColor: "#FFB84D" }]} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={styles.fuelStatText}>Auto Scored: </Text>
                          <TextInput
                            keyboardType="numeric"
                            style={[styles.fuelStatTextEdit, !isEditingFuel && {borderColor: 'transparent', paddingHorizontal: 0}]}
                            placeholder={""}
                            placeholderTextColor={"#999"}
                            value={String(tempAutoFuelScored)}
                            editable={isEditingFuel}
                            onChangeText={(text) => setTempAutoFuelScored(text)}
                          />
                        </View>
                      </View>
                    
                    <View style={styles.fuelStatLine}>
                      <View style={[styles.fuelDot, { backgroundColor: "#FFA500" }]} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>                   
                          <Text style={styles.fuelStatText}>Tele Scored: </Text>
                          <TextInput
                            keyboardType="numeric"
                            style={[styles.fuelStatTextEdit, !isEditingFuel && {borderColor: 'transparent', paddingHorizontal: 0}]}
                            placeholder={"0"}
                            placeholderTextColor={"#999"}
                            value={String(tempTeleFuelScored)}
                            editable={isEditingFuel}
                            onChangeText={(text) => setTempTeleFuelScored(text)}
                          />
                        </View> 
                      </View>
                  </View>
                </View>
                {isEditingFuel && (
                  <View style={styles.editButtonsContainer}>
                    <TouchableOpacity
                      style={styles.cancelEditButton}
                      onPress={() => {
                        setTempTotalFuel((totalFuel || 0));
                        setTempAutoFuelPassed(String(autoFuelPassed || 0));
                        setTempAutoFuelScored(String(autoFuelScored || 0));
                        setTempTeleFuelPassed(String(teleFuelPassed || 0));
                        setTempTeleFuelScored(String(teleFuelScored || 0));
                        setIsEditingFuel(false);
                      }}
                      disabled={isSavingFuel}
                    >
                      <Text style={styles.cancelEditButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveEditButton, isSavingFuel && { opacity: 0.6 }]}
                      onPress={async () => {
                        await toggleFuel();
                        setIsEditingFuel(false);
                      }}
                      disabled={isSavingFuel}
                    >
                      <Text style={styles.saveEditButtonText}>
                        {isSavingFuel ? 'Saving...' : 'Save Changes'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )
          })()}
          { isMentor ? 
            (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.subtitle}>Climb</Text>
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingTele) {
                      setTeleL1Status((teleL1Success ? "success" : teleL1Fail ? "fail" : "none"))
                      setTeleL2Status((teleL2Success ? "success" : teleL2Fail ? "fail" : "none"))
                      setTeleL3Status((teleL3Success ? "success" : teleL3Fail ? "fail" : "none"))
                      setIsEditingTele(false);
                    } else {
                      setIsEditingTele(true);
                    }
                  }}
                  style={styles.editButton}
                >
                  <Image
                    source={require("../../../../assets/images/editpencil4x.png")}
                    style={styles.editButtonImage}
                  />
                </TouchableOpacity>
              </View>
            )
            :
            (
              <Text style={styles.subtitle}>Climb</Text>
            )
          }
          <View style={styles.line}></View>
          {(() => {
            return (
              <>
                <View style={styles.climbPanel}>
                  <View style={styles.climbPanelLeft}>
                    <Image source={require("@/assets/images/Climb4x.png")} style={styles.ladderImageSmall} />
                  </View>
                  <View style={styles.climbPanelRight}>
                    {renderClimbRow({ status: teleL3Status, climb: "l3" })}
                    {renderClimbRow({ status: teleL2Status, climb: "l2" })}
                    {renderClimbRow({ status: teleL1Status, climb: "l1" })}
                  </View>
                </View>
                {isEditingTele && (
                  <View style={styles.editButtonsContainer}>
                    <TouchableOpacity
                      style={styles.cancelEditButton}
                      onPress={() => {
                        setTeleL1Status((teleL1Success ? "success" : teleL1Fail ? "fail" : "none"))
                        setTeleL2Status((teleL2Success ? "success" : teleL2Fail ? "fail" : "none"))
                        setTeleL3Status((teleL3Success ? "success" : teleL3Fail ? "fail" : "none"))
                        setIsEditingTele(false);
                      }}
                      disabled={isSavingTele}
                    >
                      <Text style={styles.cancelEditButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveEditButton, isSavingTele && { opacity: 0.6 }]}
                      onPress={async () => {
                        await toggleTeleClimb(teleL1Status, "l1")
                        await toggleTeleClimb(teleL2Status, "l2")
                        await toggleTeleClimb(teleL3Status, "l3")
                        setIsEditingTele(false);
                      }}
                      disabled={isSavingTele}
                    >
                      <Text style={styles.saveEditButtonText}>
                        {isSavingTele ? 'Saving...' : 'Save Changes'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )
          })()}
          { isMentor?
            (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.subtitle}>Auto L1</Text>
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingAutoL1) {
                      setAutoL1Status((autoL1Success ? "success" : autoL1Fail ? "fail" : "none"))
                      setIsEditingAutoL1(false);
                    } else {
                      setIsEditingAutoL1(true);
                    }
                  }}
                  style={styles.editButton}
                >
                  <Image
                    source={require("../../../../assets/images/editpencil4x.png")}
                    style={styles.editButtonImage}
                  />
                </TouchableOpacity>
              </View>
            )
            :
            (
              <Text style={styles.subtitle}>Auto L1</Text>
            )
          }
          <View style={styles.line}></View>
          {(() => {
            return (
              <>
                <View style={styles.l1AutoPanel}>
                  <View style={styles.l1AutoPanelRight}>
                    <View style={styles.l1AutoButtonRow}>
                      <Pressable
                        disabled={!isEditingAutoL1 || isSavingAutoL1}
                        onPress={() => changeAutoL1("success")}
                        style={[
                          styles.l1AutoButton,
                          styles.climbSuccessButton,
                          autoL1Status === "success" && styles.climbChoiceSelected,
                          autoL1Status === "none" && styles.climbNone
                        ]}
                      >
                        <Text style={styles.climbChoiceText}>Success</Text>
                      </Pressable>
                      <Pressable
                        disabled={!isEditingAutoL1 || isSavingAutoL1}
                        onPress={() => changeAutoL1("fail")}
                        style={[
                          styles.l1AutoButton,
                          styles.climbFailButton,
                          autoL1Status === "fail" && styles.climbChoiceSelected,
                          autoL1Status === "none" && styles.climbNone,
                        ]}
                      >
                        <Text style={styles.climbChoiceText}>Fail</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
                {isEditingAutoL1 && (
                  <View style={styles.editButtonsContainer}>
                    <TouchableOpacity
                      style={styles.cancelEditButton}
                      onPress={() => {
                        setAutoL1Status((autoL1Success ? "success" : autoL1Fail ? "fail" : "none"))
                        setIsEditingAutoL1(false);
                      }}
                      disabled={isSavingAutoL1}
                    >
                      <Text style={styles.cancelEditButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveEditButton, isSavingAutoL1 && { opacity: 0.6 }]}
                      onPress={async () => {
                        await toggleAutoL1Climb(autoL1Status);
                        setIsEditingAutoL1(false);
                      }}
                      disabled={isSavingAutoL1}
                    >
                      <Text style={styles.saveEditButtonText}>
                        {isSavingAutoL1 ? 'Saving...' : 'Save Changes'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )
          })()}
          { isMentor ?
            (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.subtitle}>Starting Position</Text>
                <TouchableOpacity
                  onPress={() => {
                    if(isEditingStartingPosition) {
                      setTempStartingPosition(startingPosition);
                      setIsEditingStartingPosition(false);
                    } else {
                      setIsEditingStartingPosition(true);
                    }
                  }}
                  style={styles.editButton}
                >
                  <Image
                    source={require("../../../../assets/images/editpencil4x.png")}
                    style={styles.editButtonImage}
                  />
                </TouchableOpacity>
              </View>
            )
            :
            (
              <Text style={styles.subtitle}>Starting Position</Text>
            )
          }
          <View style={styles.line}></View>
          {(() => {
            return (
              <>
                <View style={styles.buttonRow}>
                  <Pressable
                    disabled={!isEditingStartingPosition || isSavingStartingPosition}
                    onPress={() => setTempStartingPosition("outpost")}
                    style={[
                      styles.positionButton,
                      tempStartingPosition === "outpost" && styles.selectedPositionButton,
                      styles.disabledPositionButton,
                    ]}
                  >
                    <Text style={styles.positionButtonText}>Outpost</Text>
                  </Pressable>
                  <Pressable
                    disabled={!isEditingStartingPosition || isSavingStartingPosition}
                    onPress={() => setTempStartingPosition("tower")}
                    style={[
                      styles.positionButton,
                      tempStartingPosition === "tower" && styles.selectedPositionButton,
                      styles.disabledPositionButton,
                    ]}
                  >
                    <Text style={styles.positionButtonText}>Tower</Text>
                  </Pressable>
                  <Pressable
                    disabled={!isEditingStartingPosition || isSavingStartingPosition}
                    onPress={() => setTempStartingPosition("depot")}
                    style={[
                      styles.positionButton,
                      tempStartingPosition === "depot" && styles.selectedPositionButton,
                      styles.disabledPositionButton,
                    ]}
                  >
                    <Text style={styles.positionButtonText}>Depot</Text>
                  </Pressable>
                </View>
                {isEditingStartingPosition && (
                  <View style={styles.editButtonsContainer}>
                    <TouchableOpacity
                      style={styles.cancelEditButton}
                      onPress={async () => {
                        await setTempStartingPosition(startingPosition);
                        setIsEditingStartingPosition(false);
                      }}
                      disabled={isSavingStartingPosition}
                    >
                      <Text style={styles.cancelEditButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveEditButton, isSavingStartingPosition && { opacity: 0.6 }]}
                      onPress={() => {
                        toggleStartingPosition(tempStartingPosition);
                        setIsEditingStartingPosition(false);
                      }}
                      disabled={isSavingStartingPosition}
                    >
                      <Text style={styles.saveEditButtonText}>
                        {isSavingStartingPosition ? 'Saving...' : 'Save Changes'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )
          })()}
          { isMentor ?
            (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
                <Text style={styles.subtitle}>Driver Rating</Text>
                <TouchableOpacity
                  onPress={() => {
                    if(isEditingDriverRating) {
                      setTempDriverRating(driverRating);
                      setIsEditingDriverRating(false);
                    } else {
                      setIsEditingDriverRating(true);
                    }
                  }}
                  style={styles.editButton}
                >
                  <Image
                    source={require("../../../../assets/images/editpencil4x.png")}
                    style={styles.editButtonImage}
                  />
                </TouchableOpacity>
              </View>
            )
            :
            (
              <Text style={styles.subtitle}>Driver Rating</Text>
            )
          }
          <View style={styles.line}></View>
          {(() => {
            return (
              <>
                <View style={styles.driverRatingRow}>
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <Pressable
                      key={rating}
                      disabled={!isEditingDriverRating || isSavingDriverRating}
                      onPress={() => setTempDriverRating(rating)}
                      style={[
                        styles.driverRatingButton,
                        rating === tempDriverRating
                          ? styles.driverRatingButtonActive
                          : styles.driverRatingButtonInactive,
                      ]}
                    >
                      <Text style={styles.driverRatingButtonText}>{rating}</Text>
                    </Pressable>
                  ))}
                </View>
                {isEditingDriverRating && (
                  <View style={styles.editButtonsContainer}>
                    <TouchableOpacity
                      style={styles.cancelEditButton}
                      onPress={async () => {
                        await setTempDriverRating(driverRating);
                        setIsEditingDriverRating(false);
                      }}
                      disabled={isSavingDriverRating}
                    >
                      <Text style={styles.cancelEditButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.saveEditButton, isSavingDriverRating && { opacity: 0.6 }]}
                      onPress={async () => {
                        await toggleDriverRating(tempDriverRating);
                        setIsEditingDriverRating(false);
                      }}
                      disabled={isSavingDriverRating}
                    >
                      <Text style={styles.saveEditButtonText}>
                        {isSavingDriverRating ? 'Saving...' : 'Save Changes'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )
          })()}
          { isMentor? 
            (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.subtitle}>Quick Tags</Text>
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingTags) {
                      setTempDef(tagDefense);
                      setTempDis(tagDisabled);
                      setTempMal(tagMalfunction)
                      setTempNo(tagNoShow);
                      setIsEditingTags(false);
                    } else {
                      setIsEditingTags(true);
                    }
                  }}
                  style={styles.editButton}
                >
                  <Image
                    source={require("../../../../assets/images/editpencil4x.png")}
                    style={styles.editButtonImage}
                  />
                </TouchableOpacity>
              </View>
            )
            :
            (
              <Text style={styles.subtitle}>Quick Tags</Text>
            )
          }
          <View style={styles.line}></View>
          {(() => {
            const allZero = !tempDis && !tempNo && !tempDef && !tempMal;

            const getTagStyle = (isActive: boolean) => {
              if (allZero) {
                return styles.quickTagBoxGray;
              }
              return isActive ? styles.quickTagBoxNavyBlue : styles.quickTagBoxDarkBlue;
            }

            return (
              <>
                <View style={styles.quickTagsContainer}>
                  <View style={styles.column}>
                    <Pressable
                      onPress={() => setTempDis(!tempDis)}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tempDis)}
                    >
                      <Text style={styles.quickTagText}>Disabled</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setTempDef(!tempDef)}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tempDef)}
                    >
                      <Text style={styles.quickTagText}>Defense</Text>
                    </Pressable>
                  </View>
                  <View style={styles.column}>
                    <Pressable
                      onPress={() => setTempNo(!tempNo)}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tempNo)}
                    >
                      <Text style={styles.quickTagText}>No Show</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setTempMal(!tempMal)}
                      disabled={!isEditingTags || isSavingTags}
                      style={getTagStyle(tempMal)}
                    >
                      <Text style={styles.quickTagText}>Malfunction</Text>
                    </Pressable>
                  </View>
                </View>
                {isEditingTags && (
                <View style={styles.editButtonsContainer}>
                  <TouchableOpacity
                    style={styles.cancelEditButton}
                    onPress={async () => {
                      await setTempDef(tagDefense);
                      await setTempDis(tagDisabled);
                      await setTempMal(tagMalfunction)
                      await setTempNo(tagNoShow);
                      await setIsEditingTags(false);
                    }}
                    disabled={isSavingTags}
                  >
                    <Text style={styles.cancelEditButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveEditButton, isSavingTags && { opacity: 0.6 }]}
                    onPress={async() => {
                      await toggleQuickTag();
                      setIsEditingTags(false);
                    }}
                    disabled={isSavingTags}
                  >
                    <Text style={styles.saveEditButtonText}>
                      {isSavingTags ? 'Saving...' : 'Save Changes'}
                    </Text>
                  </TouchableOpacity>
                </View>
                )}
              </>
            );
          })()}
          <View style={{ marginBottom: 10 }}>
            { canEdit ?
              (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={styles.subtitle}>Comments</Text>
                  <TouchableOpacity
                    style={styles.addCommentButton}
                    onPress={() => {
                      setCommentError(null);
                      setNewComment('');
                      setShowCommentModal(true);
                    }}
                  >
                    <Text style={styles.addCommentButtonText}>+</Text>
                  </TouchableOpacity>
                </View>
              )
              :
              (
                <Text style={styles.subtitle}>Comments</Text>
              )
            }
            <View style={styles.line}></View>
            {robotComments.length === 0 ? (
              <View style={styles.commentBox}>
                <Text style={styles.textComment}>No comments available</Text>
              </View>
            ) : (
              robotComments.map((comment) => (
                <View key={comment.id} style={styles.commentBox}>
                  <Text style={styles.textComment}>{comment.comment}</Text>
                  <Text style={styles.commentSubmitter}>
                    - {comment.commenter}, {new Date(comment.created_at).toLocaleDateString()}
                  </Text>
                </View>
              ))
            )}
          </View>

          <ErrorModal
            visible={showError}
            message={errorMessage}
            onDismiss={() => setShowError(false)}
          />
          <Modal
            visible={showCommentModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowCommentModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContainer}>
                <Text style={styles.modalTitle}>Add Comment</Text>
                <Text style={styles.modalSubtitle}>Team {team}</Text>

                <TextInput
                  style={styles.commentInput}
                  placeholder="Enter your note here..."
                  placeholderTextColor="#BDBDBD"
                  value={newComment}
                  onChangeText={(text) => setNewComment(text.slice(0, 100))}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  autoFocus
                />
                <Text style={styles.charCount}>{newComment.length}/100</Text>

                {commentError && (
                  <Text style={styles.commentErrorText}>{commentError}</Text>
                )}

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={styles.modalCancelButton}
                    onPress={() => {
                      setShowCommentModal(false);
                      setNewComment('');
                      setCommentError(null);
                    }}
                  >
                    <Text style={styles.modalCancelButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalSubmitButton, isSubmittingComment && { opacity: 0.6 }]}
                    onPress={handleSubmitComment}
                    disabled={isSubmittingComment}
                  >
                    {isSubmittingComment ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.modalSubmitButtonText}>Submit</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 25,
    paddingTop: 10,
    paddingBottom: 50,
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
  },
  teamnumber: {
    fontFamily: "Koulen",
    fontSize: 40,
    color: "black",
    textAlign: "left",
    marginRight: 10,
  },
  miniSubtitle: {
    fontFamily: "Inter",
    fontSize: 20,
    color: "#000",
    marginTop: -10,
    justifyContent: "center",
  },
  dropdownButton: {
    height: 45,
    width: "100%",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: "#fff",
  },
  dropdownContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dropdownArrow: {
    fontSize: 18,
    color: "#000",
  },
  dropdownButtonText: {
    fontSize: 14,
    color: "#000",
  },
  dropdownContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 100,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    maxHeight: 200,
    top: "100%",
  },
  option: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  optionText: {
    fontSize: 14,
    color: "#000",
  },
  noResultsText: {
    textAlign: "center",
    padding: 15,
    fontSize: 16,
    color: "#BDBDBD",
  },
  chartContainer: {
    marginVertical: 10,
    borderRadius: 8,
  },
  fuelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 10,
  },
  fuelStats: {
    flex: 1,
    justifyContent: "center",
  },
  fuelTotalText: {
    fontFamily: "InterBold",
    fontSize: 20,
    textAlign: "left",
    color: "#000000",
    marginBottom: 12,
    marginLeft: 20,
  },
  fuelTotalTextEdit: {
    fontFamily: "InterBold",
    fontSize: 20,
    textAlign: "left",
    color: "#000000",
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: '1%',
  },
  fuelStatLine: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10,
    // marginHorizontal: 10,
    marginLeft: 20,
  },
  fuelDot: {
    width: 25,
    height: 25,
    borderRadius: 15,
    marginRight: 10,
  },
  fuelStatText: {
    fontFamily: "Inter",
    fontSize: 15,
    textAlign: "left",
    color: "#000000",
    flexShrink: 1,
  },
  fuelStatTextEdit: {
    fontFamily: "Inter",
    fontSize: 15,
    textAlign: "left",
    color: "#000000",
    flexShrink: 1,
    marginRight: 4,
    flexGrow: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    borderRadius: 10,
    maxWidth: 60,
  },
  climbPanel: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 16,
  },
  ladderImageSmall: {
    width: 80,
    height: 170,
    resizeMode: "contain",
  },
  climbPanelLeft: {
    width: 90,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  climbPanelRight: {
    flex: 1,
    justifyContent: "space-between",
    gap: 14,
    paddingTop: 8,
  },
  climbRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  climbChoiceButton: {
    flex: 1,
    height: '8%',
    minHeight: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  climbSuccessButton: {
    backgroundColor: "#0071BC",
  },
  climbFailButton: {
    backgroundColor: "#0071BC",
  },
  climbChoiceSelected: {
    backgroundColor: "#041347",
  },
  climbNone: {
    backgroundColor: "#BDBDBD",
  },
  climbChoiceText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#FFF",
  },
  l1AutoPanel: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 16,
  },
  l1AutoPanelLeft: {
    width: 90,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  l1AutoPanelRight: {
    flex: 1,
    justifyContent: "center",
  },
  l1IconSuccess: {
    opacity: 1,
    tintColor: "#0071BC",
  },
  l1IconFail: {
    opacity: 0.5,
    tintColor: "#D32F2F",
  },
  l1AutoContainer: {
    width: '100%',
    marginBottom: 16,
  },
  l1AutoButtonRow: {
    flexDirection: "row",
    gap: 10,
  },
  l1AutoButton: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  driverRatingButtonInactive: {
  backgroundColor: "#0071BC",
},
  positionButton: {
    flex: 1,
    backgroundColor: "#0071BC",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    marginHorizontal: 5,
  },
  selectedPositionButton: {
    backgroundColor: "#041347",
  },
  disabledPositionButton: {
    opacity: 0.9,
  },
  positionButtonText: {
    fontFamily: "InterBold",
    color: "#FFF",
    fontSize: 14,
  },
  driverRatingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 10,
  },
  driverRatingButton: {
    flex: 1,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  driverRatingButtonActive: {
    backgroundColor: "#041347",
  },
  driverRatingButtonText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#FFF",
  },
  ratingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 10,
  },
  ratingButton: {
    flex: 1,
    backgroundColor: "#0071BC",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    marginHorizontal: 5,
  },
  ratingButtonActive: {
    backgroundColor: "#041347",
  },
  ratingButtonText: {
    fontFamily: "InterBold",
    color: "#FFF",
    fontSize: 16,
  },
  ratingButtonTextActive: {
    color: "#FFF",
  },
  disabledRatingButton: {
    opacity: 0.9,
  },
  subtitle: {
    fontFamily: "InterBold",
    color: "#0071BC",
    fontSize: 30,
    marginTop: 10,
  },
  line: {
    width: '100%',
    height: 2,
    backgroundColor: '#000',
    marginTop: 1,
    marginBottom: 15,
    borderRadius: 5,
  },
    commentBox: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
  },
  commentText: {
    fontFamily: "Inter",
    fontSize: 18,
    color: "#000",
  },
  column: {
    width: "49%",
    marginBottom: 5,
    alignItems: "center",
  },
  quickTagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  quickTagBox: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#4FB2F4",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxDarkBlue: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0071BC",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#F5FAFA",
  },
    quickTagBoxNavyBlue: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#041347",
    borderRadius: 10,
    marginBottom: 5,
  },
  quickTagBoxGray: {
    width: '100%',
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#BDBDBD",
    borderRadius: 10,
    marginBottom: 5,
  },
    commentCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
  },
  commentHeader: {
    fontFamily: 'InterBold',
    fontSize: 16,
    color: '#0071BC',
    marginBottom: 5,
  },
  commentSubmitter: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'transparent',
    marginLeft: 10,
    marginRight: 10,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonImage: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },
  editButtonsContainer: {
    flexDirection: 'row',
    gap: '4%',
    marginVertical: '6%',
  },
  saveEditButton: {
    flex: 1,
    height: 35,
    backgroundColor: '#00BCF0',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveEditButtonText: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#fff',
  },
  cancelEditButton: {
    flex: 1,
    height: 35,
    backgroundColor: '#BDBDBD',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelEditButtonText: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#fff',
  },
  commentsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addCommentButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0071BC',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    marginRight: 10,
    marginTop: 5
  },
  addCommentButtonText: {
    color: '#fff',
    fontSize: 20,
    lineHeight: 22,
    fontFamily: 'InterBold',
  },
modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  modalContainer: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: '40%',
  },
  modalTitle: {
    fontFamily: 'InterBold',
    fontSize: 22,
    color: '#0071BC',
    marginBottom: 2,
  },
  modalSubtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  commentErrorText: {
    fontFamily: 'Inter',
    fontSize: 13,
    color: 'red',
    marginBottom: 8,
  },
  charCount: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#999',
    textAlign: 'right',
    marginTop: 4,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalCancelButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    backgroundColor: "#BDBDBD",
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelButtonText: {
    fontFamily: 'InterBold',
    fontSize: 15,
    color: '#fff',
  },
  modalSubmitButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#0071BC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitButtonText: {
    fontFamily: 'InterBold',
    fontSize: 15,
    color: '#fff',
  },
  commentInput: {
    borderWidth: 2,
    borderColor: '#BDBDBD',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    fontFamily: 'Inter',
    color: '#000',
    minHeight: 50,
    backgroundColor: '#fafafa',
  },
  textComment: {
    fontFamily: 'Inter',
    fontSize: 18,
    color: '#000',
    lineHeight: 20,
  },
});

export default MatchData;
