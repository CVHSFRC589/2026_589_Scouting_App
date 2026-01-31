import { supabase } from "../connect";

interface BAGetTeams {
    Error?: string;
}

interface team {
    key: string;
    nickname?: string;
    team_number: number;
}

type getAllTeamsResponse = team[];

interface individualTeamData {
    success: boolean,
    team: number, // SB
    name: string,
    driverRatings: number, // SB
    vision: string, // SB
    can_bump: boolean, // SB
    can_trench: boolean, // SB
    ground_intake: boolean, // SB
    outpost_intake: boolean, // SB
    personality: {
        scoringScore?: number, // Calculated
        passingScore?: number, // Calculated
        defenseScore?: number, // Calculated
    },
    endgameStatuses: {
        disabled: number, // Missing from SB
        noShow: number, // Missing from SB
        malfunction: number, // Missing from SB
        defense: number // Missing from SB
    },
    climbs: {
        autoL1Accuracy: number, // SB
        teleopL1Accuracy: number, // SB
        teleopL2Accuracy: number, // SB
        teleopL3Accuracy: number, // SB
    },
    avgFuelScored: number, // SB
    avgFuelPassed: number, // SB
    comments: Array<string>, // Only pit comments included, need to gather match comments; SB
}

interface teamDataSB {
    team_number: number,
    avg_driver_rating: number,
    vision_system: string,
    can_bump: boolean,
    can_trench: boolean,
    ground_intake: boolean,
    outpost_intake: boolean,
    auto_l1_accuracy: number,
    teleop_l1_accuracy: number,
    teleop_l2_accuracy: number,
    teleop_l3_accuracy: number,
    avg_total_fuel_scored: number,
    avg_total_fuel_passed: number,
    pit_comments: string,
    amtdisabled: number,
    amtnoshow: number,
    amtmalfunction: number,
    amtdefense: number,
}

interface universalStats {
    greatestFuel: {
        avg_total_fuel_scored: number,
    },
    greatestPassed: {
        avg_total_fuel_passed: number,
    },
}

async function getAllTeamsDB(regionalCode: string) {
    const res = await fetch(`https://www.thebluealliance.com/api/v3/event/${regionalCode}/teams`, {
        headers: {
            'X-TBA-Auth-Key': process.env.BLUE_ALLIANCE_KEY || ''
        }
    });

    const json = await res.json() as BAGetTeams;
    if (json.Error) {
        return {
            success: false,
            message: json.Error,
        }
    }
    const data: getAllTeamsResponse = (json as any[]).map((t: any) => ({
        key: t.key,
        team_number: t.team_number,
        nickname: t.nickname,
    }));

    return data;
}

async function getBATeamData(teamNum: number) {
    const res = await fetch(`https://www.thebluealliance.com/api/v3/team/frc${teamNum}`, {
        headers: {
            'X-TBA-Auth-Key': process.env.BLUE_ALLIANCE_KEY || ''
        }
    });

    const json = await res.json() as getAllTeamsResponse[0];

    return json;
}

async function getTeamStats(teamNumber: number, regionalCode: string) {
    const { data, error } = await supabase
        .from('teams')
        .select()
        .eq('team_number', teamNumber)
        .eq('regional_code', regionalCode);
    
    if (!data || data.length === 0) {
        return {
            success: false,
            message: "No team found for " + teamNumber,
        };
    }
    
    let teamDataSB: teamDataSB = data[0] as teamDataSB;

    let response = {
        success: true,
        team: teamDataSB.team_number,
        name: (await getBATeamData(teamNumber)).nickname,
        driverRatings: teamDataSB.avg_driver_rating,
        vision: teamDataSB.vision_system,
        can_bump: teamDataSB.can_bump,
        can_trench: teamDataSB.can_trench,
        ground_intake: teamDataSB.ground_intake,
        outpost_intake: teamDataSB.outpost_intake,
        personality: {}, // Set later on in /controllers/teams/teams.ts
        endgameStatuses: {
            disabled: teamDataSB.amtdisabled,
            noShow: teamDataSB.amtnoshow,
            malfunction: teamDataSB.amtmalfunction,
            defense: teamDataSB.amtdefense,
        },
        climbs: {
            autoL1Accuracy: teamDataSB.auto_l1_accuracy,
            teleopL1Accuracy: teamDataSB.teleop_l1_accuracy,
            teleopL2Accuracy: teamDataSB.teleop_l2_accuracy,
            teleopL3Accuracy: teamDataSB.teleop_l3_accuracy,
        },
        avgFuelScored: teamDataSB.avg_total_fuel_scored,
        avgFuelPassed: teamDataSB.avg_total_fuel_passed,
        comments: [
            teamDataSB.pit_comments,
        ],
    };
    return response as individualTeamData;
}

async function getUniversalStatsDB(regionalCode: string) {
    const { data: dataFuel, error: errorFuel } = await supabase
        .from('teams')
        .select('avg_total_fuel_scored')
        .eq('regional_code', regionalCode)
        .order('avg_total_fuel_scored', { ascending: false })
        .limit(1);

    const { data: dataPassed, error: errorPassed } = await supabase
        .from('teams')
        .select('avg_total_fuel_passed')
        .eq('regional_code', regionalCode)
        .order('avg_total_fuel_passed', { ascending: false })
        .limit(1);

    if (!dataFuel || dataFuel.length === 0 || !dataPassed || dataPassed.length === 0) {
        return {
            success: false,
            message: "Nothing found",
        };
    }

    return {
        greatestFuel: dataFuel[0],
        greatestPassed: dataPassed[0],
    };
}

export {
    getAllTeamsDB,
    getTeamStats,
    getUniversalStatsDB,
    team,
    getAllTeamsResponse,
    individualTeamData,
    universalStats,
}