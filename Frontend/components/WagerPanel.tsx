import React, { useState, useEffect } from "react";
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
  userId: string;
  username: string;
}

const getMultiplier = (redAvg: number, blueAvg: number): number => {
  const gap = Math.abs(redAvg - blueAvg);
  if (gap <= 10) return 5.0;
  if (gap <= 20) return 2.0;
  return 1.2;
};

const isMatchLocked = (match: any): boolean => {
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
    const nowSec = Date.now() / 1000;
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
}: WagerPanelProps) {
  const [userPoints, setUserPoints] = useState<number | null>(null);
  const [selectedAlliance, setSelectedAlliance] = useState<"red" | "blue" | null>(null);
  const [wagerInput, setWagerInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [existingWager, setExistingWager] = useState<any | null>(null);
  const [loadingWager, setLoadingWager] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const multiplier = getMultiplier(redAvg, blueAvg);
  const locked = isMatchLocked(match);
  const matchKey = match.key;

  // Format predicted start time
  const startTimeLabel = (() => {
    const t = match.predicted_time ?? match.time;
    if (!t) return "Unknown";
    const date = new Date(t * 1000);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  })();

  useEffect(() => {
    const load = async () => {
      setLoadingWager(true);
      setError(null);
      setExistingWager(null);
      setSelectedAlliance(null);
      setWagerInput("");

      const [{ data: profile }, { data: wager }] = await Promise.all([
        supabase.from("profiles").select("points").eq("id", userId).single(),
        supabase
          .from("point_wagers")
          .select("*")
          .eq("user_id", userId)
          .eq("match_key", matchKey)
          .maybeSingle(),
      ]);

      if (profile) setUserPoints(profile.points);
      if (wager) setExistingWager(wager);
      setLoadingWager(false);
    };

    load();
  }, [matchKey, userId]);

  const handleSubmit = async () => {
    setError(null);
    const amount = parseInt(wagerInput);

    if (!selectedAlliance) return setError("Pick an alliance first.");
    if (isNaN(amount) || amount < 1 || amount > 100)
      return setError("Wager must be between 1 and 100.");
    if (userPoints !== null && amount > userPoints)
      return setError("Not enough points.");

    setSubmitting(true);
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
    setSubmitting(false);
  };

  if (loadingWager) {
    return <ActivityIndicator color="#0071BC" style={{ marginVertical: 10 }} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Scouter Predictions</Text>
        {userPoints !== null && (
          <Text style={styles.points}>{userPoints} Points</Text>
        )}
      </View>

      <Text style={styles.muted}>Match Start: {startTimeLabel}</Text>

      {locked ? (
        <Text style={styles.lockedText}>Match has ended - Predictions over</Text>
      ) : existingWager ? (
        <View style={styles.existingWager}>
          <Text style={styles.existingText}>
            You wagered{" "}
            <Text style={styles.bold}>{existingWager.wager_amount} pts</Text> on{" "}
            <Text
              style={{
                color:
                  existingWager.predicted_alliance === "blue" ? "#1964D3" : "#BF1414",
                fontFamily: "InterBold",
              }}
            >
              {existingWager.predicted_alliance.toUpperCase()}
            </Text>
          </Text>
          <Text style={styles.muted}>
            Multiplier: {existingWager.multiplier}x · Win:{" "}
            +{Math.round(existingWager.wager_amount * existingWager.multiplier)} pts
          </Text>
        </View>
      ) : (
        <View>
          <View style={styles.multiplierRow}>
            <Text style={styles.muted}>Predicted Total Score Gap: {Math.abs(redAvg - blueAvg).toFixed(1)}</Text>
            <Text style={styles.multiplierBadge}>{multiplier}x multiplier</Text>
          </View>
            <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Wager 1~100 to predict the winner"
              placeholderTextColor="#BDBDBD"
              keyboardType="numeric"
              value={wagerInput}
              onChangeText={setWagerInput}
              maxLength={3}
            />
            {selectedAlliance && wagerInput && !isNaN(parseInt(wagerInput)) && (
              <Text style={styles.previewText}>
                Win: +{Math.round(parseInt(wagerInput) * multiplier)} pts
              </Text>
            )}
          </View>
          <View style={styles.allianceRow}>
            <TouchableOpacity
              style={[
                styles.allianceBtn,
                styles.blueBtn,
                selectedAlliance === "blue" && styles.allianceBtnSelected,
              ]}
              onPress={() => setSelectedAlliance("blue")}
            >
              <Text style={styles.allianceBtnText}>Blue</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.allianceBtn,
                styles.redBtn,
                selectedAlliance === "red" && styles.allianceBtnSelected,
              ]}
              onPress={() => setSelectedAlliance("red")}
            >
              <Text style={styles.allianceBtnText}>Red</Text>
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
  muted: {
    fontFamily: "Inter",
    fontSize: 12,
    color: "#949494",
    marginBottom: 6,
  },
  lockedText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#CE2029",
    marginVertical: 8,
  },
  existingWager: {
    backgroundColor: "#f0f7ff",
    borderRadius: 8,
    padding: 10,
    paddingTop: '5%',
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
  allianceBtnSelected: {
    opacity: 1,
    borderWidth: 3,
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
    backgroundColor: "#0071BC",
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