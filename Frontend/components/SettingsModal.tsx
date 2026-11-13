import React, { useCallback, useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { supabase } from "@/lib/supabase";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function SettingsModal({ visible, onClose }: Props) {
  const [matchReportPoints, setMatchReportPoints] = useState("");
  const [originalValue, setOriginalValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("app_settings")
        .select("key, integer_value")
        .eq("key", "match_report_points")
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (data && data.integer_value != null) {
        const val = String(data.integer_value);
        setMatchReportPoints(val);
        setOriginalValue(val);
      } else {
        // Fallback: check if any row exists in app_settings
        const { data: allRows, error: fallbackError } = await supabase
          .from("app_settings")
          .select("*")
          .limit(1);

        if (!fallbackError && allRows && allRows.length > 0) {
          const row = allRows[0];
          const val =
            row.integer_value != null
              ? String(row.integer_value)
              : row.match_report_points != null
              ? String(row.match_report_points)
              : row.value != null
              ? String(row.value)
              : "0";
          setMatchReportPoints(val);
          setOriginalValue(val);
        } else {
          setMatchReportPoints("0");
          setOriginalValue("0");
        }
      }
    } catch (err: any) {
      console.error("Failed to load settings from app_settings:", err);
      setError("Could not load settings. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      void fetchSettings();
    }
  }, [fetchSettings, visible]);

  const handleSave = async () => {
    const trimmed = matchReportPoints.trim();

    if (trimmed === "") {
      Alert.alert("Invalid", "Points value cannot be empty.");
      return;
    }

    const numValue = Number(trimmed);
    if (isNaN(numValue) || !Number.isInteger(numValue) || numValue < 0) {
      Alert.alert("Invalid", "Points must be a valid non-negative integer.");
      return;
    }

    if (trimmed === originalValue) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const { error: updateError } = await supabase
        .from("app_settings")
        .update({ integer_value: numValue })
        .eq("key", "match_report_points");

      if (updateError) {
        // Fallback for column or value
        const { error: fallbackError } = await supabase
          .from("app_settings")
          .update({ match_report_points: numValue } as any);

        if (fallbackError) throw updateError;
      }

      setOriginalValue(trimmed);
      Alert.alert("Success", `Match report points updated to ${numValue}.`);
      onClose();
    } catch (err: any) {
      console.error("Failed to update app_settings:", err);
      Alert.alert("Error", err?.message || "Could not save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator
              size="large"
              color="#0071BC"
              style={{ marginTop: 40 }}
            />
          ) : error ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity
                onPress={fetchSettings}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.sectionTitle}>Scouting Rewards</Text>
              <View style={styles.infoCard}>
                <View style={styles.settingRow}>
                  <View style={styles.settingLabelContainer}>
                    <Text style={styles.settingLabel}>Match Report Points</Text>
                    <Text style={styles.settingDescription}>
                      Points awarded to scouters for each submitted match report.
                    </Text>
                  </View>
                  <TextInput
                    style={styles.pointsInput}
                    value={matchReportPoints}
                    onChangeText={setMatchReportPoints}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#999"
                    selectTextOnFocus
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleSave}
                style={[
                  styles.saveButton,
                  saving && styles.saveButtonDisabled,
                ]}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
  },
  closeButtonText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#555",
  },
  scrollContent: {
    padding: 20,
  },
  sectionTitle: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#888",
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoCard: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#BDBDBD",
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
  },
  settingLabelContainer: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontFamily: "InterBold",
    fontSize: 15,
    color: "#1A2233",
  },
  settingDescription: {
    fontFamily: "Inter",
    fontSize: 12,
    color: "#888",
    marginTop: 4,
    lineHeight: 16,
  },
  pointsInput: {
    width: 75,
    borderWidth: 1,
    borderColor: "#BDBDBD",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "InterBold",
    fontSize: 16,
    color: "#1A2233",
    backgroundColor: "#f5f5f5",
    textAlign: "center",
  },
  saveButton: {
    width: "100%",
    borderRadius: 10,
    backgroundColor: "#0071BC",
    paddingVertical: 14,
    alignItems: "center",
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontFamily: "InterBold",
    fontSize: 15,
    color: "#fff",
  },
  errorContainer: {
    padding: 20,
    alignItems: "center",
    marginTop: 40,
  },
  errorText: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#CE2029",
    textAlign: "center",
    marginBottom: 16,
  },
  retryButton: {
    borderRadius: 10,
    backgroundColor: "#0071BC",
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  retryButtonText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#fff",
  },
});
