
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
}
