import { supabase } from "../connect";

/**
 * The Blue Alliance API types
 */
interface TBAMatchAlliances {
  red: {
    team_keys: string[]; // e.g., ["frc589", "frc254", "frc1678"]
  };
  blue: {
    team_keys: string[]; // e.g., ["frc1323", "frc2056", "frc971"]
  };
}

interface TBAMatch {
  key: string; // e.g., "2026txda_qm1"
  match_number: number;
  alliances: TBAMatchAlliances;
}

/**
 * Match Reports and Aggregated Match Interfaces
 * 
 * A match consists of 6 match reports:
 * - 3 reports from the red alliance
 * - 3 reports from the blue alliance
 */

// Individual match report from the database
export interface MatchReport {
  id: number;
  submitter_username: string;
  submitted_at: string; // timestamptz
  report_type: string; // 'pit' or 'match'
  alliance: 'red' | 'blue'; // Which alliance the team is on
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
}

// Team statistics aggregated from a single report
export interface TeamMatchStats {
  team_number: number;
  starting_position: string;
  
  // Auto period
  auto_fuel_scored: number;
  auto_fuel_passed: number;
  auto_climb_level1: boolean;
  auto_climb_fail: boolean;
  
  // Teleop period
  tele_fuel_scored: number;
  tele_fuel_passed: number;
  tele_climb_level1: boolean;
  tele_climb_level2: boolean;
  tele_climb_level3: boolean;
  tele_climb_fail1: boolean;
  tele_climb_fail2: boolean;
  tele_climb_fail3: boolean;
  
  // Performance metrics
  driver_rating: number;
  was_disabled: boolean;
  was_no_show: boolean;
  played_defense: boolean;
  had_malfunction: boolean;
  
  // Comments
  match_comments: string;
}

// Alliance statistics (aggregating 3 team reports)
export interface AllianceStats {
  alliance_color: 'red' | 'blue';
  teams: TeamMatchStats[];
  
  // Aggregated auto stats
  total_auto_fuel_scored: number;
  total_auto_fuel_passed: number;
  auto_climb_level1_count: number;
  auto_climb_fail_count: number;
  
  // Aggregated teleop stats
  total_tele_fuel_scored: number;
  total_tele_fuel_passed: number;
  tele_climb_level1_count: number;
  tele_climb_level2_count: number;
  tele_climb_level3_count: number;
  tele_climb_fail_total: number;
  
  // Performance aggregates
  average_driver_rating: number;
  disabled_count: number;
  no_show_count: number;
  defense_count: number;
  malfunction_count: number;
}

// Complete match with both alliances
export interface Match {
  match_number: number;
  regional_code: string;
  
  // Raw reports
  red_alliance_reports: MatchReport[];
  blue_alliance_reports: MatchReport[];
  
  // Aggregated alliance stats
  red_alliance: AllianceStats;
  blue_alliance: AllianceStats;
  
  // Match metadata
  total_reports: number; // Should be 6 for a complete match
  is_complete: boolean; // True if all 6 reports are present
  submitted_at: string; // Latest submission time
}

// Utility type for partial match data during aggregation
export interface PartialMatch {
  match_number: number;
  regional_code: string;
  reports: MatchReport[];
}

/**
 * Helper function to aggregate team stats from a match report
 */
export function teamStatsFromReport(report: MatchReport): TeamMatchStats {
  return {
    team_number: report.team_number,
    starting_position: report.starting_position,
    auto_fuel_scored: report.auto_fuel_scored,
    auto_fuel_passed: report.auto_fuel_passed,
    auto_climb_level1: report.auto_climb_level1,
    auto_climb_fail: report.auto_climb_fail,
    tele_fuel_scored: report.tele_fuel_scored,
    tele_fuel_passed: report.tele_fuel_passed,
    tele_climb_level1: report.tele_climb_level1,
    tele_climb_level2: report.tele_climb_level2,
    tele_climb_level3: report.tele_climb_level3,
    tele_climb_fail1: report.tele_climb_fail1,
    tele_climb_fail2: report.tele_climb_fail2,
    tele_climb_fail3: report.tele_climb_fail3,
    driver_rating: report.driver_rating,
    was_disabled: report.was_disabled,
    was_no_show: report.was_no_show,
    played_defense: report.played_defense,
    had_malfunction: report.had_malfunction,
    match_comments: report.match_comments,
  };
}

/**
 * Helper function to aggregate alliance stats from team reports
 */
export function aggregateAllianceStats(
  reports: MatchReport[],
  allianceColor: 'red' | 'blue'
): AllianceStats {
  const teams = reports.map(teamStatsFromReport);
  
  return {
    alliance_color: allianceColor,
    teams,
    
    total_auto_fuel_scored: reports.reduce((sum, r) => sum + r.auto_fuel_scored, 0),
    total_auto_fuel_passed: reports.reduce((sum, r) => sum + r.auto_fuel_passed, 0),
    auto_climb_level1_count: reports.filter(r => r.auto_climb_level1).length,
    auto_climb_fail_count: reports.filter(r => r.auto_climb_fail).length,
    
    total_tele_fuel_scored: reports.reduce((sum, r) => sum + r.tele_fuel_scored, 0),
    total_tele_fuel_passed: reports.reduce((sum, r) => sum + r.tele_fuel_passed, 0),
    tele_climb_level1_count: reports.filter(r => r.tele_climb_level1).length,
    tele_climb_level2_count: reports.filter(r => r.tele_climb_level2).length,
    tele_climb_level3_count: reports.filter(r => r.tele_climb_level3).length,
    tele_climb_fail_total: 
      reports.filter(r => r.tele_climb_fail1).length +
      reports.filter(r => r.tele_climb_fail2).length +
      reports.filter(r => r.tele_climb_fail3).length,
    
    average_driver_rating: reports.reduce((sum, r) => sum + r.driver_rating, 0) / reports.length,
    disabled_count: reports.filter(r => r.was_disabled).length,
    no_show_count: reports.filter(r => r.was_no_show).length,
    defense_count: reports.filter(r => r.played_defense).length,
    malfunction_count: reports.filter(r => r.had_malfunction).length,
  };
}

/**
 * Helper function to create a complete Match from reports
 * Assumes reports are already separated by alliance
 */
export function createMatch(
  matchNumber: number,
  regionalCode: string,
  redReports: MatchReport[],
  blueReports: MatchReport[]
): Match {
  const allReports = [...redReports, ...blueReports];
  const latestSubmission = allReports.reduce((latest, report) => {
    return new Date(report.submitted_at) > new Date(latest) ? report.submitted_at : latest;
  }, allReports[0]?.submitted_at || new Date().toISOString());
  
  return {
    match_number: matchNumber,
    regional_code: regionalCode,
    red_alliance_reports: redReports,
    blue_alliance_reports: blueReports,
    red_alliance: aggregateAllianceStats(redReports, 'red'),
    blue_alliance: aggregateAllianceStats(blueReports, 'blue'),
    total_reports: allReports.length,
    is_complete: allReports.length === 6,
    submitted_at: latestSubmission,
  };
}

/**
 * Fetch match alliance data from The Blue Alliance API
 * Returns which teams are on red vs blue alliance
 */
async function getTBAMatchAlliances(eventCode: string, matchNumber: number): Promise<TBAMatchAlliances | null> {
    try {
        // TBA match key format: {year}{event}_qm{match_number}
        // e.g., "2026txda_qm5" for qualification match 5 at Texas Dallas
        const matchKey = `${eventCode}_qm${matchNumber}`;
        
        const res = await fetch(`https://www.thebluealliance.com/api/v3/match/${matchKey}`, {
            headers: {
                'X-TBA-Auth-Key': process.env.BLUE_ALLIANCE_KEY || ''
            }
        });

        if (!res.ok) {
            console.error(`TBA API error: ${res.status} for match ${matchKey}`);
            return null;
        }

        const data = await res.json() as TBAMatch;
        return data.alliances;
    } catch (error) {
        console.error('Error fetching TBA match data:', error);
        return null;
    }
}

/**
 * Helper to extract team number from TBA team key
 * e.g., "frc589" -> 589
 */
function extractTeamNumber(teamKey: string): number {
    return parseInt(teamKey.replace('frc', ''));
}


/**
 * Fetch all match reports for a specific match and aggregate into Match object
 * Uses The Blue Alliance API to determine which teams are on which alliance
 */
export async function getMatchData(regionalCode: string, matchNumber: number): Promise<Match | null> {
    // Fetch match reports from database
    const { data, error } = await supabase
        .from('scouting_reports')
        .select('*')
        .eq('regional_code', regionalCode)
        .eq('match_number', matchNumber)
        .eq('report_type', 'match');

    if (error) {
        throw error;
    }

    if (!data || data.length === 0) {
        return null;
    }

    const reports: MatchReport[] = data as MatchReport[];

    // Fetch alliance information from The Blue Alliance
    const alliances = await getTBAMatchAlliances(regionalCode, matchNumber);
    
    if (!alliances) {
        throw new Error(`Could not fetch alliance data from TBA for match ${matchNumber} at ${regionalCode}`);
    }

    // Extract team numbers from TBA alliance data
    const redTeamNumbers = alliances.red.team_keys.map(extractTeamNumber);
    const blueTeamNumbers = alliances.blue.team_keys.map(extractTeamNumber);


    const redReports = reports.filter(report => redTeamNumbers.includes(report.team_number));
    const blueReports = reports.filter(report => blueTeamNumbers.includes(report.team_number));
    
    return createMatch(matchNumber, regionalCode, redReports, blueReports);
}

expo