export interface TeamMatchBase {
    team_num: number;
    match_num: number;
    regional: string;
}

export interface TeamMatchPregame extends TeamMatchBase {
    auto_starting_position: number,
}

export interface TeamMatchAuto {
    team_num: number;
    match_num: number;
    regional: string;
    submitter_username: string;
    report_type: "match",
    auto_fuel_scored?: number;
    auto_fuel_passed?: number;
    auto_climb_level1?: boolean;
    auto_climb_fail?: boolean;
}

export interface TeamMatchTele {
    team_num: number;
    match_num: number;
    regional: string;
    tele_fuel_scored?: number;
    tele_fuel_passed?: number;
    tele_climb_level1?: boolean;
    tele_climb_level2?: boolean;
    tele_climb_level3?: boolean;
    tele_climb_fail1?: boolean;
    tele_climb_fail2?: boolean;
    tele_climb_fail3?: boolean;
}

export interface TeamMatchPostGame {
    team_number: number;
    match_number: number;
    regional: string;
    driver_rating?: number;
    match_comments?: string;
    was_disabled?: boolean;
    was_no_show?: boolean;
    played_defense?: boolean;
    had_malfunction?: boolean;
}

export interface TeamMatch extends TeamMatchBase {
    auto_starting_position?: number;
}

export interface TeamMatchResponse extends TeamMatchBase {
    id: number;
    team_number: number;
    match_number: number;
    regional_code: string;
    report_type: string;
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

export interface RobotPitData {
    vision?: string;
    drivetrain_type?: string;
    fuel_capacity?: boolean;
    gorund_intake?: boolean;
    outpost_intake?: boolean;
    climb_l1?: boolean;
    climb_l2?: boolean;
    climb_l3?: boolean;
    no_climb?: boolean;
    can_climb?: boolean;
    can_tench?: boolean;
    comments?: string;
}

export interface ClimbData {
    team_num: number;
    regional: string;
}

export interface SortFieldParams {
  team_number: number;
  nickname?: string;
  city?: string | null;
  state_prov?: string | null;
  country?: string | null;
  regional_code?: string;
  has_pit_data?: boolean;
  vision_system?: string | null;
  drivetrain_type?: string | null;
  fuel_capacity?: string | null;
  ground_intake?: boolean | null;
  outpost_intake?: boolean | null;
  can_climb_l1?: boolean | null;
  can_climb_l2?: boolean | null;
  can_climb_l3?: boolean | null;
  can_bump?: boolean | null;
  can_trench?: boolean | null;
  robot_photo_url?: string | null;
  pit_comments?: string | null;
  matches_scouted: number;
  avg_total_fuel_scored?: number;
  avg_total_fuel_passed?: number;
  avg_auto_fuel?: number;
  avg_tele_fuel?: number;
  auto_l1_accuracy?: number | null;
  tele_l1_accuracy?: number | null;
  tele_l2_accuracy?: number | null;
  tele_l3_accuracy?: number | null;
  avg_driver_rating?: number;
  last_updated?: string;
}

export interface RobotStats {
    team_num: number;
    total_fuel_scored: number;
    total_fuel_passed: number;
    auto_l1_accuracy: number;
    tele_l1_accuracy: number;
    tele_l2_accuracy: number;
    tele_l3_accuracy: number;
}