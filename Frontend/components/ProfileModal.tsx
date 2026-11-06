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
import { router } from "expo-router";
import CompetitionPicker from "@/components/CompetitionPicker";

interface Props {
  visible: boolean;
  onClose: () => void;
}

function formatRole(role: string): string {
  if (role === "scout") return "Scouter";
  if (role === "driver") return "Drive Team";
  if (role === "mentor") return "Mentor";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function ProfileModal({ visible, onClose }: Props) {
  const [username, setUsername] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [deleteMode, setDeleteMode] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [teamNumber, setTeamNumber] = useState<number | null>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setDeleteMode(false);
    setPassword("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      setEmail(user.email ?? "");

      const appMeta = user.app_metadata ?? {};
      const rawRoles = appMeta.roles ?? appMeta.role ?? [];
      setRoles(Array.isArray(rawRoles) ? rawRoles : rawRoles ? [rawRoles] : []);

      const { data, error } = await supabase
        .from("profiles")
        .select("username, team_number")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      setUsername(data?.username ?? "Unknown");
      setTeamNumber(data?.team_number ?? null);
    } catch (profileError) {
      console.error("Unable to load profile:", profileError);
      setUsername("Unknown");
      setRoles([]);
      setTeamNumber(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) void fetchProfile();
  }, [fetchProfile, visible]);

  const handleDeleteAccount = async () => {
  if (!password.trim()) {
    Alert.alert("Error", "Please enter your password.");
    return;
  }

  setDeleting(true);

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    setDeleting(false);
    Alert.alert("Incorrect Password", "Please try again.");
    return;
  }

  const { error: deleteError } = await supabase.rpc("delete_own_account");

  if (deleteError) {
    setDeleting(false);
    Alert.alert("Error", "Could not delete account. Please try again.");
    return;
  }

  await supabase.auth.signOut(); // clears local session
  setDeleting(false);
  onClose();
  router.replace("/"); // adjust to your login route
};

const confirmDelete = () => {
  Alert.alert(
    "Delete Account",
    "This will permanently delete your account and all data. This cannot be undone.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Continue",
        style: "destructive",
        onPress: () => setDeleteMode(true),
      },
    ]
  );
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
            <Text style={styles.modalTitle}>Profile</Text>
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
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Avatar */}
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitial}>
                  {username ? username[0].toUpperCase() : "?"}
                </Text>
              </View>

              {/* Info Card */}
              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Username</Text>
                <Text style={styles.infoValue}>{username || "Not set"}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Team Number</Text>
                <Text style={styles.infoValue}>{teamNumber ? `${teamNumber}` : "None"}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Role</Text>
                  <View style={styles.rolesContainer}>
                    {roles.length > 0 ? (
                        roles.map((role) => (
                        <View key={role} style={styles.roleBadge}>
                            <Text style={styles.roleBadgeText}>{formatRole(role)}</Text>
                        </View>
                        ))
                    ) : (
                        <View style={styles.roleBadge}>
                        <Text style={styles.roleBadgeText}>Viewer</Text>
                        </View>
                    )}
                    </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email</Text>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {email || "—"}
                  </Text>
                </View>
              </View>

              <CompetitionPicker />

              <View style={styles.deleteSection}>
              {/* Delete Section */}
              {!deleteMode ? (
                <TouchableOpacity
                  onPress={confirmDelete}
                  style={styles.deleteButton}
                >
                  <Text style={styles.deleteButtonText}>Delete Account</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.deleteCard}>
                  <Text style={styles.deleteCardTitle}>Confirm your password</Text>
                  <Text style={styles.deleteCardSub}>
                    Enter your password to permanently delete your account.
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor="#999"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                    autoFocus
                  />
                  <View style={styles.deleteActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setDeleteMode(false);
                        setPassword("");
                      }}
                      style={styles.cancelButton}
                    >
                      <Text style={styles.cancelButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleDeleteAccount}
                      style={styles.confirmDeleteButton}
                      disabled={deleting}
                    >
                      {deleting ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <Text style={styles.confirmDeleteText}>
                          Delete Forever
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // — Modal shell (matches your modalContainer / modalHeader / modalTitle) —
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

  // — Scrollable body —
  scrollContent: {
    padding: 20,
    flexGrow: 1,
    alignItems: "center",
  },

  // — Avatar —
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#0071BC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    marginTop: 8,
  },
  avatarInitial: {
    fontFamily: "InterBold",
    fontSize: 32,
    color: "#fff",
  },

  // — Info card —
  infoCard: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#BDBDBD",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
  },
  infoLabel: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#888",
  },
  infoValue: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#1A2233",
    flexShrink: 1,
    marginLeft: 12,
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: "#BDBDBD",
  },

  // — Role badges —
  rolesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 6,
    flexShrink: 1,
    marginLeft: 12,
  },
  roleBadge: {
    backgroundColor: "#4FB2F4",
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  roleBadgeText: {
    fontFamily: "InterBold",
    fontSize: 11,
    color: "#fff",
  },

  // — Delete button (outline, matches relScoreButton radius style) —
  deleteSection: {
    width: "100%",
    marginTop: "auto",
    paddingTop: 24,
    paddingBottom: 16,
  },
  deleteButton: {
    width: "100%",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#FF3B30",
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  deleteButtonText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#FF3B30",
  },

  // — Delete confirmation card —
  deleteCard: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#BDBDBD",
  },
  deleteCardTitle: {
    fontFamily: "InterBold",
    fontSize: 15,
    color: "#1A2233",
    marginBottom: 6,
  },
  deleteCardSub: {
    fontFamily: "Inter",
    fontSize: 13,
    color: "#888",
    marginBottom: 14,
    lineHeight: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: "#BDBDBD",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: "Inter",
    fontSize: 13,
    color: "#1A2233",
    backgroundColor: "#f5f5f5",
    marginBottom: 14,
  },
  deleteActions: {
    flexDirection: "row",
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: "#f0f0f0",
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  cancelButtonText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#555",
  },
  confirmDeleteButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: "#FF3B30",
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  confirmDeleteText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#fff",
  },
});
