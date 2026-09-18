const TBA_BASE_URL = 'https://www.thebluealliance.com/api/v3';
const TBA_API_KEY = process.env.EXPO_PUBLIC_TBA_API_KEY?.trim();
const TBA_REQUEST_TIMEOUT_MS = 15_000;

export interface TBATeam {
    key: string;
    team_number: number;
    nickname: string;
    name: string;
    city: string;
    state_prov: string;
    country: string;
    rookie_year: number;
    website: string | null;
}

export interface TBATeamSimple {
    key: string;
    team_number: number;
    nickname: string;
    city: string | null;
    state_prov: string | null;
    country: string | null;
}

export interface TBARankings {
    rankings: TBARankingEntry[];
}

export interface TBARankingEntry {
    rank: number;
    team_key: string;
    record: {
        wins: number;
        losses: number;
        ties: number;
    };
    matches_played: number;
    qual_average: number | null;
    sort_orders: number[];
    extra_stats: number[];
}

export interface TBAOPRs {
    oprs: Record<string, number>;
    dprs: Record<string, number>;
    ccwms: Record<string, number>;
}

export interface TBAMatchSimple {
    key: string;
    comp_level: 'qm' | 'ef' | 'qf' | 'sf' | 'f';
    match_number: number;
    set_number: number;
    alliances: {
        red: {
            team_keys: string[];
            score: number;
        };
        blue: {
            team_keys: string[];
            score: number;
        };
    };
    winning_alliance: 'red' | 'blue' | '';
    time: number | null;
}

class TBAHttpError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = 'TBAHttpError';
    }
}

function positiveInteger(value: number, label: string): number {
    if (!Number.isInteger(value) || value <= 0) {
        throw new Error(`${label} must be a positive whole number.`);
    }
    return value;
}

function nonNegativeInteger(value: number, label: string): number {
    if (!Number.isInteger(value) || value < 0) {
        throw new Error(`${label} must be a non-negative whole number.`);
    }
    return value;
}

function eventKeySegment(eventKey: string): string {
    const normalized = typeof eventKey === 'string' ? eventKey.trim() : '';
    if (!normalized) throw new Error('Event key is required.');
    return encodeURIComponent(normalized);
}

async function tbaFetch<T>(endpoint: string): Promise<T> {
    if (!TBA_API_KEY) {
        throw new Error(
            'TBA API key is missing! Add EXPO_PUBLIC_TBA_API_KEY to your .env file.',
        );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TBA_REQUEST_TIMEOUT_MS);
    let response: Response;

    try {
        response = await fetch(`${TBA_BASE_URL}${endpoint}`, {
            method: 'GET',
            headers: {
                'X-TBA-Auth-Key': TBA_API_KEY,
                Accept: 'application/json',
            },
            signal: controller.signal,
        });
    } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('The Blue Alliance request timed out. Please try again.');
        }
        throw new Error(
            `Could not reach The Blue Alliance: ${
                error instanceof Error ? error.message : 'unknown network error'
            }`,
        );
    } finally {
        clearTimeout(timeout);
    }

    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw new TBAHttpError(
                response.status,
                'The Blue Alliance API key is invalid or unauthorized. Check your .env file.',
            );
        }
        if (response.status === 429) {
            throw new TBAHttpError(
                response.status,
                'The Blue Alliance request limit was reached. Please try again shortly.',
            );
        }

        const statusDescription = response.statusText
            ? ` ${response.statusText}`
            : '';
        throw new TBAHttpError(
            response.status,
            `The Blue Alliance API returned ${response.status}${statusDescription}.`,
        );
    }

    try {
        return await response.json() as T;
    } catch {
        throw new Error('The Blue Alliance returned an invalid response.');
    }
}

async function optionalEventData<T>(endpoint: string): Promise<T | null> {
    try {
        return await tbaFetch<T | null>(endpoint);
    } catch (error) {
        // Rankings and OPRs legitimately return no data before an event starts.
        // Do not hide authentication, rate-limit, or network failures as "no data".
        if (error instanceof TBAHttpError && error.status === 404) return null;
        throw error;
    }
}

function roundedTenth(value: number): number {
    return Math.round(value * 10) / 10;
}

export const tbaService = {
    getTeam: async (teamNumber: number): Promise<TBATeam> => {
        const team = positiveInteger(teamNumber, 'Team number');
        return tbaFetch<TBATeam>(`/team/frc${team}`);
    },

    getEventTeams: async (eventKey: string): Promise<TBATeamSimple[]> => {
        const event = eventKeySegment(eventKey);
        return tbaFetch<TBATeamSimple[]>(`/event/${event}/teams/simple`);
    },

    getEventRankings: async (eventKey: string): Promise<TBARankings | null> => {
        const event = eventKeySegment(eventKey);
        return optionalEventData<TBARankings>(`/event/${event}/rankings`);
    },

    getEventOPRs: async (eventKey: string): Promise<TBAOPRs | null> => {
        const event = eventKeySegment(eventKey);
        return optionalEventData<TBAOPRs>(`/event/${event}/oprs`);
    },

    getEventMatches: async (eventKey: string): Promise<TBAMatchSimple[]> => {
        const event = eventKeySegment(eventKey);
        return tbaFetch<TBAMatchSimple[]>(`/event/${event}/matches/simple`);
    },

    getTeamOPR: async (
        teamNumber: number,
        eventKey: string,
    ): Promise<{ opr: number; dpr: number; ccwm: number } | null> => {
        const team = positiveInteger(teamNumber, 'Team number');
        const oprs = await tbaService.getEventOPRs(eventKey);
        if (!oprs) return null;

        const teamKey = `frc${team}`;
        const opr = oprs.oprs[teamKey];
        const dpr = oprs.dprs[teamKey];
        const ccwm = oprs.ccwms[teamKey];
        if (![opr, dpr, ccwm].every(Number.isFinite)) return null;

        return {
            opr: roundedTenth(opr),
            dpr: roundedTenth(dpr),
            ccwm: roundedTenth(ccwm),
        };
    },

    getTeamRecord: async (
        teamNumber: number,
        eventKey: string,
    ): Promise<{ rank: number; wins: number; losses: number; ties: number } | null> => {
        const team = positiveInteger(teamNumber, 'Team number');
        const rankings = await tbaService.getEventRankings(eventKey);
        if (!rankings || !Array.isArray(rankings.rankings)) return null;

        const teamKey = `frc${team}`;
        const entry = rankings.rankings.find((ranking) => ranking.team_key === teamKey);
        if (!entry) return null;

        return {
            rank: entry.rank,
            wins: entry.record.wins,
            losses: entry.record.losses,
            ties: entry.record.ties,
        };
    },

    getTeamsInYear: async (
        year: number,
        page: number = 0,
    ): Promise<TBATeamSimple[]> => {
        const normalizedYear = positiveInteger(year, 'Year');
        const normalizedPage = nonNegativeInteger(page, 'Page');
        return tbaFetch<TBATeamSimple[]>(
            `/teams/${normalizedYear}/${normalizedPage}/simple`,
        );
    },
};
