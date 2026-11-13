import { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { supabase } from "@/lib/supabase";

interface WagerPanelProps {
  match: any;
  regionalCode: string;
  redAvg: number;
  blueAvg: number;
  allianceHasMissingData: boolean;
  userId: string;
  username: string;
  onPrevMatch: () => void;
  onNextMatch: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

const getMultiplier = (redAvg: number, blueAvg: number): number => {
  const gap = Math.abs(redAvg - blueAvg);
  if (gap <= 30) return 3.0;
  if (gap <= 50) return 2.0;
  return 1.2;
};

const isMatchLocked = (match: any, nowMs = Date.now()): boolean => {
  if (!match) return true;

  // Locked if already has scores (completed)
  if (
    match.alliances?.red?.score != null &&
    match.alliances.red.score >= 0 &&
    match.alliances?.blue?.score != null &&
    match.alliances.blue.score >= 0
  ) return true;

  // Locked if actual_time is set (match has started)
  if (match.actual_time != null) return true;

  if (match.predicted_time != null) {
    const nowSec = nowMs / 1000;
    if (match.predicted_time - nowSec <= 0) return true;
  }

  return false;
};

export default function WagerPanel({
  match,
  regionalCode,
  redAvg,
  blueAvg,
  userId,
  username,
  hasPrev,
  hasNext,
  onPrevMatch,
  onNextMatch,
  allianceHasMissingData
}: WagerPanelProps) {
  const [userPoints, setUserPoints] = useState<number | null>(null);
  const [selectedAlliance, setSelectedAlliance] = useState<"red" | "blue" | null>(null);
  const [wagerInput, setWagerInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [existingWager, setExistingWager] = useState<any | null>(null);
  const [loadingWager, setLoadingWager] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const loadRequestId = useRef(0);
const hasMissingAllianceData =
  (match?.alliances?.red?.team_keys?.length ?? 0) < 3 ||
  (match?.alliances?.blue?.team_keys?.length ?? 0) < 3;
  const multiplier =
  allianceHasMissingData || hasMissingAllianceData
    ? 1.2
    : getMultiplier(redAvg, blueAvg);
  const locked = isMatchLocked(match, now)
  const matchKey = match?.key ?? "";

const finalBlueScore = match?.alliances?.blue?.score;
const finalRedScore = match?.alliances?.red?.score;

const hasFinalScores =
  finalBlueScore != null &&
  finalBlueScore >= 0 &&
  finalRedScore != null &&
  finalRedScore >= 0;

const hasStarted =
  hasFinalScores ||
  match?.actual_time != null ||
  (match?.predicted_time != null && now / 1000 >= match.predicted_time);

const officialWinner: "red" | "blue" | "tie" | null = hasFinalScores
  ? finalRedScore === finalBlueScore
    ? "tie"
    : finalRedScore > finalBlueScore
    ? "red"
    : "blue"
  : null;

const isResolved = hasFinalScores && existingWager != null;

const didWin =
  isResolved &&
  officialWinner !== "tie" &&
  existingWager.predicted_alliance === officialWinner;

const resolvedPointsDelta =
  isResolved
    ? didWin
      ? Math.round(existingWager.wager_amount * existingWager.multiplier) -
        existingWager.wager_amount
      : -existingWager.wager_amount
    : null;

  // Format predicted start time
  const startTimeLabel = (() => {
    const t = match?.predicted_time ?? match?.time;
    if (!t) return "Unknown";
    const date = new Date(t * 1000);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  })();

  const loadWagerData = useCallback(async () => {
  const requestId = ++loadRequestId.current;
  if (!userId || !matchKey) {
    if (requestId === loadRequestId.current) {
      setUserPoints(null);
      setExistingWager(null);
      setError("Sign in to place a prediction.");
    }
    return;
  }

  const [profileResult, wagerResult] = await Promise.all([
    supabase.from("profiles").select("points").eq("id", userId).maybeSingle(),
    supabase
      .from("point_wagers")
      .select("*")
      .eq("user_id", userId)
      .eq("match_key", matchKey)
      .maybeSingle(),
  ]);

  if (requestId !== loadRequestId.current) return;
  if (profileResult.error) {
    setError("Unable to load your points. Please try again.");
    return;
  }
  if (wagerResult.error) {
    setError("Unable to load your prediction. Please try again.");
    return;
  }

  setUserPoints(profileResult.data?.points ?? 0);
  setExistingWager(wagerResult.data ?? null);
}, [matchKey, userId]);

useEffect(() => {
  if (!existingWager) return;
  if (!hasFinalScores) return;
  if (["won", "lost", "refunded"].includes(existingWager.status)) return;

  const interval = setInterval(() => {
    void loadWagerData().catch((loadError) => {
      console.error("Unable to refresh wager data:", loadError);
    });
  }, 10000);

  return () => clearInterval(interval);
}, [hasFinalScores, existingWager, loadWagerData]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
  let isCurrent = true;
  const init = async () => {
    setLoadingWager(true);
    setError(null);
    setUserPoints(null);
    setExistingWager(null);
    setSelectedAlliance(null);
    setWagerInput("");

    try {
      await loadWagerData();
    } catch (loadError) {
      console.error("Unable to load wager data:", loadError);
      if (isCurrent) setError("Unable to load prediction data. Check your connection and try again.");
    } finally {
      if (isCurrent) setLoadingWager(false);
    }
  };

  void init();
  return () => {
    isCurrent = false;
    loadRequestId.current += 1;
  };
}, [matchKey, userId, loadWagerData]);



  const handleSubmit = async () => {
    setError(null);
    const amount = Number(wagerInput);

    if (!userId || !matchKey) return setError("Sign in to place a prediction.");
    if (!selectedAlliance) return setError("Pick an alliance first.");
    if (!/^\d+$/.test(wagerInput) || !Number.isInteger(amount) || amount < 1 || amount > 100)
      return setError("Wager must be between 1 and 100.");
    if (isMatchLocked(match)) return setError("This match has already started.");
    if (userPoints !== null && amount > userPoints)
      return setError("Not enough points.");

    setSubmitting(true);
    try {
      const { data, error: rpcError } = await supabase.rpc("place_wager", {
        p_user_id: userId,
        p_username: username,
        p_regional_code: regionalCode,
        p_match_key: matchKey,
        p_match_number: match.match_number,
        p_predicted_alliance: selectedAlliance,
        p_wager_amount: amount,
        p_multiplier: multiplier,
      });

      if (rpcError || data !== "success") {
        setError(data === "insufficient_points" ? "Not enough points." : "Failed to place wager.");
      } else {
        setUserPoints((prev) => (prev !== null ? prev - amount : null));
        setExistingWager({
          predicted_alliance: selectedAlliance,
          wager_amount: amount,
          multiplier,
          status: "pending",
        });
      }
    } catch (submitError) {
      console.error("Unable to place wager:", submitError);
      setError("Failed to place wager. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingWager) {
    return <ActivityIndicator color="#0071BC" style={{ marginVertical: 10 }} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Scouter Predictions</Text>
        {userPoints !== null && (
          <Text style={styles.points}>You have: {userPoints} Pts</Text>
        )}
      </View>

      <Text style={styles.muted}>Match Start: {startTimeLabel}</Text>

      {existingWager ? (
  <View style={styles.existingWager}>
    {hasFinalScores && (
  <>
    <Text style={styles.title}>Final Scores:</Text>
    <View style={styles.finalScoreRow}>
      <Text style={styles.finalScoreBlue}>Blue: {finalBlueScore}</Text>
      <Text style={styles.finalScoreRed}>Red: {finalRedScore}</Text>
    </View>
  </>
)}

<Text style={styles.existingText}>
  You wagered {existingWager.wager_amount} pts on{" "}
  <Text
    style={{
      color:
        existingWager.predicted_alliance === "blue" ? "#1964D3" : "#BF1414",
      fontFamily: "InterBold",
    }}
  >
    {existingWager.predicted_alliance?.charAt(0).toUpperCase() +
      existingWager.predicted_alliance?.slice(1)}
  </Text>
</Text>

{!hasStarted && !hasFinalScores ? (
  <Text style={styles.lockedText}>Waiting for match to start...</Text>
) : hasFinalScores ? (
  officialWinner === "tie" ? (
    <Text style={styles.existingText}>
      Match ended in a <Text style={styles.bold}>tie</Text>. No wager result.
    </Text>
  ) : didWin ? (
    <Text style={styles.existingText}>
      You earned +<Text style={styles.bold}>{resolvedPointsDelta} pts</Text>
    </Text>
  ) : (
    <Text style={styles.existingText}>
      You lost <Text style={styles.bold}>{Math.abs(resolvedPointsDelta ?? 0)} pts</Text>
    </Text>
  )
) : (
  <Text style={styles.lockedText}>Waiting for match results...</Text>
)}
  </View>
) : locked ? (
  <View>
    <Text style={styles.lockedText}>Match has ended - Predictions over</Text>
    {hasFinalScores && (
      <>
        <Text style={styles.title}>Final Scores:</Text>
        <View style={styles.finalScoreRow}>
          <Text style={styles.finalScoreBlue}>Blue: {finalBlueScore}</Text>
          <Text style={styles.finalScoreRed}>Red: {finalRedScore}</Text>
        </View>
      </>
    )}
  </View>
) : (
        <View>
          <View style={styles.multiplierRow}>
            <Text style={styles.muted}>Predicted Total Score Gap: {Math.abs(redAvg - blueAvg).toFixed(1)}</Text>
            <Text style={styles.multiplierBadge}>{multiplier}x multiplier</Text>
          </View>
            <View style={styles.inputRow}>
            <TextInput
              accessibilityLabel="Prediction wager amount"
              style={styles.input}
              placeholder="Wager 1~100 to predict the winner"
              placeholderTextColor="#BDBDBD"
              keyboardType="numeric"
              value={wagerInput}
              onChangeText={setWagerInput}
              maxLength={3}
            />
            {selectedAlliance && /^\d+$/.test(wagerInput) && (
             <Text style={styles.previewText}>
             Win: +{Math.round(Number(wagerInput) * multiplier) - Number(wagerInput)} pts
              </Text>
            )}
          </View>
          <View style={styles.allianceRow}>
            <TouchableOpacity
              style={[
                styles.allianceBtn,
                styles.blueBtn,
                selectedAlliance === "blue" && { backgroundColor: "#1964D3" },
              ]}
              onPress={() => setSelectedAlliance("blue")}
            >
            <Text
              style={[
                styles.allianceBtnText,
                selectedAlliance === "blue" && { color: "white" }
              ]}
            >
              Blue
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.allianceBtn,
                styles.redBtn,
                selectedAlliance === "red" && { backgroundColor: "#BF1414" },
              ]}
              onPress={() => setSelectedAlliance("red")}
            >
            <Text
              style={[
                styles.allianceBtnText,
                selectedAlliance === "red" && { color: "white" }
              ]}
            >
              Red
              </Text>
            </TouchableOpacity>
          </View>

        

          {error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.submitText}>Place Wager</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.navRow}>
      <TouchableOpacity
        style={[styles.navBtn, !hasPrev && styles.navBtnDisabled]}
        onPress={onPrevMatch}
        disabled={!hasPrev}
      >
        <Text style={styles.navBtnText}>← Prev</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.navBtn, !hasNext && styles.navBtnDisabled]}
        onPress={onNextMatch}
        disabled={!hasNext}
      >
        <Text style={styles.navBtnText}>Next →</Text>
      </TouchableOpacity>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
    paddingHorizontal: "2%",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  title: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#000",
  },
  points: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#0071BC",
  },
  navRow: {
  flexDirection: "row",
  justifyContent: "space-between",
  marginTop: 12,
},
navBtn: {
  backgroundColor: "#0071BC",
  borderRadius: 8,
  paddingVertical: 8,
  paddingHorizontal: 20,
},
navBtnDisabled: {
  backgroundColor: "#BDBDBD",
},
navBtnText: {
  fontFamily: "InterBold",
  fontSize: 14,
  color: "#fff",
},
  finalScoreRow: {
  flexDirection: "row",
  justifyContent: "space-around",
  alignItems: "center",
  marginTop: '1%',
  marginBottom: '2%',
},
finalScoreBlue: {
  fontFamily: "InterBold",
  fontSize: 16,
  color: "#1964D3",
},

finalScoreRed: {
  fontFamily: "InterBold",
  fontSize: 16,
  color: "#BF1414",
},
  muted: {
    fontFamily: "Inter",
    fontSize: 12,
    color: "#949494",
    marginBottom: 6,
  },
  lockedText: {
    fontFamily: "InterBold",
    fontSize: 13,
    marginVertical: 8,
  },
  existingWager: {
    backgroundColor: "#f0f7ff",
    borderRadius: 8,
    padding: 10,
    paddingTop: '3.5%',
  },
  existingText: {
    fontFamily: "Inter",
    fontSize: 13,
    color: "#000",
  },
  bold: {
    fontFamily: "InterBold",
  },
  multiplierRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: '3%',
  },
  multiplierBadge: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#0071BC",
    backgroundColor: "#e8f4fd",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  allianceRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  allianceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 2,
  },
  blueBtn: {
    borderColor: "#1964D3",
    backgroundColor: "#f0f4ff",
  },
  redBtn: {
    borderColor: "#BF1414",
    backgroundColor: "#fff5f5",
  },
  allianceBtnText: {
    fontFamily: "InterBold",
    fontSize: 14,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#BDBDBD",
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
    fontFamily: "InterBold",
    fontSize: 14,
  },
  previewText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#4CAF50",
  },
  errorText: {
    fontFamily: "InterBold",
    fontSize: 12,
    color: "#CE2029",
    marginBottom: 6,
  },
  submitBtn: {
    backgroundColor: "#4FB2F4",
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  submitText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#fff",
  },
});
