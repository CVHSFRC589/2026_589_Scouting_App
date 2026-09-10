import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Image,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";

interface MatchReport {
  id: string;
  submitter_username: string;
  submitter_team_number: number | null;
  match_number: number;
  team_number: number;
  auto_fuel: number;
  tele_fuel: number;
}

interface MatchReportsModalProps {
  visible: boolean;
  onClose: () => void;
  regionalCode: string;
}

const PAGE_SIZE = 13;

export default function MatchReportsModal({
  visible,
  onClose,
  regionalCode,
}: MatchReportsModalProps) {
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);

  const [allReports, setAllReports] = useState<MatchReport[]>([]);
  const [filters, setFilters] = useState({ submitter: "", scouterTeam: "", match: "", robot: "" });
  const [pageInputVisible, setPageInputVisible] = useState(false);
  const [pageInputValue, setPageInputValue] = useState("");
  const [pendingDelete, setPendingDelete] = useState<MatchReport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const loadRequestId = useRef(0);

  const filteredReports = useMemo(() => allReports.filter((r) => {
    if (filters.submitter && !r.submitter_username.toLowerCase().includes(filters.submitter.toLowerCase())) return false;
    if (filters.scouterTeam && !String(r.submitter_team_number ?? "").includes(filters.scouterTeam)) return false;
    if (filters.match && String(r.match_number) !== filters.match) return false;
    if (filters.robot && String(r.team_number) !== filters.robot) return false;
    return true;
  }), [allReports, filters]);

  const totalPages = Math.ceil(filteredReports.length / PAGE_SIZE);
  const pagedReports = filteredReports.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const loadReports = useCallback(async () => {
  const requestId = ++loadRequestId.current;
  setLoading(true);
  setLoadError(null);
  try {
    const [{ data, error }, { data: profiles, error: profilesError }] = await Promise.all([
      supabase
        .from("match_reports")
        .select(
          "id, submitter_username, match_number, team_number, auto_fuel_scored, auto_fuel_passed, tele_fuel_scored, tele_fuel_passed"
        )
        .eq("regional_code", regionalCode)
        .order("match_number", { ascending: true }),
      supabase.from("profiles").select("id, username, team_number"),
    ]);

    if (error) throw error;
    if (profilesError) throw profilesError;

    const profileMap: Record<string, number | null> = {};
    for (const p of profiles ?? []) {
      if (p.username) profileMap[p.username.toLowerCase().trim()] = p.team_number ?? null;
    }

    const mapped: MatchReport[] = (data ?? []).map((r: any) => ({
      id: r.id,
      submitter_username: r.submitter_username || "Unknown",
      submitter_team_number: profileMap[r.submitter_username?.toLowerCase().trim()] ?? null,
      match_number: r.match_number,
      team_number: r.team_number,
      auto_fuel: (r.auto_fuel_scored ?? 0) + (r.auto_fuel_passed ?? 0),
      tele_fuel: (r.tele_fuel_scored ?? 0) + (r.tele_fuel_passed ?? 0),
    }));

    if (requestId === loadRequestId.current) setAllReports(mapped);
  } catch (err) {
    console.error("Failed to load match reports:", err);
    if (requestId === loadRequestId.current) {
      setAllReports([]);
      setLoadError("Unable to load match reports. Check your connection and try again.");
    }
  } finally {
    if (requestId === loadRequestId.current) setLoading(false);
  }
}, [regionalCode]);

  useEffect(() => {
  if (visible) {
    setPage(0);
    setAllReports([]);
    setFilters({ submitter: "", scouterTeam: "", match: "", robot: "" });
    void loadReports();
  } else {
    loadRequestId.current += 1;
  }
  return () => {
    loadRequestId.current += 1;
  };
}, [visible, regionalCode, loadReports]);

const deleteReport = async (id: string) => {
  if (deletingId) return;
  setDeletingId(id);
  setLoadError(null);
  const { error } = await supabase
  .from("scouting_reports")
  .delete()
  .eq("id", id)
  .eq("report_type", "match");
  if (error) {
    console.error("Failed to delete report:", error);
    setLoadError("Unable to delete that report. Please try again.");
  } else {
    setAllReports((prev) => prev.filter((r) => r.id !== id));
  }
  setDeletingId(null);
};

useEffect(() => {
  setPage(0);
}, [filters]);

useEffect(() => {
  setPage((current) => Math.min(current, Math.max(totalPages - 1, 0)));
}, [totalPages]);

const handlePageChange = (newPage: number) => {
  setPage(Math.max(0, Math.min(newPage, Math.max(totalPages - 1, 0))));
};

  return (
    <Modal
      accessibilityViewIsModal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaProvider style={styles.container}>
        <View style={styles.header}>
        <Text style={styles.title}>Match Reports</Text>
        <TouchableOpacity accessibilityLabel="Close match reports" accessibilityRole="button" onPress={onClose}>
          <Text style={styles.closeBtn}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Filter row */}
      <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "#fafafa", borderBottomWidth: 1, borderBottomColor: "#E0E0E0" }}>
        {[
          { key: "submitter", placeholder: "Submitter" },
          { key: "scouterTeam", placeholder: "Team" },
          { key: "match", placeholder: "Match" },
          { key: "robot", placeholder: "Robot" },
        ].map(({ key, placeholder }) => (
          <TextInput
            key={key}
            style={{ flex: 1, borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 6, paddingHorizontal: 6, height: 32, fontFamily: "Inter", fontSize: 11, backgroundColor: "#fff" }}
            placeholder={placeholder}
            placeholderTextColor="#BDBDBD"
            value={filters[key as keyof typeof filters]}
            onChangeText={(v) => setFilters((f) => ({ ...f, [key]: v }))}
            keyboardType={key === "submitter" ? "default" : "numeric"}
          />
        ))}
      </View>

      {loadError && <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>}

      <View style={styles.columnHeader}>
        <Text style={[styles.colText, { flex: 1.2 }]}>Submitter</Text>
        <Text style={[styles.colText, { flex: 0.7 }]}>Team</Text>
        <Text style={[styles.colText, { flex: 0.7 }]}>Match</Text>
        <Text style={[styles.colText, { flex: 0.8 }]}>Robot</Text>
        <Text style={[styles.colText, { flex: 1.2 }]}>Auto / Tele</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#0071BC" style={{ marginTop: 40 }} />
      ) : filteredReports.length === 0 ? (
        <Text style={styles.empty}>No reports found.</Text>
      ) : (
        <FlatList
          data={pagedReports}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={[styles.cell, { flex: 1.2 }]} numberOfLines={1}>{item.submitter_username}</Text>
          <Text style={[styles.cell, { flex: 0.7 }]}>{item.submitter_team_number ?? "—"}</Text>
          <Text style={[styles.cell, { flex: 0.7 }]}>{item.match_number}</Text>
          <Text style={[styles.cell, { flex: 0.8 }]}>{item.team_number}</Text>
          <View style={{ flex: 1.2 }}>
            <Text style={styles.fuelText}>A: {item.auto_fuel}</Text>
            <Text style={styles.fuelText}>T: {item.tele_fuel}</Text>
          </View>
          <TouchableOpacity
            accessibilityLabel={`Delete Team ${item.team_number}, Match ${item.match_number} report`}
            accessibilityRole="button"
            onPress={() => setPendingDelete(item)}
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: "#0071BC",
              alignItems: "center",
              justifyContent: "center",
              marginLeft: "auto",
              marginRight: '2%',
            }}
          >
            <Image
              source={require("@/assets/images/trash.png")}
              style={{ width: 16, height: 16 , }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </View>
      )}
        />
      )}

      <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={50}
        >
  {totalPages > 1 && (
    <View style={styles.pagination}>
      <TouchableOpacity
        style={[styles.pageBtn, page === 0 && styles.pageBtnDisabled]}
        onPress={() => handlePageChange(page - 1)}
        disabled={page === 0}
      >
        <Text style={styles.pageBtnText}>← Prev</Text>
      </TouchableOpacity>

      {pageInputVisible ? (
        <TextInput
          style={{ fontFamily: "InterBold", fontSize: 14, borderBottomWidth: 1, borderColor: "#0071BC", minWidth: 40, textAlign: "center" }}
          keyboardType="numeric"
          autoFocus
          value={pageInputValue}
          onChangeText={setPageInputValue}
          onBlur={() => {
            const p = parseInt(pageInputValue) - 1;
            if (!isNaN(p) && p >= 0 && p < totalPages) handlePageChange(p);
            setPageInputVisible(false);
            setPageInputValue("");
          }}
          onSubmitEditing={() => {
            const p = parseInt(pageInputValue) - 1;
            if (!isNaN(p) && p >= 0 && p < totalPages) handlePageChange(p);
            setPageInputVisible(false);
            setPageInputValue("");
          }}
        />
      ) : (
        <TouchableOpacity onPress={() => { setPageInputVisible(true); setPageInputValue(String(page + 1)); }}>
          <Text style={styles.pageIndicator}>{page + 1} / {totalPages}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.pageBtn, page >= totalPages - 1 && styles.pageBtnDisabled]}
        onPress={() => handlePageChange(page + 1)}
        disabled={page >= totalPages - 1}
      >
        <Text style={styles.pageBtnText}>Next →</Text>
      </TouchableOpacity>
    </View>
  )}
</KeyboardAvoidingView>
<Modal
  accessibilityViewIsModal
  visible={pendingDelete !== null}
  transparent
  animationType="fade"
  onRequestClose={() => setPendingDelete(null)}
>
  <View style={{
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  }}>
    <View style={{
      backgroundColor: "#fff",
      borderRadius: 12,
      padding: 24,
      width: "100%",
    }}>
      <Text style={{ fontFamily: "InterBold", fontSize: 16, color: "#000", marginBottom: 8 }}>
        Delete Report
      </Text>
      <Text style={{ fontFamily: "InterBold", fontSize: 14, color: "#BDBDBD", marginBottom: '5%', }}>
        Are you sure you want to delete robot{" "}
        <Text style={{ color: "#000" }}>
          {pendingDelete?.team_number}
        </Text>{" "}
        match{" "}
        <Text style={{color: "#000" }}>
          {pendingDelete?.match_number}
        </Text>{" "}
        scouted by{" "}
        <Text style={{ color: "#000" }}>
          {pendingDelete?.submitter_username}
        </Text>
        ?
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <TouchableOpacity
          onPress={() => setPendingDelete(null)}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: "#BDBDBD",
            alignItems: "center",
          }}
        >
          <Text style={{ fontFamily: "InterBold", fontSize: 14, color: "#BDBDBD" }}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={async () => {
            if (pendingDelete) {
              await deleteReport(pendingDelete.id);
              setPendingDelete(null);
            }
          }}
          disabled={deletingId !== null}
          style={{
            flex: 1,
            paddingVertical: 12,
            borderRadius: 8,
            backgroundColor: "#BF1414",
            alignItems: "center",
          }}
        >
          {deletingId ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={{ fontFamily: "InterBold", fontSize: 14, color: "#fff" }}>Delete</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  </View>
</Modal>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    marginTop: '10%',
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  title: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#000",
  },
  closeBtn: {
    fontFamily: "InterBold",
    fontSize: 18,
    color: "#949494",
  },
  columnHeader: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#f5f5f5",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  colText: {
    fontFamily: "InterBold",
    fontSize: 11,
    color: "#949494",
    textTransform: "uppercase",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  cell: {
    fontFamily: "Inter",
    fontSize: 13,
    color: "#000",
    marginLeft: '3%',
  },
  fuelText: {
    fontFamily: "Inter",
    fontSize: 11,
    color: "#000",
    marginLeft: '18%'
  },
  separator: {
    height: 1,
    backgroundColor: "#F0F0F0",
  },
  empty: {
    fontFamily: "Inter",
    fontSize: 14,
    color: "#949494",
    textAlign: "center",
    marginTop: 40,
  },
  error: {
    color: "#BF1414",
    fontFamily: "InterBold",
    fontSize: 13,
    paddingHorizontal: 16,
    paddingVertical: 8,
    textAlign: "center",
  },
  pagination: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  pageBtn: {
    backgroundColor: "#0071BC",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  pageBtnDisabled: {
    backgroundColor: "#BDBDBD",
  },
  pageBtnText: {
    fontFamily: "InterBold",
    fontSize: 13,
    color: "#fff",
  },
  pageIndicator: {
    fontFamily: "InterBold",
    fontSize: 14,
    color: "#000",
  },
});
