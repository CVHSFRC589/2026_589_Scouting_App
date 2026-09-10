import React, { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";

export interface ScoutingReport {
  submitter_username: string;
  submitted_at: string;
  report_type: string;
  team_number: number;
  regional_code: string;
  match_number: number;
  starting_position: string;
  auto_fuel_scored: number;
  auto_fuel_passed: number;
  auto_climb_level1: boolean;
  auto_climb_fail: boolean;
  tele_fuel_scored: number;
  tele_fuel_passed: number;
  tele_climb_level1: boolean;
  tele_climb_level2: boolean;
  tele_climb_level3: boolean;
  tele_climb_fail1: boolean;
  tele_climb_fail2: boolean;
  tele_climb_fail3: boolean;
  driver_rating: number;
  was_disabled: boolean;
  was_no_show: boolean;
  played_defense: boolean;
  had_malfunction: boolean;
  match_comments: string;
  vision_system: string;
  drivetrain_type: string;
  fuel_capacity: string;
  ground_intake: boolean;
  outpost_intake: boolean;
  pit_climb_l1: boolean;
  pit_climb_l2: boolean;
  pit_climb_l3: boolean;
  pit_no_climb: boolean;
  can_bump: boolean;
  can_trench: boolean;
  pit_comments: string;
  robot_photo_url: string;
}

const createDefaultReport = (): ScoutingReport => ({
  submitter_username: "",
  submitted_at: "",
  report_type: "",
  team_number: 0,
  regional_code: "",
  match_number: 0,
  starting_position: "",
  auto_fuel_scored: 0,
  auto_fuel_passed: 0,
  auto_climb_level1: false,
  auto_climb_fail: false,
  tele_fuel_scored: 0,
  tele_fuel_passed: 0,
  tele_climb_level1: false,
  tele_climb_level2: false,
  tele_climb_level3: false,
  tele_climb_fail1: false,
  tele_climb_fail2: false,
  tele_climb_fail3: false,
  driver_rating: 0,
  was_disabled: false,
  was_no_show: false,
  played_defense: false,
  had_malfunction: false,
  match_comments: "",
  vision_system: "",
  drivetrain_type: "",
  fuel_capacity: "",
  ground_intake: false,
  outpost_intake: false,
  pit_climb_l1: false,
  pit_climb_l2: false,
  pit_climb_l3: false,
  pit_no_climb: false,
  can_bump: false,
  can_trench: false,
  pit_comments: "",
  robot_photo_url: "",
});

interface ScoutingReportContextValue {
  scoutingReport: ScoutingReport;
  setScoutingReport: React.Dispatch<React.SetStateAction<ScoutingReport>>;
  resetScoutingReport: () => void;
}

const ScoutingReportContext = createContext<ScoutingReportContextValue | undefined>(undefined);

export function ScoutingReportProvider({ children }: { children: ReactNode }) {
  const [scoutingReport, setScoutingReport] = useState<ScoutingReport>(createDefaultReport);
  const resetScoutingReport = useCallback(() => setScoutingReport(createDefaultReport()), []);
  const value = useMemo(
    () => ({ scoutingReport, setScoutingReport, resetScoutingReport }),
    [scoutingReport, resetScoutingReport],
  );

  return <ScoutingReportContext.Provider value={value}>{children}</ScoutingReportContext.Provider>;
}

export function useScoutingReport() {
  const context = useContext(ScoutingReportContext);
  if (!context) {
    throw new Error("useScoutingReport must be used within a ScoutingReportProvider");
  }
  return context;
}
