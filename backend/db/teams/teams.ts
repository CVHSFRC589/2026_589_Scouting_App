import { supabase } from "../connect";

interface team {
    key: string;
    nickname?: string;
    team_number: number;
}

type getAllTeamsResponse = team[];

interface individualTeamData {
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
        disabled: boolean, // Missing from SB
        noShow: boolean, // Missing from SB
        malfunction: boolean, // Missing from SB
        defense: boolean // Missing from SB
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
}

async function getAllTeamsDB() {
    const res = await fetch(`https://www.thebluealliance.com/api/v3/event/${process.env.CURRENT_EVENT}/teams`, {
        headers: {
            'X-TBA-Auth-Key': process.env.BLUE_ALLIANCE_KEY || ''
        }
    });

    const json = await res.json();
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

async function getTeamStats(teamNumber: number) {
    const { data, error } = await supabase
        .from('teams')
        .select()
        .eq('team_number', teamNumber);
    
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
            disabled: false, // INOP
            noShow: false, // INOP
            malfunction: false, // INOP
            defense: false // INOP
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

export {
    getAllTeamsDB,
    getTeamStats,
    team,
    getAllTeamsResponse,
    individualTeamData,
}