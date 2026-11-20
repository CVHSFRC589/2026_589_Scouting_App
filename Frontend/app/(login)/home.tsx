import React, { useEffect, useCallback, useRef, useState } from "react";
import {
  View,
  ScrollView,
  Image,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AppCache from "@/data/cache";
import { supabase } from "@/lib/supabase";
import { tbaService } from "@/data/tbaService";
import { SEASON_YEAR as season } from "@/data/season"; // <-- add this import
import WagerPanel from "@/components/WagerPanel";
import MatchReportsModal from "@/components/MatchReportsModal";
import ProfileModal from "@/components/ProfileModal";
import UserAvatar from "@/components/UserAvatar";
import ScheduleModal from "@/components/ScheduleModal";
import { getDemoMatches } from "@/data/demoMatches";
import SettingsModal from "@/components/SettingsModal";

import { useCompetition } from '@/contexts/CompetitionContext';

interface Team {
  team_number: number;
  nickname: string;
  regional_code: string;
  has_pit_data: boolean;
  robot_photo_url: string | null;
  matches_scouted: number;
  avg_auto_fuel: number;
  avg_tele_fuel: number;
  avg_driver_rating: number;
  climb_success_rate: number;
}

interface ScoutUser {
  user_id: string;
  username: string;
  team_number?: number;
  token: string | null;
  roles: string[];
}

interface ScouterPointsLeaderboard {
  username: string;
  points: number;
  matchesScouted: number;
  pitReportsScouted: number;
}

const TeamImage = ({ team, regionalCode }: { team: Team | null; regionalCode: string }) => {
  const photoUrls = team?.robot_photo_url
    ?.split(',')
    .map((url) => url.trim())
    .filter(Boolean);
  const sourceUri = team?.team_number
    ? photoUrls?.[0] && regionalCode !== "Demo"
      ? photoUrls[0]
      : `https://www.thebluealliance.com/avatar/2026/frc${team.team_number}.png`
    : null;
  const [failedUri, setFailedUri] = useState<string | null>(null);

  if (!sourceUri || failedUri === sourceUri) {
    return (
      <View style={styles.fallbackCircle}>
        <Image
          accessibilityLabel={team?.team_number ? `Team ${team.team_number} placeholder` : "Team placeholder"}
          source={require("../../assets/images/FIRST-Icon1.png")}
          style={styles.fallbackBadgeImage}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <Image
      accessibilityLabel={`Team ${team?.team_number} robot`}
      source={{ uri: sourceUri }}
      style={styles.teamPhoto}
      resizeMode={photoUrls?.[0] && regionalCode !== "Demo" ? "cover" : "contain"}
      onError={() => setFailedUri(sourceUri)}
    />
  );
};

const Home = () => {
  const router = useRouter();
  const { signOut, user, session, loading: authLoading } = useAuth();

  const rawRoles = user?.app_metadata?.roles ?? user?.app_metadata?.role;
  const roles: string[] = Array.isArray(rawRoles)
    ? rawRoles
    : typeof rawRoles === "string"
      ? [rawRoles]
      : [];
  const isMentor = roles.includes("mentor");
  const isViewer = roles.includes("viewer");
  const isScout = roles.includes("scout");

  const [isNavigating, setIsNavigating] = useState(false);
  const [viewerWarningVisible, setViewerWarningVisible] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  const [firstPlaceTeam, setFirstPlaceTeam] = useState<Team | null>(null);
  const [secondPlaceTeam, setSecondPlaceTeam] = useState<Team | null>(null);
  const [thirdPlaceTeam, setThirdPlaceTeam] = useState<Team | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { regionalCode } = useCompetition();

  const [notifyModalVisible, setNotifyModalVisible] = useState(false);
  const [scoutUsers, setScoutUsers] = useState<ScoutUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());

  const [relScoreModalVisible, setRelScoreModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pointsLeaderboard, setPointsLeaderboard] = useState<ScouterPointsLeaderboard[]>([]);
  const [loadingPoints, setLoadingPoints] = useState(false);


  const [upcomingMatches, setUpcomingMatches] = useState<any[]>([]);
  const [allUpcomingMatches, setAllUpcomingMatches] = useState<any[]>([]);
  const [selectedUpcomingMatch, setSelectedUpcomingMatch] = useState<any | null>(null);
  const [upcomingDropdownVisible, setUpcomingDropdownVisible] = useState(false);
  const [upcomingSearchQuery, setUpcomingSearchQuery] = useState("");
  const [upcomingMatchTeamStats, setUpcomingMatchTeamStats] = useState<Record<string, any>>({});
  const [loadingUpcoming, setLoadingUpcoming] = useState(false);
  const [upcomingError, setUpcomingError] = useState<string | null>(null);
  const [rankingsNotice, setRankingsNotice] = useState<string | null>(null);
  const [rankingsRevision, setRankingsRevision] = useState(0);
  const [loadingUpcomingStats, setLoadingUpcomingStats] = useState(false);
  const [predictedNotAuto, setPredictedNotAuto] = useState<string>("");
  const [eventTeamMap, setEventTeamMap] = useState<Record<string, { nickname: string }>>({});
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({});

  const [notifySearchQuery, setNotifySearchQuery] = useState("");
  const [redAllianceAutoAverage, setRedAllianceAutoAverage] = useState<number>(0);
  const [blueAllianceAutoAverage, setBlueAllianceAutoAverage] = useState<number>(0);
  const [redAllianceTeleAverage, setRedAllianceTeleAverage] = useState<number>(0);
  const [blueAllianceTeleAverage, setBlueAllianceTeleAverage] = useState<number>(0);
  const [allianceTeamTotalAvg, setAllianceTeamTotalAvg] = useState<Map<string, number>>();
  const [allianceNumDefense, setAllianceNumDefense] = useState<Map<string, boolean>>();
  const [allianceNumDisabled, setAllianceNumDisabled] = useState<Map<string, boolean>>();
  const [changingRoleFor, setChangingRoleFor] = useState<string | null>(null);
  const [allianceHasMissingData, setAllianceHasMissingData] = useState(false);
  const [reportsModalVisible, setReportsModalVisible] = useState(false);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [scheduleVisible, setScheduleVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<typeof scoutUsers[0] | null>(null);
  const [editUsernameInput, setEditUsernameInput] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);
  const [editTeamNumberInput, setEditTeamNumberInput] = useState("");
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notificationTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const statsRequestId = useRef(0);

  useEffect(() => {
    const timers = notificationTimers.current;
    return () => {
      if (navigationTimer.current) clearTimeout(navigationTimer.current);
      timers.forEach(clearTimeout);
      timers.clear();
      statsRequestId.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/");
    }
  }, [authLoading, router, user]);

  const navigate = (path: string) => {
    if (isNavigating) return;
    setIsNavigating(true);
    router.push(path as any);
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
    navigationTimer.current = setTimeout(() => {
      navigationTimer.current = null;
      setIsNavigating(false);
    }, 1000);
  };

  const navigateWithViewerCheck = (path: string | null) => {
    if (!path) return;

    if (isViewer) {
      setPendingPath(path);
      setViewerWarningVisible(true);
    } else {
      navigate(path);
    }
  };

  const loadManageableUsers = useCallback(async () => {
  // Refresh is available to everyone; this RPC and push-token list are mentor-only.
  if (!isMentor) {
    setScoutUsers([]);
    setLoadingUsers(false);
    return;
  }
  setLoadingUsers(true);
  setUsersError(null);
  try {
  const { data, error: rpcError } = await supabase.rpc("get_manageable_profiles_users");

  if (!rpcError && data) {
    const userIds = data.map((u: any) => u.user_id);

    const { data: tokens, error: tokenError } = await supabase
      .from("push_tokens")
      .select("user_id, token")
      .in("user_id", userIds);

    if (!tokenError) {
     const merged: ScoutUser[] = data
  .filter((u: any) => u.user_id !== user?.id)
  .map((u: any) => ({
    user_id: u.user_id,
    username: u.username ?? "Unknown",
    team_number: u.team_number ?? null,
    roles: Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : ["viewer"],
    token: tokens?.find((t: any) => t.user_id === u.user_id)?.token ?? null,
  }))
  .sort((a: ScoutUser, b: ScoutUser) => {
    const aIsScout = a.roles.includes("scout");
    const bIsScout = b.roles.includes("scout");

    // Primary: scouts first
    if (aIsScout !== bIsScout) {
      return aIsScout ? -1 : 1;
    }

    // Secondary: alphabetical
    return a.username.localeCompare(b.username);
  });

setScoutUsers(merged);
    } else {
      setScoutUsers([]);
      setUsersError("Could not load notification settings. Close this window and try again.");
      console.warn("Error loading push tokens:", tokenError);
    }
  } else {
    setScoutUsers([]);
    setUsersError(rpcError?.code === 'P0001'
      ? 'Your account does not have permission to manage users.'
      : 'Could not load users. Check your connection and try again.');
    console.warn("Error loading manageable users:", rpcError);
  }

  } catch (err) {
    setScoutUsers([]);
    setUsersError('Could not load users. Check your connection and try again.');
    console.warn('Could not load manageable users:', err);
  } finally {
    setLoadingUsers(false);
  }
}, [isMentor, user?.id]);

const toggleScoutRole = async (scout: ScoutUser, role: "viewer" | "scout" | "driver") => {
  setChangingRoleFor(scout.user_id);

  const currentRoles = scout.roles;
  let newRoles: string[];

  if (role === "viewer") {
    // viewer is exclusive — selecting it clears everything else
    newRoles = currentRoles.includes("viewer") ? ["viewer"] : ["viewer"];
  } else {
    // toggle the role on/off, always remove viewer when adding scout/driver
    const hasRole = currentRoles.includes(role);
    const withoutViewer = currentRoles.filter((r) => r !== "viewer");
    newRoles = hasRole
      ? withoutViewer.filter((r) => r !== role)
      : [...withoutViewer, role];
    // fallback to viewer if no roles remain
    if (newRoles.length === 0) newRoles = ["viewer"];
  }

  const { error } = await supabase.rpc("set_user_role_by_id", {
    target_user_id: scout.user_id,
    new_roles: newRoles,
  });

  if (error) {
    console.error("Failed to change role:", error);
  } else {
    setScoutUsers((prev) =>
      prev.map((u) =>
        u.user_id === scout.user_id ? { ...u, roles: newRoles } : u
      )
    );
  }

  setChangingRoleFor(null);
};


  const sendNotification = async (scout: ScoutUser) => {
  if (!scout.token) return;
  setSendingTo(scout.user_id);

  const sendPush = async (title: string, body: string) => {
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const apiKey =
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !apiKey || !session?.access_token) {
      throw new Error("Push notification service is not configured.");
    }

    const response = await fetch(`${supabaseUrl}/functions/v1/smart-task`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: apiKey,
      },
      body: JSON.stringify({ token: scout.token, username: scout.username, title, body }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Push service returned ${response.status}${detail ? `: ${detail}` : ""}`);
    }
  };

  const schedulePush = (delay: number, title: string, body: string) => {
    const timer = setTimeout(() => {
      notificationTimers.current.delete(timer);
      void sendPush(title, body).catch((error) => {
        console.error('Failed to send scheduled notification:', error);
      });
    }, delay);
    notificationTimers.current.add(timer);
  };

  try {
    await sendPush(
      '⏰ 5 minutes until Scouting Shift',
      `${scout.username}, start heading to the stands! Let a Scouting Lead know if you can't make it!`
    );

    setSentTo((prev) => new Set(prev).add(scout.user_id));

    schedulePush(
      4 * 60 * 1000,
      '⚠️ 1 minute until Scouting Shift!',
      `${scout.username}, head to the stands ASAP!`,
    );
    schedulePush(
      5 * 60 * 1000,
      '🚨 Time is Up!',
      `${scout.username}, you should be scouting!`,
    );

  } catch (err) {
    console.error('Failed to send notification:', err);
  } finally {
    setSendingTo(null);
  }
};

  const loadPointsLeaderboard = useCallback(async () => {
  setLoadingPoints(true);

  try {
    const currentRegional = regionalCode || (await AppCache.getData())?.regional;
    if (!currentRegional) {
      console.error("No regional code available");
      setPointsLeaderboard([]);
      return;
    }

    const [
      { data: profilesData, error: profilesError },
      { data: matchReportsData, error: matchReportsError },
      { data: pitReportsData, error: pitReportsError },
    ] = await Promise.all([
      supabase.from("profiles").select("username, points"),
      supabase
        .from("match_reports")
        .select("submitter_username")
        .eq("regional_code", currentRegional),
      supabase
        .from("pit_reports")
        .select("submitter_username")
        .eq("regional_code", currentRegional),
    ]);

    if (profilesError) {
      console.error("Error loading profiles:", profilesError);
      setPointsLeaderboard([]);
      return;
    }

    if (matchReportsError) {
      console.error("Error loading match reports:", matchReportsError);
      setPointsLeaderboard([]);
      return;
    }

    if (pitReportsError) {
      console.error("Error loading pit reports:", pitReportsError);
      setPointsLeaderboard([]);
      return;
    }

    const matchCountMap: Record<string, number> = {};
    const pitCountMap: Record<string, number> = {};

    for (const report of matchReportsData ?? []) {
      const username = report.submitter_username;
      if (!username) continue;
      matchCountMap[username] = (matchCountMap[username] ?? 0) + 1;
    }

    for (const report of pitReportsData ?? []) {
      const username = report.submitter_username;
      if (!username) continue;
      pitCountMap[username] = (pitCountMap[username] ?? 0) + 1;
    }

    const aggregated: ScouterPointsLeaderboard[] = (profilesData ?? [])
      .map((profile: any) => ({
        username: profile.username,
        points: profile.points ?? 0,
        matchesScouted: matchCountMap[profile.username] ?? 0,
        pitReportsScouted: pitCountMap[profile.username] ?? 0,
      }))
      .filter(
        (entry) =>
          entry.matchesScouted > 0 ||
          entry.pitReportsScouted > 0 ||
          entry.points > 0
      )
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return (
          b.matchesScouted +
          b.pitReportsScouted -
          (a.matchesScouted + a.pitReportsScouted)
        );
      });

    setPointsLeaderboard(aggregated);
  } catch (err) {
    console.error("Error loading points leaderboard:", err);
    setPointsLeaderboard([]);
  } finally {
    setLoadingPoints(false);
  }
}, [regionalCode]);

const handleEditUsername = (item: typeof scoutUsers[0]) => {
  setEditingUser(item);
  setEditUsernameInput(item.username);
  setEditTeamNumberInput(item.team_number ? String(item.team_number) : "");
  setEditModalVisible(true);
};

const saveUsername = async () => {
  if (!editingUser) {
    setEditModalVisible(false);
    return;
  }

  const trimmedUsername = editUsernameInput.trim();
  const trimmedTeamNumber = editTeamNumberInput.trim();

  if (trimmedUsername === "") {
    Alert.alert("Invalid", "Username cannot be blank.");
    return;
  }

  const newTeamNumber = trimmedTeamNumber === "" ? null : Number(trimmedTeamNumber);
  if (trimmedTeamNumber !== "" && isNaN(newTeamNumber!)) {
    Alert.alert("Invalid", "Team number must be a number.");
    return;
  }

  const usernameUnchanged = trimmedUsername === editingUser.username;
  const teamNumberUnchanged = newTeamNumber === (editingUser.team_number ?? null);

  if (usernameUnchanged && teamNumberUnchanged) {
    setEditModalVisible(false);
    return;
  }

  setSavingUsername(true);
  try {
    const { error } = await supabase
      .from("profiles")
      .update({
        username: trimmedUsername,
        team_number: newTeamNumber,
      })
      .eq("id", editingUser.user_id);

    if (error) throw error;

    setScoutUsers((prev) =>
      prev.map((u) =>
        u.user_id === editingUser.user_id
          ? { ...u, username: trimmedUsername, team_number: newTeamNumber ?? undefined }
          : u
      )
    );
    setEditModalVisible(false);
  } catch {
    Alert.alert("Error", "Failed to update profile. Please try again.");
  } finally {
    setSavingUsername(false);
  }
};




  const loadUpcomingMatches = useCallback(async (regionalOverride?: string) => {
   const regionalToUse = regionalOverride ?? regionalCode;
if (!regionalToUse) {
  setAllUpcomingMatches([]);
  setUpcomingMatches([]);
  setSelectedUpcomingMatch(null);
  setEventTeamMap({});
  return;
}

if (regionalToUse === "Demo") {
  const demoMatches = getDemoMatches();
  const teamMap: Record<string, { nickname: string }> = {};
  for (const m of demoMatches) {
    for (const key of [...m.alliances.red.team_keys, ...m.alliances.blue.team_keys]) {
      teamMap[key] = { nickname: `Team ${key.replace("frc", "")}` };
    }
  }
  setEventTeamMap(teamMap);
  setAllUpcomingMatches(demoMatches);
  setUpcomingMatches(demoMatches);
  return;
}

    setLoadingUpcoming(true);
    setUpcomingError(null);
    try {
      const [matches, teams] = await Promise.all([
        tbaService.getEventMatches(regionalToUse),
        tbaService.getEventTeams(regionalToUse),
      ]);

      const teamMap: Record<string, { nickname: string }> = {};
      for (const team of teams) {
        teamMap[`frc${team.team_number}`] = {
          nickname: team.nickname || `Team ${team.team_number}`,
        };
      }
      setEventTeamMap(teamMap);

      const levelOrder: Record<string, number> = { qm: 0, sf: 1, f: 2 };
      matches.sort((a, b) => {
        const levelDiff =
          (levelOrder[a.comp_level] ?? 1) - (levelOrder[b.comp_level] ?? 1);
        if (levelDiff !== 0) return levelDiff;
        if (a.set_number !== b.set_number) return a.set_number - b.set_number;
        return a.match_number - b.match_number;
      });

      setAllUpcomingMatches(matches);
      setUpcomingMatches(matches);
    } catch (err) {
      setUpcomingError('Could not load upcoming matches. Check your connection and pull down to retry.');
      console.warn("Failed to load upcoming matches:", err);
    } finally {
      setLoadingUpcoming(false);
    }
  }, [regionalCode]);

  const getMatchLabel = (match: any) => {
    if (match.comp_level === "qm") return `Qualification ${match.match_number}`;
    if (match.comp_level === "f") return `Final ${match.match_number}`;
    return `Playoff ${match.set_number}`;
  };

  const handleUpcomingSearch = (query: string) => {
    setUpcomingSearchQuery(query);

    if (query.trim() === "") {
      statsRequestId.current += 1;
      setUpcomingMatches(allUpcomingMatches);
      setSelectedUpcomingMatch(null);
      setUpcomingMatchTeamStats({});
      setPredictedNotAuto("");
      setLoadingUpcomingStats(false);
      return;
    }

    setUpcomingDropdownVisible(true);

    const filtered = allUpcomingMatches.filter((match) => {
      const label = getMatchLabel(match).toLowerCase();
      if (label.includes(query.toLowerCase())) return true;
      if (String(match.match_number).includes(query)) return true;

      const allTeamKeys: string[] = [
        ...match.alliances.red.team_keys,
        ...match.alliances.blue.team_keys,
      ];

      return allTeamKeys.some((key) => key.replace("frc", "").includes(query));
    });
    setUpcomingMatches(filtered);
  };

  const loadTeamStatsForMatch = async (match: any) => {
    const requestId = ++statsRequestId.current;
    setLoadingUpcomingStats(true);
    setUpcomingMatchTeamStats({});
    setPredictedNotAuto("");

    try {
      const allTeamKeys = [
        ...match.alliances.red.team_keys,
        ...match.alliances.blue.team_keys,
      ];

      const teamNumbers = allTeamKeys.map((k: string) => Number(k.replace("frc", "")));

      const [{ data, error: supabaseError }, { data: scoutingData }] = await Promise.all([
  supabase
    .from("teams")
    .select("team_number, matches_scouted, avg_total_fuel_scored, avg_total_fuel_passed, climb_success_rate, amtdisabled, amtdefense")
    .eq("regional_code", regionalCode)
    .in("team_number", teamNumbers),
  supabase
    .from("scouting_reports")
    .select("team_number, auto_fuel_scored, tele_fuel_scored")
    .eq("regional_code", regionalCode)
    .eq("report_type", "match")
    .in("team_number", teamNumbers),
]);

if (supabaseError) throw supabaseError;

const reportsByTeam: Record<number, any[]> = {};
for (const row of scoutingData ?? []) {
  if (!reportsByTeam[row.team_number]) reportsByTeam[row.team_number] = [];
  reportsByTeam[row.team_number].push(row);
}

const statsMap: Record<string, any> = {};
for (const t of teamNumbers) {
  const found = data?.find((d: any) => d.team_number === t);
  const reports = reportsByTeam[t] ?? [];
  const numMatch = found?.matches_scouted ?? 0;

  const avgAutoScored = reports.length > 0
    ? reports.reduce((sum, r) => sum + (r.auto_fuel_scored ?? 0), 0) / reports.length
    : 0;
  const avgTeleScored = reports.length > 0
    ? reports.reduce((sum, r) => sum + (r.tele_fuel_scored ?? 0), 0) / reports.length
    : 0;

  statsMap[`frc${t}`] = {
    scored: found?.avg_total_fuel_scored ?? null,
    numMatch,
    passed: found?.avg_total_fuel_passed ?? null,
    climb: found?.climb_success_rate ?? null,
    autoScored: avgAutoScored,
    teleScored: avgTeleScored,
    numDisabled: found?.amtdisabled ?? 0,
    numDefense: found?.amtdefense ?? 0,
  };
}
  const computeAllianceAvg = (teamKeys: string[]) => {
  const values = teamKeys
    .filter((k) => statsMap[k] && statsMap[k].numMatch > 0)
    .map((k) => statsMap[k].autoScored ?? 0);
  if (values.length === 0) return 0;
  return parseFloat((values.reduce((a, b) => a + b, 0)).toFixed(2));
};

const computeAllianceTotalAvg = (teamKeys: string[]) => {
  const values = teamKeys
    .filter((k) => statsMap[k] && statsMap[k].numMatch > 0)
    .map((k) => statsMap[k].teleScored ?? 0);
  if (values.length === 0) return 0;
  return parseFloat((values.reduce((a, b) => a + b, 0)).toFixed(2));
};

const allianceHasMissingData = (teamKeys: string[]) =>
  teamKeys.some((k) => !statsMap[k] || statsMap[k].numMatch === 0);
      const computeAllianceDefense = (allTeamKeys: string[]) => {
        let def = new Map<string, boolean>();
        for(const team of allTeamKeys) {
          const stats = statsMap[team];
          def.set(team, !!stats && stats.numMatch > 0 && stats.numDefense / stats.numMatch >= 0.5);
        }
        return def;
      }
      const computeAllianceDisabled = (allTeamKeys: string[]) => {
        let dis = new Map<string, boolean>();
        for(const team of allTeamKeys) {
          const stats = statsMap[team];
          dis.set(team, !!stats && stats.numMatch > 0 && stats.numDisabled / stats.numMatch >= 0.5);
        }
        return dis;
      }
      const computeTeamTotalAvg = (teamKeys: string[]) => {
        let team = new Map<string, number>();
        for (const t of teamKeys) {
          if (!statsMap[t] || statsMap[t].numMatch === 0) continue;
          team.set(t, parseFloat(((statsMap[t].autoScored ?? 0) + (statsMap[t].teleScored ?? 0)).toFixed(2)));
        }
        return team;
      };
    const redAvg = computeAllianceAvg(match.alliances.red.team_keys);
    const blueAvg = computeAllianceAvg(match.alliances.blue.team_keys);
    const redTeleAvg = computeAllianceTotalAvg(match.alliances.red.team_keys);
    const blueTeleAvg = computeAllianceTotalAvg(match.alliances.blue.team_keys);
    const allianceHasMissing =
      allianceHasMissingData(match.alliances.red.team_keys) ||
      allianceHasMissingData(match.alliances.blue.team_keys);
    const redDef = computeAllianceDefense(match.alliances.red.team_keys);
    const blueDef = computeAllianceDefense(match.alliances.blue.team_keys);
    const mergedDef = new Map([...redDef, ...blueDef]);
    const redDis = computeAllianceDisabled(match.alliances.red.team_keys);
    const blueDis = computeAllianceDisabled(match.alliances.blue.team_keys);
    const mergedDis = new Map([...redDis, ...blueDis]);
    const blueTeamAvg = computeTeamTotalAvg(match.alliances.blue.team_keys);
    const redTeamAvg = computeTeamTotalAvg(match.alliances.red.team_keys);
    const mergedTeamAvg = new Map([...blueTeamAvg, ...redTeamAvg]);
    if (requestId !== statsRequestId.current) return;

    setRedAllianceAutoAverage(redAvg);
    setBlueAllianceAutoAverage(blueAvg);
    setRedAllianceTeleAverage(redTeleAvg);
    setBlueAllianceTeleAverage(blueTeleAvg);
    setAllianceNumDefense(mergedDef);
    setAllianceNumDisabled(mergedDis);
    setAllianceHasMissingData(allianceHasMissing);

    setAllianceTeamTotalAvg(mergedTeamAvg);
    const THRESHOLD = 3; 
    if (Math.abs(blueAvg - redAvg) < THRESHOLD) {
      setPredictedNotAuto("tie");
    } else {
      setPredictedNotAuto(blueAvg > redAvg ? "blue" : "red");
    }

    setUpcomingMatchTeamStats(statsMap);
    } catch (err) {
      console.error("Failed to load team stats:", err);
      if (requestId === statsRequestId.current) {
        setUpcomingMatchTeamStats({});
        setPredictedNotAuto("");
      }
    } finally {
      if (requestId === statsRequestId.current) setLoadingUpcomingStats(false);
    }
  };
    const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setRankingsRevision(value => value + 1);
    try {
      await Promise.all([
        loadManageableUsers(),
        loadPointsLeaderboard(),
        loadUpcomingMatches(regionalCode),
      ])
    } finally {
      setRefreshing(false);
    }
  }, [regionalCode, loadUpcomingMatches, loadPointsLeaderboard, loadManageableUsers]);
  
 useEffect(() => {
  if (regionalCode) {
    loadUpcomingMatches();
  }
}, [regionalCode, loadUpcomingMatches]);

  useEffect(() => {
    setRankingsNotice(null);
    setFirstPlaceTeam(null);
    setSecondPlaceTeam(null);
    setThirdPlaceTeam(null);
    if (!regionalCode) return;

    let isCurrent = true;
    const applyTopTeams = (teams: Team[]) => {
      if (!isCurrent) return;
      setFirstPlaceTeam(teams[0] ?? null);
      setSecondPlaceTeam(teams[1] ?? null);
      setThirdPlaceTeam(teams[2] ?? null);
    };

    const getTopThreeTeams = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (regionalCode === "Demo") {
          const { data: demoTeams, error: demoError } = await supabase
            .from("teams")
            .select("*")
            .eq("regional_code", "Demo")
            .order("team_number", { ascending: true });

          if (demoError) {
            throw new Error(`Failed to fetch Demo teams: ${demoError.message}`);
          }
          if (!demoTeams || demoTeams.length === 0) {
            throw new Error("No Demo teams found in Supabase");
          }

          const tbaTeamData = await Promise.all(
            demoTeams.map((team: any) =>
              tbaService.getTeam(team.team_number).catch(() => null)
            )
          );

          const teams: Team[] = demoTeams.map((team: any, i: number) => {
            const tbaTeam = tbaTeamData[i];
            const nickname =
              tbaTeam?.nickname ||
              team.nickname ||
              team.team_name ||
              team.name ||
              `Team ${team.team_number}`;

            return {
              team_number: team.team_number,
              nickname,
              regional_code: team.regional_code,
              has_pit_data: team.has_pit_data || false,
              robot_photo_url: team.robot_photo_url || null,
              matches_scouted: team.matches_scouted || 0,
              avg_auto_fuel: team.avg_auto_fuel || 0,
              avg_tele_fuel: team.avg_tele_fuel || 0,
              avg_driver_rating: team.avg_driver_rating || 0,
              climb_success_rate: team.climb_success_rate || 0,
            };
          });

          const sortedTeams = teams.sort((a, b) => a.team_number - b.team_number);
          applyTopTeams(sortedTeams);
          return;
        }

        const tbaTeams = await tbaService.getEventTeams(regionalCode);
        if (!tbaTeams || tbaTeams.length === 0) {
          throw new Error("No teams found for this regional in TBA");
        }

        const teamNumbers = tbaTeams.map((t: any) => t.team_number);

        const { data: scoutingData, error: scoutError } = await supabase
          .from("teams")
          .select("*")
          .eq("regional_code", regionalCode)
          .in("team_number", teamNumbers);

        if (scoutError) {
          if (!isCurrent) return;
          setRankingsNotice('Scouting stats are unavailable. Showing team information from The Blue Alliance. Pull down to retry.');
          console.warn("Home - Supabase error:", scoutError.message || scoutError);
        }

        const teams: Team[] = tbaTeams.map((tbaTeam: any) => {
          const scoutData = scoutingData?.find(
            (s: any) => s.team_number === tbaTeam.team_number
          );

          return {
            team_number: tbaTeam.team_number,
            nickname: tbaTeam.nickname || "Unknown Team",
            regional_code: regionalCode,
            has_pit_data: scoutData?.has_pit_data || false,
            robot_photo_url: scoutData?.robot_photo_url || null,
            matches_scouted: scoutData?.matches_scouted || 0,
            avg_auto_fuel: scoutData?.avg_auto_fuel || 0,
            avg_tele_fuel: scoutData?.avg_tele_fuel || 0,
            avg_driver_rating: scoutData?.avg_driver_rating || 0,
            climb_success_rate: scoutData?.climb_success_rate || 0,
          };
        });

        let sortedTeams = teams;

        try {
          const tbaRankings = await tbaService.getEventRankings(regionalCode);
          if (tbaRankings && tbaRankings.rankings) {
            sortedTeams = [...teams].sort((a, b) => {
              const aRanking = tbaRankings.rankings.find(
                (r: any) => r.team_key === `frc${a.team_number}`
              );
              const bRanking = tbaRankings.rankings.find(
                (r: any) => r.team_key === `frc${b.team_number}`
              );

              if (aRanking && bRanking) return aRanking.rank - bRanking.rank;
              if (aRanking) return -1;
              if (bRanking) return 1;
              return a.team_number - b.team_number;
            });
          } else {
            sortedTeams = [...teams].sort((a, b) => a.team_number - b.team_number);
          }
        } catch {
          sortedTeams = [...teams].sort((a, b) => a.team_number - b.team_number);
        }

        applyTopTeams(sortedTeams);
      } catch (err) {
        if (!isCurrent) return;
        if (regionalCode !== "Demo") {
          console.warn("Home - Error fetching top teams:", err);
        }
        setError("Could not load rankings. Check your connection and pull down to retry.");
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    void getTopThreeTeams();
    return () => {
      isCurrent = false;
    };
  }, [regionalCode, rankingsRevision]);

  const filteredScoutUsers = scoutUsers.filter((u) => {
  const query = notifySearchQuery.toLowerCase();
  const matchesUsername = u.username.toLowerCase().includes(query);
  const matchesTeam = u.team_number != null && String(u.team_number).includes(query);
  return matchesUsername || matchesTeam;
});

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl refreshing={refreshing}
          onRefresh={() => {
            onRefresh()
          }}
        />
        }
      >
        <View style={styles.container}>
        <View style={styles.titleContainer}>
        <Text style={styles.title}>HOME</Text>
        <Image
          source={require("../../assets/images/Home Button 4x.png")}
          style={styles.buttonImage2}
        />

        <TouchableOpacity
            onPress={() => setScheduleVisible(true)}
            style={{
              position: "absolute",
              right: '36%',
              width: 34,
              height: 34,
              borderRadius: 8,
              backgroundColor: "#0071BC",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Image
              source={require("../../assets/images/schedule.png")}
              style={{ width: 18, height: 18 }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        
        <ScheduleModal
          visible={scheduleVisible}
          onClose={() => setScheduleVisible(false)}
          isMentor={isMentor}
          canView={isMentor || isScout}
          regionalCode={regionalCode}
        />

        {isMentor && (
          <TouchableOpacity
            onPress={() => setSettingsVisible(true)}
            style={{
              position: "absolute",
              right: '24%',
              width: 34,
              height: 34,
              borderRadius: 8,
              backgroundColor: "#0071BC",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Image
              source={require("../../assets/images/settings.png")}
              style={{ width: 18, height: 18 }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )}

        {isMentor && (
          <TouchableOpacity
            onPress={() => setReportsModalVisible(true)}
            style={{
              position: "absolute",
              right: '12%',
              width: 34,
              height: 34,
              borderRadius: 8,
              backgroundColor: "#0071BC",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Image
              source={require("../../assets/images/edit_reports.png")}
              style={{ width: 18, height: 18 }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          onPress={() => setProfileModalVisible(true)}
          style={{
            position: "absolute",
            right: 0,
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: "#0071BC",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <UserAvatar
            userId={user?.id}
            fallbackName={user?.user_metadata?.username ?? user?.email ?? ''}
          />
        </TouchableOpacity>
      </View>

      <ProfileModal
        visible={profileModalVisible}
        onClose={() => setProfileModalVisible(false)}
      />
        <View style={styles.line}/>

        <MatchReportsModal
          visible={reportsModalVisible}
          onClose={() => setReportsModalVisible(false)}
          regionalCode={regionalCode}
        />

        <SettingsModal
          visible={settingsVisible}
          onClose={() => setSettingsVisible(false)}
        />

          <Text style={[styles.subtitle, styles.scoutingSubtitle]}>Scouting</Text>
          <View style={styles.group}>
            <Pressable
              style={styles.button}
              onPress={() =>
                navigateWithViewerCheck(
                  "/(login)/(regional)/(Scouting)/PitScouting",
                )
              }
            >
              <Text style={styles.text}>Pit</Text>
              <Image
                source={require("../../assets/images/pit icon 4x.png")}
                style={styles.buttonImage}
              />
            </Pressable>

            <Pressable
              style={styles.button}
              onPress={() => navigateWithViewerCheck(
                  "/(login)/(regional)/(Scouting)/(MatchScouting)/Pregame"
                )
              }
            >
              <Text style={styles.text}>Match</Text>
              <Image
                source={require("../../assets/images/petrol 4x.png")}
                style={styles.buttonImage}
              />
            </Pressable>
          </View>

          <View style={styles.rankingContainer}>
            <Text style={styles.Rankingsubtitle}>Ranking</Text>
            <Pressable
              onPress={() => navigate("/(login)/(regional)/(TeamInfo)/Leaderboard")}
            >
              <Image
                source={require("../../assets/images/back 4x.png")}
                style={styles.rankingImage}
              />
            </Pressable>
          </View>

          {!isLoading && firstPlaceTeam && secondPlaceTeam && thirdPlaceTeam ? (
            <View style={styles.group}>
              <View style={styles.bigButton}>
                <View style={styles.barContainer}>
                  <Pressable
                    style={styles.barWrapper}
                    onPress={() =>
                      navigate(
                        `/(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${secondPlaceTeam.team_number}`
                      )
                    }
                  >
                    <View style={styles.photoContainer}>
                      <TeamImage team={secondPlaceTeam} regionalCode={regionalCode} />
                    </View>
                    <View style={styles.bar2nd}>
                      <View style={styles.badgeOnBar}>
                        <View style={styles.backgroundCircleSilver} />
                        <Image
                          source={require("../../assets/images/2nd.4x.png")}
                          style={styles.rank2BadgeLarge}
                        />
                      </View>
                      <Text style={styles.barText2nd}>{secondPlaceTeam.team_number}</Text>
                      <Text
                        style={styles.teamNames}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                      >
                        {secondPlaceTeam.nickname}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    style={styles.barWrapper}
                    onPress={() =>
                      navigate(
                        `/(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${firstPlaceTeam.team_number}`
                      )
                    }
                  >
                    <View style={styles.photoContainer}>
                      <TeamImage team={firstPlaceTeam} regionalCode={regionalCode} />
                    </View>
                    <View style={styles.bar1st}>
                      <View style={styles.badgeOnBar}>
                        <View style={styles.backgroundCircleGold} />
                        <Image
                          source={require("../../assets/images/1st.4x.png")}
                          style={styles.rank1BadgeLarge}
                        />
                      </View>
                      <Text style={styles.barText1st}>{firstPlaceTeam.team_number}</Text>
                      <Text
                        style={styles.teamNames}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                      >
                        {firstPlaceTeam.nickname}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    style={styles.barWrapper}
                    onPress={() =>
                      navigate(
                        `/(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${thirdPlaceTeam.team_number}`
                      )
                    }
                  >
                    <View style={styles.photoContainer}>
                      <TeamImage team={thirdPlaceTeam} regionalCode={regionalCode} />
                    </View>
                    <View style={styles.bar3rd}>
                      <View style={styles.badgeOnBar}>
                        <View style={styles.backgroundCircleBronze} />
                        <Image
                          source={require("../../assets/images/3rd.4x.png")}
                          style={styles.rank3BadgeLarge}
                        />
                      </View>
                      <Text style={styles.barText3rd}>{thirdPlaceTeam.team_number}</Text>
                      <Text
                        style={styles.teamNames}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                      >
                        {thirdPlaceTeam.nickname}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#0071BC" />
              <Text style={styles.loadingText}>Loading rankings...</Text>
            </View>
          ) : (
            <View style={styles.container2}>
              <Pressable
                onPress={() => navigate("/(login)/(regional)/(TeamInfo)/Leaderboard")}
              >
                <Image
                  source={require("../../assets/images/ranking image.png")}
                  style={styles.rankingImageSize}
                />
              </Pressable>
              {error && <Text style={styles.errorText}>{error}</Text>}
            </View>
          )}

          {rankingsNotice && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{rankingsNotice}</Text>}
          <Text style={styles.subtitle}>Upcoming</Text>
          {upcomingError && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{upcomingError}</Text>}

          {!regionalCode ? (
            <Text style={styles.demoText}>Not available in Demo mode.</Text>
          ) : (
            <View style={styles.upcomingContainer}>
              <View style={styles.upcomingDropdownButton}>
                <TextInput
                  style={styles.upcomingDropdownText}
                  placeholder={
                    selectedUpcomingMatch
                      ? getMatchLabel(selectedUpcomingMatch)
                      : "Search by match or team"
                  }
                  placeholderTextColor={selectedUpcomingMatch ? "#000" : "#BDBDBD"}
                  value={upcomingSearchQuery}
                  onChangeText={handleUpcomingSearch}
                  onFocus={() => setUpcomingDropdownVisible(true)}
                />
                <TouchableOpacity
                  onPress={() => setUpcomingDropdownVisible(!upcomingDropdownVisible)}
                >
                  <Text style={styles.dropdownArrowSmall}>
                    {upcomingDropdownVisible ? "∧" : "∨"}
                  </Text>
                </TouchableOpacity>
              </View>

              {upcomingDropdownVisible && (
                <View style={styles.upcomingDropdownList}>
                  <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                    {loadingUpcoming ? (
                      <ActivityIndicator color="#0071BC" style={{ margin: 10 }} />
                    ) : upcomingMatches.length === 0 ? (
                      <Text style={styles.loadingText}>No matches found</Text>
                    ) : (
                      upcomingMatches.map((match) => {
                        const redTeams = match.alliances.red.team_keys
                          .map((k: string) => k.replace("frc", ""))
                          .join(", ");
                        const blueTeams = match.alliances.blue.team_keys
                          .map((k: string) => k.replace("frc", ""))
                          .join(", ");

                        return (
                          <TouchableOpacity
                            key={match.key}
                            style={styles.upcomingDropdownOption}
                            onPress={() => {
                              setSelectedUpcomingMatch(match);
                              setUpcomingSearchQuery(getMatchLabel(match));
                              setUpcomingDropdownVisible(false);
                              loadTeamStatsForMatch(match);
                            }}
                          >
                            <Text style={styles.upcomingDropdownOptionText}>
                              {getMatchLabel(match)}
                            </Text>
                            <Text style={styles.optionSubText}>
                              <Text style={styles.blueAllianceText}>{blueTeams}  </Text>
                              <Text style={styles.redAllianceText}>{redTeams}</Text>
                            </Text>
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </ScrollView>
                </View>
              )}

              {selectedUpcomingMatch && (
                <View style={styles.allianceContainer}>
                  <View style={styles.allianceRow}>
                    {(["blue", "red"] as const).map((alliance) => (
                      <View key={alliance} style={styles.allianceColumn}>
                        {loadingUpcomingStats ? (
                          <ActivityIndicator
                            color={alliance === "blue" ? "#1964D3" : "#BF1414"}
                            style={{ marginTop: 10 }}
                          />
                        ) : (
                          selectedUpcomingMatch.alliances[alliance].team_keys.map(
                            (teamKey: string) => {
                              const num = teamKey.replace("frc", "");
                              const stats = upcomingMatchTeamStats[teamKey];

                              return (
                                <View key={teamKey} style={styles.teamStatCard}>
                                  <Pressable
                                    onPress={() =>
                                      navigate(
                                        `/(login)/(regional)/(TeamInfo)/(tabs)/RobotData?team=${num}`
                                      )
                                    }
                                    style={styles.teamHeaderRow}
                                  >
                                    <View style={{ flex: 1 }}>
                                      <Text
                                        style={[
                                          styles.teamStatNumber,
                                          {
                                            color:
                                              alliance === "blue"
                                                ? "#1964D3"
                                                : "#BF1414",
                                          },
                                        ]}
                                      >
                                        {num}
                                      </Text>
                                      <Text
                                        style={styles.teamStatName}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                      >
                                        {eventTeamMap[teamKey]?.nickname ?? ""}
                                      </Text>
                                    </View>
                                    {allianceNumDefense?.get(teamKey) && (
                                      <Image 
                                        source={require("../../assets/images/Shield.png")}
                                        style={styles.quickTag}
                                        resizeMode="contain"
                                      />
                                    )}
                                    {allianceNumDisabled?.get(teamKey) && (
                                      <Image 
                                        source={require("../../assets/images/Tool.png")}
                                        style={styles.quickTag}
                                        resizeMode="contain"
                                      />
                                    )}
                                    <Image
                                      source={
                                        avatarErrors[teamKey]
                                          ? require("../../assets/images/FIRST-Icon1.png")
                                          : {
                                              uri: `https://www.thebluealliance.com/avatar/${season}/${teamKey}.png`,
                                            }
                                      }
                                      style={styles.teamStatAvatar}
                                      resizeMode="contain"
                                      onError={() =>
                                        setAvatarErrors((prev) => ({
                                          ...prev,
                                          [teamKey]: true,
                                        }))
                                      }
                                    />
                                  </Pressable>

                                  <Text style={styles.teamStatLine}>
                                    <Text style={styles.labelMuted}>Avg Scored: </Text>
                                    <Text>
                                      {(() => {
                                        const val = allianceTeamTotalAvg?.get(teamKey);
                                        return val != null ? val.toFixed(2) : "N/A";
                                      })()}
                                    </Text>
                                  </Text>
                                  <Text style={styles.teamStatLine}>
                                    <Text style={styles.labelMuted}>Avg Passed: </Text>
                                    <Text>
                                      {stats?.passed != null ? stats.passed.toFixed(2) : "N/A"}
                                    </Text>
                                  </Text>
                                  <Text style={styles.teamStatLine}>
                                    <Text style={styles.labelMuted}>Climb Accuracy: </Text>
                                    <Text>
                                      {stats?.climb != null ? `${stats.climb.toFixed(0)}%` : "N/A"}
                                    </Text>
                                  </Text>
                                </View>
                              );
                            }
                          )
                        )}
                      </View>
                    ))}
                  </View>
                  <View style={styles.line2}></View>
                  <View style = {styles.teamStatCard}>
                  <Text style={{fontFamily: "InterBold", marginTop: '2%'}}>
                    Auto Score Prediction
                  </Text>
                  <View style={{display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: "space-around", marginBottom: '2%'}}>
                      {predictedNotAuto === "tie" ? (
                      <>
                        <Text style={{ fontFamily: 'Inter', color: "#1964D3" }}>
                          Blue Auto: {blueAllianceAutoAverage.toFixed(2)}
                        </Text>
                        <Text style={{ fontFamily: 'Inter', color: "#BF1414" }}>
                          Red Auto: {redAllianceAutoAverage.toFixed(2)}
                        </Text>
                      </>
                    ) : predictedNotAuto === "blue" ? (
                      <>
                        <Text style={{ fontFamily: 'InterBold', color: "#1964D3" }}>
                          Blue Auto: {blueAllianceAutoAverage.toFixed(2)}
                        </Text>
                        <Text style={{ fontFamily: 'Inter', color: "#BF1414" }}>
                          Red Auto: {redAllianceAutoAverage.toFixed(2)}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={{ fontFamily: 'Inter', color: "#1964D3" }}>
                          Blue Auto: {blueAllianceAutoAverage.toFixed(2)}
                        </Text>
                        <Text style={{ fontFamily: 'InterBold', color: "#BF1414" }}>
                          Red Auto: {redAllianceAutoAverage.toFixed(2)}
                        </Text>
                      </>
                    )}
                    </View>
                    <Text style={{fontFamily: "InterBold"}}>
                      Teleop Score Prediction
                    </Text>
                    <View style={{display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: "space-around", marginBottom: '2%'}}>
                      {blueAllianceTeleAverage === redAllianceTeleAverage ? (
                        <>
                          <Text style={{ fontFamily: 'Inter', color: "#1964D3"}}>
                            Blue Teleop: {blueAllianceTeleAverage.toFixed(2)}
                          </Text>
                          <Text style={{ fontFamily: 'Inter', color: "#BF1414"}}>
                            Red Teleop: {redAllianceTeleAverage.toFixed(2)}
                          </Text>
                        </>
                      ) : blueAllianceTeleAverage < redAllianceTeleAverage ? (
                        <>
                          <Text style={{ fontFamily: 'Inter', color: "#1964D3"}}>
                            Blue Teleop: {blueAllianceTeleAverage.toFixed(2)}
                          </Text>
                          <Text style={{ fontFamily: 'InterBold', color: "#BF1414"}}>
                            Red Teleop: {redAllianceTeleAverage.toFixed(2)}
                          </Text>
                        </>
                      ) : (
                        <>
                          <Text style={{ fontFamily: "InterBold", color: "#1964D3"}}>
                            Blue Teleop: {blueAllianceTeleAverage.toFixed(2)}
                          </Text>
                          <Text style={{ fontFamily: "Inter", color: "#BF1414"}}>
                            Red Teleop: {redAllianceTeleAverage.toFixed(2)}
                          </Text>
                        </>
                      )}
                    </View>
                    <Text style={{fontFamily: "InterBold"}}>
                    Total Score Prediction
                  </Text>
                  <View style={{display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: "space-around", marginBottom: '-2%'}}>
                      {blueAllianceTeleAverage+blueAllianceAutoAverage === redAllianceTeleAverage+redAllianceAutoAverage ? (
                        <>
                          <Text style={{ fontFamily: 'Inter', color: "#1964D3"}}>
                            Blue Total: {(blueAllianceTeleAverage+blueAllianceAutoAverage).toFixed(2)}
                          </Text>
                          <Text style={{ fontFamily: 'Inter', color: "#BF1414"}}>
                            Red Total: {(redAllianceTeleAverage+redAllianceAutoAverage).toFixed(2)}
                          </Text>
                        </>
                      ) : blueAllianceTeleAverage + blueAllianceAutoAverage < redAllianceTeleAverage + redAllianceAutoAverage ? (
                        <>
                          <Text style={{ fontFamily: 'Inter', color: "#1964D3"}}>
                            Blue Total: {(blueAllianceTeleAverage+blueAllianceAutoAverage).toFixed(2)}
                          </Text>
                          <Text style={{ fontFamily: 'InterBold', color: "#BF1414"}}>
                            Red Total: {(redAllianceTeleAverage+redAllianceAutoAverage).toFixed(2)}
                          </Text>
                        </>
                      ) : (
                        <>
                          <Text style={{ fontFamily: "InterBold", color: "#1964D3"}}>
                            Blue Total: {(blueAllianceTeleAverage+blueAllianceAutoAverage).toFixed(2)}
                          </Text>
                          <Text style={{ fontFamily: "Inter", color: "#BF1414"}}>
                            Red Total: {(redAllianceTeleAverage+redAllianceAutoAverage).toFixed(2)}
                          </Text>
                        </>
                      )}
                    </View>
                    </View>
                    <View style={styles.line2}></View>
                    <WagerPanel
                      match={selectedUpcomingMatch}
                      regionalCode={regionalCode}
                      redAvg={redAllianceAutoAverage + redAllianceTeleAverage}
                      blueAvg={blueAllianceAutoAverage + blueAllianceTeleAverage}
                      allianceHasMissingData={allianceHasMissingData}
                      userId={user?.id ?? ''}
                      username={user?.user_metadata?.username ?? user?.email ?? ''}
                      hasPrev={allUpcomingMatches.findIndex(m => m.key === selectedUpcomingMatch.key) > 0}
                      hasNext={allUpcomingMatches.findIndex(m => m.key === selectedUpcomingMatch.key) < allUpcomingMatches.length - 1}
                      onPrevMatch={() => {
                        const idx = allUpcomingMatches.findIndex(m => m.key === selectedUpcomingMatch.key);
                        if (idx > 0) {
                          const prev = allUpcomingMatches[idx - 1];
                          setSelectedUpcomingMatch(prev);
                          setUpcomingSearchQuery(getMatchLabel(prev));
                          loadTeamStatsForMatch(prev);
                        }
                      }}
                      onNextMatch={() => {
                        const idx = allUpcomingMatches.findIndex(m => m.key === selectedUpcomingMatch.key);
                        if (idx < allUpcomingMatches.length - 1) {
                          const next = allUpcomingMatches[idx + 1];
                          setSelectedUpcomingMatch(next);
                          setUpcomingSearchQuery(getMatchLabel(next));
                          loadTeamStatsForMatch(next);
                        }
                      }}
                    />
                </View>
              )}
            </View>
          )}



          <View style={styles.rowContainer}>
            <Pressable
              style={styles.logoutContainer}
              onPress={async () => {
                await signOut();
                AppCache.clearData();
                router.replace("/");
              }}
            >
              <Image
                source={require("../../assets/images/logout 4x.png")}
                style={styles.buttonImage3}
              />
              <Text style={styles.text2}> Logout</Text>
            </Pressable>

            <View style={styles.mentorButtonsColumn}>
            {isMentor && (
              <Pressable
                style={styles.notifyButton}
                onPress={() => {
                  loadManageableUsers();
                  setSentTo(new Set());
                  setNotifyModalVisible(true);
                  setNotifySearchQuery("");
                }}
              >
                <Text style={styles.notifyButtonText}>Users</Text>
              </Pressable>
            )}

            <Pressable
              style={styles.relScoreButton}
              onPress={() => {
                loadPointsLeaderboard();
                setRelScoreModalVisible(true);
              }}
            >
              <Text style={styles.notifyButtonText}>Leaderboard</Text>
            </Pressable>
          </View>
          </View>

          <Modal
            visible={notifyModalVisible}
            animationType="slide"
            onRequestClose={() => {
              setNotifyModalVisible(false);
              setNotifySearchQuery("");
            }}
          >
            <SafeAreaProvider style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Manage Users</Text>
                <TouchableOpacity onPress={() => setNotifyModalVisible(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              {loadingUsers ? (
                <ActivityIndicator
                  size="large"
                  color="#0071BC"
                  style={{ marginTop: 40 }}
                />
              ) : usersError ? (
                <Text accessibilityRole="alert" style={styles.modalEmpty}>{usersError}</Text>
              ) : scoutUsers.length === 0 ? (
                <Text style={styles.modalEmpty}>
                  No scouts have notifications enabled.
                </Text>
              ) : (
                <>
                  <TextInput
                    style={{
                      margin: 16,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: "#BDBDBD",
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      height: 42,
                      fontFamily: "InterBold",
                      fontSize: 14,
                      backgroundColor: "#fff",
                    }}
                    placeholder="Search by username or team number..."
                    placeholderTextColor="#BDBDBD"
                    value={notifySearchQuery}
                    onChangeText={setNotifySearchQuery}
                  />
                  {filteredScoutUsers.length === 0 ? (
                    <Text style={styles.modalEmpty}>No scouts found.</Text>
                  ) : (
                    <FlatList
                      data={filteredScoutUsers}
                      keyExtractor={(item) => item.user_id}
                      contentContainerStyle={{ padding: 16, paddingTop: 8 }}
                      renderItem={({ item }) => (
                      <View style={styles.userRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.usernameText}>{item.username}</Text>
                          {item.team_number != null && (
                            <Text style={styles.teamNumberText}>
                              {`Team ${item.team_number}`}
                            </Text>
                          )}
                          <Text style={styles.roleText}>
                            {item.roles
                              .map((role) =>
                                role === "scout"
                                  ? "Scouter"
                                  : role === "driver"
                                  ? "Drive Team"
                                  : role.charAt(0).toUpperCase() + role.slice(1)
                              )
                              .join(", ")}
                          </Text>
                        </View>

                        <View style={styles.roleButtonRow}>
                          {(["viewer", "scout", "driver"] as const).map((role) => {
                            const image =
                              role === "viewer"
                                ? require("../../assets/images/viewer.png")
                                : role === "scout"
                                ? require("../../assets/images/scouter.png")
                                : require("../../assets/images/driver.png");
                            const isActive = item.roles.includes(role);
                            const isChanging = changingRoleFor === item.user_id;
                            return (
                              <TouchableOpacity
                                key={role}
                                onPress={() => toggleScoutRole(item, role)}
                                disabled={isChanging}
                                style={[
                                  styles.roleButton,
                                  { backgroundColor: isActive ? "#041347" : "#0071BC" },
                                  isChanging && styles.roleButtonDisabled,
                                ]}
                              >
                                <Image
                                  source={image}
                                  style={styles.roleButtonIcon}
                                  resizeMode="contain"
                                />
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <View style={styles.actionButtonRow}>
                          {item.roles.includes("scout") && (
                            <TouchableOpacity
                              style={[
                                styles.remindButton,
                                sentTo.has(item.user_id) && styles.remindButtonSent,
                              ]}
                              onPress={() => sendNotification(item)}
                              disabled={sendingTo === item.user_id || sentTo.has(item.user_id) || !item.token}
                            >
                              {sendingTo === item.user_id ? (
                                <ActivityIndicator size="small" color="#fff" />
                              ) : (
                                <Text style={styles.remindButtonText}>
                                  {sentTo.has(item.user_id) ? "✓ Sent" : "Notify"}
                                </Text>
                              )}
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            style={styles.editButton}
                            onPress={() => handleEditUsername(item)}
                          >
                            <Image
                              source={require("../../assets/images/edit_user.png")}
                              style={styles.roleButtonIcon}
                              resizeMode="contain"
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                    />
                  )}
                </>
              )} 
              <Modal
                visible={editModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setEditModalVisible(false)}
              >
                <View style={styles.modalOverlay}>
                  <View style={styles.editModalCard}>
                    <Text style={styles.editModalTitle}>Edit Profile</Text>
                    {editingUser && (
                      <Text style={styles.editModalSubtitle}>
                        Editing: {editingUser.username}
                      </Text>
                    )}

                    <Text style={styles.editModalLabel}>Username</Text>
                    <TextInput
                      style={styles.editModalInput}
                      value={editUsernameInput}
                      onChangeText={setEditUsernameInput}
                      placeholder="Enter username..."
                      placeholderTextColor="#BDBDBD"
                      autoFocus
                      autoCapitalize="none"
                    />

                    <Text style={styles.editModalLabel}>Team Number</Text>
                    <TextInput
                      style={styles.editModalInput}
                      value={editTeamNumberInput}
                      onChangeText={setEditTeamNumberInput}
                      placeholder="Enter team number..."
                      placeholderTextColor="#BDBDBD"
                      keyboardType="number-pad"
                    />

                    <View style={styles.editModalButtonRow}>
                      <TouchableOpacity
                        onPress={() => setEditModalVisible(false)}
                        style={[styles.cancelButton, { flex: 1 }]}
                      >
                        <Text style={styles.remindButtonText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={saveUsername}
                        disabled={savingUsername}
                        style={[styles.cancelButton, { flex: 1, backgroundColor: '#0071BC', opacity: savingUsername ? 0.6 : 1 }]}
                      >
                        {savingUsername ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text style={styles.remindButtonText}>Save</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </Modal>
            </SafeAreaProvider>
          </Modal>

          <Modal
            visible={relScoreModalVisible}
            animationType="slide"
            onRequestClose={() => setRelScoreModalVisible(false)}
          >
            <SafeAreaProvider style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Points Leaderboard</Text>
                <TouchableOpacity onPress={() => setRelScoreModalVisible(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              {loadingPoints ? (
                <ActivityIndicator
                  size="large"
                  color="#0071BC"
                  style={{ marginTop: 40 }}
                />
              ) : pointsLeaderboard.length === 0 ? (
                <Text style={styles.modalEmpty}>No data available.</Text>
              ) : (
                <FlatList
                  data={pointsLeaderboard}
                  keyExtractor={(item, index) => `${item.username}-${index}`}
                  contentContainerStyle={{ padding: 20 }}
                  renderItem={({ item, index }) => (
                    <View
                      style={[
                        styles.scouterRankRow,
                        item.points === null && styles.scouterRankRowNA,
                      ]}
                    >
                      <View style={styles.scouterRankInfo}>
                        <Text style={styles.scouterRankBadge}>#{index + 1}</Text>
                        <View>
                          <Text style={styles.scouterUsername}>{item.username}</Text>
                          <Text style={styles.scouterReports}>
                            Match Reports: {item.matchesScouted ?? 0}   Pit Reports: {item.pitReportsScouted ?? 0}
                          </Text>
                        </View>
                      </View>
                      <View style={{ alignItems: "center" }}>
                        <Text
                          style={[
                            styles.scouterRelScore,
                            item.points === null && styles.scouterRelScoreNA,
                          ]}
                        >
                          {item.points !== null ? `${item.points} pts` : "N/A"}
                        </Text>
                      </View>
                    </View>
                  )}
                />
              )}
            </SafeAreaProvider>
          </Modal>

          <Modal
            visible={viewerWarningVisible}
            transparent
            animationType="fade"
            onRequestClose={() => {
              setViewerWarningVisible(false);
              setPendingPath(null);
            }}
          >
            <View style={styles.viewerOverlay}>
              <View style={styles.viewerCard}>
                <Text style={styles.viewerTitle}>⚠️ VIEW ONLY</Text>
                <Text style={styles.viewerMessage}>
                  You do not have permission to submit scouting reports. You can
                  still proceed, but please note that you cannot submit.
                </Text>
                <View style={styles.viewerButtons}>
                  <TouchableOpacity
                    style={styles.viewerBtnOk}
                    onPress={() => {
                      const path = pendingPath;
                      setViewerWarningVisible(false);
                      setPendingPath(null);
                      if (path) navigate(path);
                    }}
                  >
                    <Text style={styles.viewerBtnText}>Continue</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.viewerBtnCancel}
                    onPress={() => {
                      setViewerWarningVisible(false);
                      setPendingPath(null);
                    }}
                  >
                    <Text style={styles.viewerBtnText}>Cancel</Text>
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
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  container: {
    flex: 1,
    justifyContent: "flex-start",
    padding: 25,
  },
  rowContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 50,
  },
  upcomingContainer: {
    width: "100%",
    marginBottom: "-10%",
  },
  allianceContainer: {
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: '2%',
    paddingBottom: '5%',
    marginTop: 8,
  },
  allianceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  allianceColumn: {
    flex: 1,
  },
  teamStatCard: {
    marginBottom: "5%",
    paddingHorizontal: "2%",
  },
  teamHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  teamStatAvatar: {
    width: 30,
    height: 30,
    backgroundColor: "#BDBDBD",
    borderRadius: 5,
    marginLeft: '2%'
  },
  quickTag: {
    width: 30,
    height: 30,
    backgroundColor: "#ffffff",
    borderRadius: 5,
    marginLeft: '2%'
  },
  teamStatName: {
    fontFamily: "InterBold",
    fontSize: 12,
    color: "#000",
    marginTop: "-5%",
  },
  upcomingDropdownButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#BDBDBD",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 45,
    backgroundColor: "#fff",
  },
  upcomingDropdownText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "InterBold",
    height: "100%",
  },
  editModalLabel: {
  fontFamily: "InterBold",
  fontSize: 13,
  color: "#0071BC",
  marginBottom: '1%',
},
  dropdownArrowSmall: {
    fontSize: 16,
    color: "#BDBDBD",
    marginLeft: 8,
  },
  upcomingDropdownList: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    marginBottom: 10,
  },
  upcomingDropdownOption: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  upcomingDropdownOptionText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#000",
  },
  optionSubText: {
    fontSize: 15,
    fontFamily: "InterBold",
    marginTop: 2,
  },
  blueAllianceText: {
    color: "#1964D3",
    fontFamily: "InterBold",
  },
  redAllianceText: {
    color: "#BF1414",
    fontFamily: "InterBold",
  },
  teamStatNumber: {
    fontFamily: "Koulen",
    fontSize: 25,
    marginBottom: "-5%",
  },
  teamStatLine: {
    fontFamily: "InterBold",
    fontSize: 13,
  },
  labelMuted: {
    color: "#949494",
    fontFamily: "Inter",
  },
  loadingContainer: {
    height: 300,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    marginVertical: 10,
  },
  loadingText: {
    marginLeft: 10,
    paddingVertical: 10,
    fontFamily: "InterBold",
    color: "#0071BC",
  },
  demoText: {
    color: "#999",
    fontFamily: "InterBold",
    marginBottom: 10,
  },
  errorText: {
    color: "#CE2029",
    fontFamily: "InterBold",
    marginTop: 10,
    textAlign: "center",
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 10,
    width: "100%",
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
    marginRight: 10,
    marginBottom: -10,
  },
  subtitle: {
    fontFamily: "InterBold",
    fontSize: 30,
    textAlign: "left",
    marginTop: 20,
    marginBottom: 5,
    color: "#0071BC",
  },
  scoutingSubtitle: { marginTop: 0, includeFontPadding: false, lineHeight: 36 },
  Rankingsubtitle: {
    fontFamily: "InterBold",
    fontSize: 30,
    textAlign: "left",
    marginTop: 20,
    marginBottom: 5,
    color: "#0071BC",
  },
  text: {
    fontFamily: "InterBold",
    fontSize: 15,
    textAlign: "left",
    color: "#fff",
  },
  text2: {
    fontFamily: "Koulen",
    fontSize: 23,
    textAlign: "left",
    color: "#949494",
  },
  line: {
    width: "100%",
    height: 2,
    backgroundColor: "#000",
    marginTop: -15,
    marginBottom: 10,
    borderRadius: 5,
  },
  line2: {
    width: "100%",
    height: 2,
    backgroundColor: "#BDBDBD",
    marginVertical: '2%',
    borderRadius: 5,
  },
  group: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  button: {
    width: "47%",
    height: 120,
    backgroundColor: "#0071BC",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  bigButton: {
    width: "100%",
    height: 320,
    backgroundColor: "#0071BC",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingTop: 20,
  },
  rankingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 10,
  },
  rankingImage: {
    width: 30,
    height: 30,
    marginTop: 15,
  },
  barContainer: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
    width: "100%",
    height: 340,
    position: "relative",
    paddingHorizontal: 10,
    paddingBottom: 20,
  },
  barWrapper: {
    alignItems: "center",
    position: "relative",
    width: "30%",
  },
  photoContainer: {
    width: 70,
    height: 70,
    marginBottom: 10,
    zIndex: 5,
  },
  teamPhoto: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "#BDBDBD",
  },
  fallbackCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#fff",
    borderWidth: 3,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  fallbackBadgeImage: {
    width: 50,
    height: 50,
  },
  bar1st: {
    width: "85%",
    height: 200,
    backgroundColor: "#FFD454",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 5,
  },
  bar2nd: {
    width: "85%",
    height: 150,
    backgroundColor: "#D9D9D9",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 5,
  },
  bar3rd: {
    width: "85%",
    height: 130,
    backgroundColor: "#C6753C",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 15,
    paddingHorizontal: 5,
  },
  badgeOnBar: {
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  backgroundCircleGold: {
    width: 43,
    height: 43,
    backgroundColor: "#E4A236",
    borderRadius: 25,
    position: "absolute",
    marginTop: -110,
  },
  backgroundCircleSilver: {
    width: 43,
    height: 43,
    backgroundColor: "#949494",
    borderRadius: 25,
    position: "absolute",
    marginTop: -35,
  },
  backgroundCircleBronze: {
    width: 43,
    height: 43,
    backgroundColor: "#9F4D21",
    borderRadius: 25,
    position: "absolute",
    marginTop: -15,
  },
  rank1BadgeLarge: {
    width: 40,
    height: 40,
    marginTop: -110,
  },
  rank2BadgeLarge: {
    width: 40,
    height: 40,
    marginTop: -35,
  },
  rank3BadgeLarge: {
    width: 40,
    height: 40,
    marginTop: -15,
  },
  barText1st: {
    fontFamily: "Koulen",
    fontSize: 32,
    color: "#fff",
    textShadowColor: "#E4A236",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginTop: -45,
  },
  barText2nd: {
    fontFamily: "Koulen",
    fontSize: 32,
    color: "#fff",
    textShadowColor: "#949494",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginTop: -15,
  },
  barText3rd: {
    fontFamily: "Koulen",
    fontSize: 32,
    color: "#fff",
    textShadowColor: "#9F4D21",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginTop: -15,
  },
  buttonImage: {
    width: 70,
    height: 70,
  },
  buttonImage2: {
    width: 45,
    height: 45,
    marginTop: 7,
    marginLeft: -5,
  },
  buttonImage3: {
    width: 30,
    height: 30,
  },
  logoutContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: '1.5%',
  },
  rankingImageSize: {
    width: "100%",
    height: undefined,
    aspectRatio: 1,
    resizeMode: "contain",
  },
  container2: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "center",
  },
  teamNames: {
    fontFamily: "InterBold",
    fontSize: 11,
    color: "#fff",
    textAlign: "center",
    paddingHorizontal: 3,
    lineHeight: 12,
    marginTop: -12,
  },
  notifyButton: {
    backgroundColor: "#4FB2F4",
    borderRadius: 12,
    padding: 12,
    alignSelf: "flex-end",
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: '3%',
  },
  notifyButtonText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#fff",
    textAlign: "center",
  },
  mentorButtonsColumn: {
  flexDirection: "row",  
  alignItems: "flex-end",
  gap: 8,
},
  relScoreButton: {
    backgroundColor: "#0071BC",
    borderRadius: 10,
    alignSelf: "flex-end",
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: "12%",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#BDBDBD",
    backgroundColor: "#fff",
  },
  modalTitle: {
    fontFamily: "InterBold",
    fontSize: 22,
    color: "#0071BC",
  },
  modalClose: {
    fontSize: 20,
    color: "#666",
    padding: 4,
  },
  modalEmpty: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginTop: 40,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
  },
  usernameText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#000",
  },
  roleText: {
    fontFamily: "Inter",
    fontSize: 10,
    color: "#BDBDBD",
  },
  remindButton: {
    backgroundColor: "#0071BC",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginHorizontal: '1%',
    alignItems: "center",
  },
  remindButtonSent: {
    backgroundColor: "#00BCF0",
  },
  remindButtonText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#fff",
  },
  scouterRankRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#0071BC",
  },
  scouterRankRowNA: {
    borderColor: "#ccc",
  },
  scouterRankInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  scouterRankBadge: {
    fontFamily: "Koulen",
    fontSize: 24,
    color: "#0071BC",
    marginRight: '3%',
    minWidth: 30,
  },
  scouterUsername: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#000",
  },
  scouterReports: {
    fontFamily: "InterBold",
    fontSize: 12,
    color: "#999",
    marginTop: 2,
  },
  scouterRelScore: {
    fontFamily: "Koulen",
    fontSize: 22,
    color: "#0071BC",
    marginLeft: 15,
  },
  scouterRelScoreNA: {
    color: "#999",
    fontSize: 22,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  viewerCard: {
    width: "85%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 12,
  },
  viewerTitle: {
    fontFamily: "InterBold",
    fontSize: 22,
    color: "#CE2029",
    marginBottom: 14,
  },
  viewerMessage: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  viewerButtons: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  viewerBtnOk: {
    backgroundColor: "#0071BC",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    flex: 1,
  },
  viewerBtnCancel: {
    flex: 1,
    backgroundColor: "#999",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  viewerBtnText: {
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#fff",
  },
  teamNumberText: {
    fontFamily: "InterBold",
    fontSize: 12,
    color: "#BDBDBD",
    marginBottom: 2,
  },
  roleButtonRow: {
    flexDirection: "row",
    gap: 6,
    marginRight: "2%",
  },
  roleButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  roleButtonDisabled: {
    opacity: 0.5,
  },
  roleButtonIcon: {
    width: 20,
    height: 20,
  },
  actionButtonRow: {
    flexDirection: "row",
    gap: 6,
  },
  editButton: {
    backgroundColor: "#0071BC",
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginHorizontal: "1%",
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#BDBDBD",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  editModalCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 24,
    width: "100%",
  },
  editModalTitle: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#000",
    marginBottom: 4,
  },
  editModalSubtitle: {
    fontFamily: "Inter",
    fontSize: 13,
    color: "#BDBDBD",
    marginBottom: '2%',
  },
  editModalInput: {
    borderWidth: 1,
    borderColor: "#BDBDBD",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontFamily: "InterBold",
    fontSize: 14,
    backgroundColor: "#fff",
    marginBottom: '3%',
  },
  editModalButtonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: '5%',
    marginTop: '2%',
  },
});

export default Home;
