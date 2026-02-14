const TBA_BASE_URL = 'https://www.thebluealliance.com/api/v3';
const TBA_API_KEY = process.env.EXPO_PUBLIC_TBA_API_KEY;

export interface TBATeam {
    key: string;           // "frc589"
    team_number: number;   // 589
    nickname: string;      // "Falkon Robotics"
    name: string;          // Full official name (sponsor + school + team name)
    city: string;          // "Camarillo"
    state_prov: string;    // "California"
    country: string;       // "USA"
    rookie_year: number;   // 2001
    website: string | null;
}

/** Simplified team object returned by /event/{event_key}/teams/simple */
export interface TBATeamSimple {
    key: string;           // "frc589"
    team_number: number;   // 589
    nickname: string;      // "Falkon Robotics"
    city: string | null;
    state_prov: string | null;
    country: string | null;
}
export interface TBARankings {
    rankings: TBARankingEntry[];
}

export interface TBARankingEntry {
    rank: number;                // 1, 2, 3, ...
    team_key: string;            // "frc589"
    record: {
        wins: number;
        losses: number;
        ties: number;
    };
    matches_played: number;
    qual_average: number | null; // Average qualification score
    sort_orders: number[];       // Ranking sort values (RP, etc.)
    extra_stats: number[];       // Additional computed stats
}
export interface TBAOPRs {
    oprs: { [teamKey: string]: number };
    dprs: { [teamKey: string]: number };
    ccwms: { [teamKey: string]: number };
}
export interface TBAMatchSimple {
    key: string;               // "2026caae_qm1"
    comp_level: string;        // "qm" (quals), "sf" (semis), "f" (finals)
    match_number: number;      // 1, 2, 3, ...
    set_number: number;        // Set number (for playoffs)
    alliances: {
        red: {
            team_keys: string[];  // ["frc589", "frc254", "frc1678"]
            score: number;
        };
        blue: {
            team_keys: string[];
            score: number;
        };
    };
    winning_alliance: string;  // "red", "blue", or "" (tie)
    time: number | null;       // Unix timestamp of match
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

    // ─── Team Info ─────────────────────────────────────────────

    /**
     * Get detailed info for a single team.
     * Use this when you want the full profile (name, location, rookie year).
     *
     * Example: tbaService.getTeam(589)
     */
    getTeam: async (teamNumber: number): Promise<TBATeam> => {
        return tbaFetch<TBATeam>(`/team/frc${teamNumber}`);
    },

    /**
     * Get all teams competing at an event (simplified).
     * Returns team numbers and nicknames -- good for dropdowns and lists.
     *
     * Example: tbaService.getEventTeams('2026caae')
     */
    getEventTeams: async (eventKey: string): Promise<TBATeamSimple[]> => {
        return tbaFetch<TBATeamSimple[]>(`/event/${eventKey}/teams/simple`);
    },

    // ─── Rankings ──────────────────────────────────────────────

    /**
     * Get official event rankings.
     * Returns rank, win-loss-tie record, and matches played.
     *
     * Example: tbaService.getEventRankings('2026caae')
     */
    getEventRankings: async (eventKey: string): Promise<TBARankings | null> => {
        try {
            return await tbaFetch<TBARankings>(`/event/${eventKey}/rankings`);
        } catch (error) {
            // Rankings may not exist yet if the event hasn't started
            console.log('Rankings not available yet for', eventKey);
            return null;
        }
    },

    // ─── Performance Stats ─────────────────────────────────────

    /**
     * Get OPR, DPR, and CCWM for all teams at an event.
     * These stats are calculated by TBA from official match scores.
     *
     * Returns null if not enough matches have been played yet.
     *
     * Example: tbaService.getEventOPRs('2026caae')
     */
    getEventOPRs: async (eventKey: string): Promise<TBAOPRs | null> => {
        try {
            return await tbaFetch<TBAOPRs>(`/event/${eventKey}/oprs`);
        } catch (error) {
            console.log('OPR data not available yet for', eventKey);
            return null;
        }
    },

    // ─── Match Data ────────────────────────────────────────────

    /**
     * Get all matches at an event (simplified).
     * Includes scores and alliance compositions.
     *
     * Example: tbaService.getEventMatches('2026caae')
     */
    getEventMatches: async (eventKey: string): Promise<TBAMatchSimple[]> => {
        return tbaFetch<TBAMatchSimple[]>(`/event/${eventKey}/matches/simple`);
    },

    // ─── Convenience Helpers ───────────────────────────────────

    /**
     * Get the OPR for a specific team at an event.
     * Returns null if data isn't available.
     *
     * Example: tbaService.getTeamOPR(589, '2026caae')
     */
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

    /**
     * Get a team's win-loss-tie record at an event.
     * Returns null if rankings aren't posted yet.
     *
     * Example: tbaService.getTeamRecord(589, '2026caae')
     */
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
    // In your tbaService file:
    getTeamsInYear: async (year: number, page: number = 0): Promise<TBATeamSimple[]> => {
        return tbaFetch<TBATeamSimple[]>(`/teams/${year}/${page}/simple`);
    },
    
};