/**
 * Shape of a row in the `scouting_reports` table.
 *
 * Match-only and pit-only columns are nullable in Supabase. `alliance` is
 * intentionally absent because it is not a database column.
 */
export interface ScoutingReport {
  id?: number;
  submitter_username: string;
  submitted_id?: string | null;
  submitted_at: string | null;
  report_type: 'match' | 'pit';
  team_number: number;
  regional_code: string;

  match_number?: number | null;
  starting_position?: string | null;
  auto_fuel_scored?: number | null;
  auto_fuel_passed?: number | null;
  auto_climb_level1?: boolean | null;
  auto_climb_fail?: boolean | null;
  tele_fuel_scored?: number | null;
  tele_fuel_passed?: number | null;
  tele_climb_level1?: boolean | null;
  tele_climb_level2?: boolean | null;
  tele_climb_level3?: boolean | null;
  tele_climb_fail1?: boolean | null;
  tele_climb_fail2?: boolean | null;
  tele_climb_fail3?: boolean | null;
  driver_rating?: number | null;
  was_disabled?: boolean | null;
  was_no_show?: boolean | null;
  played_defense?: boolean | null;
  had_malfunction?: boolean | null;
  match_comments?: string | null;

  vision_system?: string | null;
  drivetrain_type?: string | null;
  fuel_capacity?: string | null;
  shooter_type?: string | null;
  ground_intake?: boolean | null;
  outpost_intake?: boolean | null;
  pit_climb_l1?: boolean | null;
  pit_climb_l2?: boolean | null;
  pit_climb_l3?: boolean | null;
  pit_no_climb?: boolean | null;
  can_bump?: boolean | null;
  can_trench?: boolean | null;
  pit_comments?: string | null;
  robot_photo_url?: string | null;
}
