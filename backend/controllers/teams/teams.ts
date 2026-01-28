import { get } from "node:http";
import { getAllTeamsDB, getTeamStats, team, getAllTeamsResponse, individualTeamData } from "../../db/teams/teams"

async function getAllTeams() {
    return await getAllTeamsDB();
};

function calcRobotPersonality(data: individualTeamData) {
    let scoringScore: number = 0;
    let passingScore: number = 0;
    let defenseScore: number = 0;

    scoringScore += data.avgFuelScored;
    passingScore += data.avgFuelPassed;
    defenseScore += (data.driverRatings * 20) - ((scoringScore + (passingScore / 2)) / 3); // Super rough defense score. Subtracts if scoring / passing are more prioritized.
    if (!data.endgameStatuses.defense) {
        defenseScore /= 50; // Reduces defense score if they don't do defense
    }

    data.personality.scoringScore = scoringScore;
    data.personality.passingScore = passingScore;
    data.personality.defenseScore = defenseScore;
};

async function getTeam(teamNumber: number) {
    let teamStats: individualTeamData = await getTeamStats(teamNumber) as individualTeamData;
    calcRobotPersonality(teamStats);
    return teamStats;
}
export {
    getAllTeams,
    getTeam,
}