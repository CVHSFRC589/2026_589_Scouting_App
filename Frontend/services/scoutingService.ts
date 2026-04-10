import { supabase } from '../lib/supabase';

export interface MatchScoutingReport
{
    //Required
    submitter_username: string;
    submitted_id?: string;
    report_type: 'match';
    team_number: number;
    regional_code: string;
    match_number: number;

    //optional - auto
    starting_position?: string;
    auto_fuel_scored?: number;
    auto_fuel_passed?: number;
    auto_climb_level1?: boolean;
    auto_climb_fail?: boolean;

    //optional- tele
    tele_fuel_scored?: number;
    tele_fuel_passed?: number;
    tele_climb_level1?: boolean;
    tele_climb_level2?: boolean;
    tele_climb_level3?: boolean;
    tele_climb_fail1?: boolean;
    tele_climb_fail2?: boolean;
    tele_climb_fail3?: boolean;

    //optional - post game
    driver_rating?: number;
    was_disabled?: boolean;
    was_no_show?: boolean;
    played_defense?: boolean;
    had_malfunction?: boolean;
    match_comments?: string;
}

//resposne if successful
export interface SubmissionReceipt
{
    id: number;
    submitted_at: string;
    team_number: number;
    match_number: number;
    regional_code: string;
}

/**
 * Submit a match scouting report to Supabase
 *
 * @param report - The complete scouting report data
 * @returns The submission receipt with database ID and timestamp
 * @throws Error if submission fails
 */
export async function submitMatchReport(
    report: MatchScoutingReport
): Promise<SubmissionReceipt> {

    if(!report.team_number)
        throw new Error('Team number is required');
    if(!report.match_number)
        throw new Error('Match number is required');
    if(!report.regional_code)
        throw new Error('Regional code is required');
    if(!report.submitter_username)
        throw new Error('Submitter username is required');

    const { data: { user } } = await supabase.auth.getUser();
    if(!user) {
        throw new Error('Not authenicated. Please log in again.');
    }

    //send to supabase
    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
                ...report,
                report_type: 'match',
                submitted_at: new Date().toISOString(),
                submitted_id: user.id,
            })
        .select('id, submitted_at, team_number, match_number, regional_code')
        .single();

    if(error)
    {
        console.error('Supabase insert error:', error);
        throw new Error(`Failed to submit report: ${error.message}`);
    }

    return {
        id: data.id,
        submitted_at: data.submitted_at,
        team_number: data.team_number,
        match_number: data.match_number,
        regional_code: data.regional_code,
    };
}

/**
 * Update a pit scouting report in Supabase
 *
 * @param reportId - The ID of the pit report to update
 * @param updates - The fields to update
 * @returns The updated report data
 * @throws Error if update fails
 */
export async function updatePitReport(
    reportId: number,
    updates: Partial<{
        fuel_capacity: string;
        drivetrain_type: string;
        vision_system: string;
        shooter_type: string;
        ground_intake: boolean;
        outpost_intake: boolean;
        pit_climb_l1: boolean;
        pit_climb_l2: boolean;
        pit_climb_l3: boolean;
        pit_no_climb: boolean;
        can_bump: boolean;
        can_trench: boolean;
        robot_photo_url: string;
    }>
): Promise<any> {
    if (!reportId) {
        throw new Error('Report ID is required');
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        throw new Error('Not authenticated. Please log in again.');
    }

    // Update the pit_reports table
    const { data, error } = await supabase
        .from('pit_reports')
        .update(updates)
        .eq('id', reportId)
        .select('*')
        .single();

    if (error) {
        console.error('Supabase update error:', error);
        throw new Error(`Failed to update report: ${error.message}`);
    }

    return data;
}

