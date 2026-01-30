import { get } from "node:http";
import { getAllTeamsDB, getTeamStats, team, getAllTeamsResponse, getUniversalStatsDB, individualTeamData, universalStats } from "../../db/teams/teams"

async function getAllTeams(regionalCode: string) {
    return await getAllTeamsDB(regionalCode);
};

async function calcRobotPersonality(data: individualTeamData, regionalCode: string) {
    let scoringScore: number = 0;
    let passingScore: number = 0;
    let defenseScore: number = 0;

    let universalStats:universalStats = await getUniversalStatsDB(regionalCode) as unknown as universalStats;
    
    let maxFuel:number = universalStats.greatestFuel.avg_total_fuel_scored;
    let maxPassed:number = universalStats.greatestPassed.avg_total_fuel_passed;

    scoringScore += data.avgFuelScored / maxFuel * 100;
    passingScore += data.avgFuelPassed / maxPassed * 100;
    defenseScore += (data.driverRatings * 20) - ((scoringScore + (passingScore / 2)) / 3); // Super rough defense score. Subtracts if scoring / passing are more prioritized.

    if (!data.endgameStatuses.defense) {
        defenseScore /= 25; // Reduces defense score if they don't do defense
    }

    data.personality.scoringScore = scoringScore;
    data.personality.passingScore = passingScore;
    data.personality.defenseScore = defenseScore;
};

async function getTeam(teamNumber: number, regionalCode: string) {
    let teamStats: individualTeamData = await getTeamStats(teamNumber, regionalCode) as individualTeamData;
    if (teamStats.success == false) {
        return { success: false, message: "No team found for " + teamNumber + " with regionalCode " + regionalCode };
    }
    await calcRobotPersonality(teamStats, regionalCode);
    return teamStats;
}

async function getUniversalStats(regionalCode: string) {
    return await getUniversalStatsDB(regionalCode);
}

export {
    getAllTeams,
    getTeam,
    getUniversalStats,
}