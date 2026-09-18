import type { User } from '@supabase/supabase-js';

import { supabase } from '../lib/supabase';

export interface MatchScoutingReport {
    /** Retained for caller compatibility; the service derives it from auth. */
    submitter_username: string;
    /** The service always replaces this with the authenticated user's ID. */
    submitted_id?: string;
    report_type: 'match';
    team_number: number;
    regional_code: string;
    match_number: number;

    starting_position?: string;
    auto_fuel_scored?: number;
    auto_fuel_passed?: number;
    auto_climb_level1?: boolean;
    auto_climb_fail?: boolean;

    tele_fuel_scored?: number;
    tele_fuel_passed?: number;
    tele_climb_level1?: boolean;
    tele_climb_level2?: boolean;
    tele_climb_level3?: boolean;
    tele_climb_fail1?: boolean;
    tele_climb_fail2?: boolean;
    tele_climb_fail3?: boolean;

    driver_rating?: number;
    was_disabled?: boolean;
    was_no_show?: boolean;
    played_defense?: boolean;
    had_malfunction?: boolean;
    match_comments?: string;
}

export interface SubmissionReceipt {
    id: number;
    submitted_at: string;
    team_number: number;
    match_number: number;
    regional_code: string;
}

export interface PitReportUpdates {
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
    pit_comments: string;
    robot_photo_url: string;
}

export interface PitScoutingReport extends PitReportUpdates {
    report_type: 'pit';
    team_number: number;
    regional_code: string;
}

export interface PitSubmissionReceipt {
    id: number;
    submitted_at: string;
    team_number: number;
    regional_code: string;
}

export type PitReportRecord = Partial<PitReportUpdates> & {
    id: number;
    [key: string]: unknown;
};

const MATCH_COUNT_FIELDS = [
    'auto_fuel_scored',
    'auto_fuel_passed',
    'tele_fuel_scored',
    'tele_fuel_passed',
] as const;

const MATCH_BOOLEAN_FIELDS = [
    'auto_climb_level1',
    'auto_climb_fail',
    'tele_climb_level1',
    'tele_climb_level2',
    'tele_climb_level3',
    'tele_climb_fail1',
    'tele_climb_fail2',
    'tele_climb_fail3',
    'was_disabled',
    'was_no_show',
    'played_defense',
    'had_malfunction',
] as const;

const PIT_STRING_FIELDS = new Set<keyof PitReportUpdates>([
    'fuel_capacity',
    'drivetrain_type',
    'vision_system',
    'shooter_type',
    'pit_comments',
    'robot_photo_url',
]);

const PIT_BOOLEAN_FIELDS = new Set<keyof PitReportUpdates>([
    'ground_intake',
    'outpost_intake',
    'pit_climb_l1',
    'pit_climb_l2',
    'pit_climb_l3',
    'pit_no_climb',
    'can_bump',
    'can_trench',
]);

function assertPositiveInteger(value: number, label: string): void {
    if (!Number.isInteger(value) || value <= 0) {
        throw new Error(`${label} must be a positive whole number`);
    }
}

function assertOptionalString(value: unknown, label: string): void {
    if (value !== undefined && typeof value !== 'string') {
        throw new Error(`${label} must be text`);
    }
}

function assertOptionalBoolean(value: unknown, label: string): void {
    if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(`${label} must be true or false`);
    }
}

async function requireAuthenticatedUser(): Promise<User> {
    const { data, error } = await supabase.auth.getUser();

    if (error) {
        throw new Error(`Could not verify authentication: ${error.message}`);
    }
    if (!data.user) {
        throw new Error('Not authenticated. Please log in again.');
    }

    return data.user;
}

async function getCanonicalUsername(user: User): Promise<string> {
    const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .maybeSingle();

    if (error) {
        // A profile lookup failure should not discard a completed scouting form.
        console.warn('Could not load the submitter profile:', error.message);
    }

    const profileUsername = typeof data?.username === 'string'
        ? data.username.trim()
        : '';
    const metadataUsername = typeof user.user_metadata?.username === 'string'
        ? user.user_metadata.username.trim()
        : '';
    const emailUsername = user.email?.split('@')[0]?.trim() ?? '';
    const username = profileUsername || metadataUsername || emailUsername;

    if (!username) {
        throw new Error('Could not determine the authenticated username.');
    }

    return username;
}

/** Return a display name tied to the current authenticated session. */
export async function getAuthenticatedUsername(): Promise<string> {
    const user = await requireAuthenticatedUser();
    return getCanonicalUsername(user);
}

/**
 * Submit a match scouting report to Supabase.
 *
 * Runtime validation and an explicit field list prevent malformed or extra
 * object properties from being forwarded to the database.
 */
export async function submitMatchReport(
    report: MatchScoutingReport,
): Promise<SubmissionReceipt> {
    if (!report || typeof report !== 'object') {
        throw new Error('A scouting report is required');
    }

    assertPositiveInteger(report.team_number, 'Team number');
    assertPositiveInteger(report.match_number, 'Match number');

    const regionalCode = typeof report.regional_code === 'string'
        ? report.regional_code.trim()
        : '';
    if (!regionalCode) throw new Error('Regional code is required');

    for (const field of MATCH_COUNT_FIELDS) {
        const value = report[field];
        if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
            throw new Error(`${field} must be a non-negative whole number`);
        }
    }

    if (
        report.driver_rating !== undefined &&
        (!Number.isInteger(report.driver_rating) ||
            report.driver_rating < 1 ||
            report.driver_rating > 5)
    ) {
        throw new Error('Driver rating must be a whole number from 1 to 5');
    }

    assertOptionalString(report.starting_position, 'Starting position');
    assertOptionalString(report.match_comments, 'Match comments');
    for (const field of MATCH_BOOLEAN_FIELDS) {
        assertOptionalBoolean(report[field], field);
    }

    const user = await requireAuthenticatedUser();
    const submitterUsername = await getCanonicalUsername(user);

    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            report_type: 'match',
            team_number: report.team_number,
            regional_code: regionalCode,
            match_number: report.match_number,
            submitter_username: submitterUsername,
            submitted_id: user.id,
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
        })
        .select('id, submitted_at, team_number, match_number, regional_code')
        .single();

    if (error) {
        console.error('Supabase insert error:', error.message);
        throw new Error(`Failed to submit report: ${error.message}`);
    }
    if (!data) {
        throw new Error('Failed to submit report: the database returned no receipt');
    }

    return {
        id: data.id,
        submitted_at: data.submitted_at,
        team_number: data.team_number,
        match_number: data.match_number,
        regional_code: data.regional_code,
    };
}

/** Submit a pit report using identity derived from the authenticated session. */
export async function submitPitReport(
    report: PitScoutingReport,
): Promise<PitSubmissionReceipt> {
    if (!report || typeof report !== 'object') {
        throw new Error('A pit scouting report is required');
    }

    assertPositiveInteger(report.team_number, 'Team number');

    const regionalCode = typeof report.regional_code === 'string'
        ? report.regional_code.trim()
        : '';
    if (!regionalCode) throw new Error('Regional code is required');

    for (const field of PIT_STRING_FIELDS) {
        if (typeof report[field] !== 'string') {
            throw new Error(`${field} must be text`);
        }
    }
    for (const field of PIT_BOOLEAN_FIELDS) {
        if (typeof report[field] !== 'boolean') {
            throw new Error(`${field} must be true or false`);
        }
    }

    const user = await requireAuthenticatedUser();
    const submitterUsername = await getCanonicalUsername(user);

    const { data, error } = await supabase
        .from('scouting_reports')
        .insert({
            report_type: 'pit',
            team_number: report.team_number,
            regional_code: regionalCode,
            submitter_username: submitterUsername,
            submitted_id: user.id,
            fuel_capacity: report.fuel_capacity,
            drivetrain_type: report.drivetrain_type,
            vision_system: report.vision_system,
            shooter_type: report.shooter_type,
            ground_intake: report.ground_intake,
            outpost_intake: report.outpost_intake,
            pit_climb_l1: report.pit_climb_l1,
            pit_climb_l2: report.pit_climb_l2,
            pit_climb_l3: report.pit_climb_l3,
            pit_no_climb: report.pit_no_climb,
            can_bump: report.can_bump,
            can_trench: report.can_trench,
            pit_comments: report.pit_comments,
            robot_photo_url: report.robot_photo_url,
        })
        .select('id, submitted_at, team_number, regional_code')
        .single();

    if (error) {
        console.error('Supabase pit report insert error:', error.message);
        throw new Error(`Failed to submit pit report: ${error.message}`);
    }
    if (!data) {
        throw new Error(
            'Failed to submit pit report: the database returned no receipt',
        );
    }

    return {
        id: data.id,
        submitted_at: data.submitted_at,
        team_number: data.team_number,
        regional_code: data.regional_code,
    };
}

/** Update the editable fields on an existing pit scouting report. */
export async function updatePitReport(
    reportId: number,
    updates: Partial<PitReportUpdates>,
): Promise<PitReportRecord> {
    assertPositiveInteger(reportId, 'Report ID');
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
        throw new Error('Report updates are required');
    }

    const sanitizedUpdates: Record<string, string | boolean> = {};

    for (const [rawKey, value] of Object.entries(updates)) {
        if (value === undefined) continue;

        const key = rawKey as keyof PitReportUpdates;
        if (PIT_STRING_FIELDS.has(key)) {
            if (typeof value !== 'string') {
                throw new Error(`${rawKey} must be text`);
            }
        } else if (PIT_BOOLEAN_FIELDS.has(key)) {
            if (typeof value !== 'boolean') {
                throw new Error(`${rawKey} must be true or false`);
            }
        } else {
            throw new Error(`Field cannot be updated: ${rawKey}`);
        }

        sanitizedUpdates[rawKey] = value;
    }

    if (Object.keys(sanitizedUpdates).length === 0) {
        throw new Error('At least one report field must be updated');
    }

    await requireAuthenticatedUser();

    const { data, error } = await supabase
        // pit_reports is a read-only view; updates belong on its source table.
        .from('scouting_reports')
        .update(sanitizedUpdates)
        .eq('id', reportId)
        .eq('report_type', 'pit')
        .select('*')
        .single();

    if (error) {
        console.error('Supabase update error:', error.message);
        throw new Error(`Failed to update report: ${error.message}`);
    }
    if (!data) {
        throw new Error('Failed to update report: the database returned no record');
    }

    return data as PitReportRecord;
}
