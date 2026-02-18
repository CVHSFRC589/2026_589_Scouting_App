const TBA_BASE_URL = 'https://www.thebluealliance.com/api/v3';
const TBA_API_KEY = process.env.EXPO_PUBLIC_TBA_API_KEY;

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
    oprs: { [teamKey: string]: number };
    dprs: { [teamKey: string]: number };
    ccwms: { [teamKey: string]: number };
}
export interface TBAMatchSimple {
    key: string;
    comp_level: string;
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
    winning_alliance: string;
    time: number | null;
}

async function tbaFetch<T>(endpoint: string): Promise<T> {
    if (!TBA_API_KEY) {
        throw new Error(
            'TBA API key is missing! Add EXPO_PUBLIC_TBA_API_KEY to your .env file'
        );
    }

    const response = await fetch(`${TBA_BASE_URL}${endpoint}`, {
        method: 'GET',
        headers: {
            'X-TBA-Auth-Key': TBA_API_KEY,
            'Accept': 'application/json',
        },
    });

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error('TBA API key is invalid. Check your .env file.');
        }
        throw new Error(`TBA API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
}

export const tbaService = {
    getTeam: async (teamNumber: number): Promise<TBATeam> => {
        return tbaFetch<TBATeam>(`/team/frc${teamNumber}`);
    },
    getEventTeams: async (eventKey: string): Promise<TBATeamSimple[]> => {
        return tbaFetch<TBATeamSimple[]>(`/event/${eventKey}/teams/simple`);
    },
    getEventRankings: async (eventKey: string): Promise<TBARankings | null> => {
        try {
            return await tbaFetch<TBARankings>(`/event/${eventKey}/rankings`);
        } catch (error) {
            // Rankings may not exist yet if the event hasn't started
            console.log('Rankings not available yet for', eventKey);
            return null;
        }
    },
    getEventOPRs: async (eventKey: string): Promise<TBAOPRs | null> => {
        try {
            return await tbaFetch<TBAOPRs>(`/event/${eventKey}/oprs`);
        } catch (error) {
            console.log('OPR data not available yet for', eventKey);
            return null;
        }
    },
    getEventMatches: async (eventKey: string): Promise<TBAMatchSimple[]> => {
        return tbaFetch<TBAMatchSimple[]>(`/event/${eventKey}/matches/simple`);
    },
    getTeamOPR: async (
        teamNumber: number,
        eventKey: string
    ): Promise<{ opr: number; dpr: number; ccwm: number } | null> => {
        const oprs = await tbaService.getEventOPRs(eventKey);
        if (!oprs) return null;

        const teamKey = `frc${teamNumber}`;
        if (!(teamKey in oprs.oprs)) return null;

        return {
            opr: Math.round(oprs.oprs[teamKey] * 10) / 10,
            dpr: Math.round(oprs.dprs[teamKey] * 10) / 10,
            ccwm: Math.round(oprs.ccwms[teamKey] * 10) / 10,
        };
    },
    getTeamRecord: async (
        teamNumber: number,
        eventKey: string
    ): Promise<{ rank: number; wins: number; losses: number; ties: number } | null> => {
        const rankings = await tbaService.getEventRankings(eventKey);
        if (!rankings) return null;

        const teamKey = `frc${teamNumber}`;
        const entry = rankings.rankings.find(r => r.team_key === teamKey);
        if (!entry) return null;

        return {
            rank: entry.rank,
            wins: entry.record.wins,
            losses: entry.record.losses,
            ties: entry.record.ties,
        };
    },
    getTeamsInYear: async (year: number, page: number = 0): Promise<TBATeamSimple[]> => {
        return tbaFetch<TBATeamSimple[]>(`/teams/${year}/${page}/simple`);
    },
};