import { constants } from 'node:http2';
import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface ScoutingReport {
  submitter_username: string;
  submitted_at: string; // ISO string for timestamptz
  report_type: string;
  team_number: number;
  regional_code: string;
  match_number: number;
  alliance: string;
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
  // Add more fields as needed
}

const defaultScoutingReport: ScoutingReport = {
  submitter_username: '',
  submitted_at: new Date().toISOString(),
  report_type: '',
  team_number: 0,
  regional_code: '',
  match_number: 0,
  alliance: 'Blue',
  starting_position: '',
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
  match_comments: '',
  vision_system: '',
  drivetrain_type: '',
  fuel_capacity: '',
  ground_intake: false,
  outpost_intake: false,
  pit_climb_l1: false,
  pit_climb_l2: false,
  pit_climb_l3: false,
  pit_no_climb: false,
  can_bump: false,
  can_trench: false,
  pit_comments: '',
  robot_photo_url: '',
  // Add more fields as needed
};

const defaultReport: ScoutingReport = {
  submitter_username: '',
  submitted_at: '',
  report_type: '',
  team_number: 0,
  regional_code: '',
  match_number: 0,
  alliance: 'Blue',
  starting_position: '',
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
  match_comments: '',
  vision_system: '',
  drivetrain_type: '',
  fuel_capacity: '',
  ground_intake: false,
  outpost_intake: false,
  pit_climb_l1: false,
  pit_climb_l2: false,
  pit_climb_l3: false,
  pit_no_climb: false,
  can_bump: false,
  can_trench: false,
  pit_comments: '',
  robot_photo_url: '',
};

interface ScoutingreportContextType {
  scoutingreport: ScoutingReport;
  setScoutingReport: React.Dispatch<React.SetStateAction<ScoutingReport>>;
  resetScoutingReport: () => void;
}

export const ScoutingReportProvider = ({ children }: { children: ReactNode }) => {
  const [scoutingReport, setScoutingReport] = useState<ScoutingReport>
  (defaultReport);

  const resetScoutingReport = () => {
    setScoutingReport(defaultReport);
  };

  return (
    <ScoutingReportContext.Provider value={{
      scoutingReport,
      setScoutingReport,
      resetScoutingReport,
    }}>
      {children}
    </ScoutingReportContext.Provider>
  );
};

const ScoutingReportContext = createContext<{
  scoutingReport: ScoutingReport;
  setScoutingReport: React.Dispatch<React.SetStateAction<ScoutingReport>>;
  resetScoutingReport: () => void;
}>({
  scoutingReport: defaultScoutingReport,
  setScoutingReport: () => {},
  resetScoutingReport: () => {},
});

export const useScoutingReport = () => useContext(ScoutingReportContext);


//なぜか同じやつがある　一応残しておく
// export const ScoutingReportProvider = ({ children }: { children: ReactNode }) => {
//   const [scoutingReport, setScoutingReport] = useState<ScoutingReport>(defaultScoutingReport);
//   return (
//     <ScoutingReportContext.Provider value={{ scoutingReport, setScoutingReport }}>
//       {children}
//     </ScoutingReportContext.Provider>
//   );
// };

