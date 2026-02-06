import express from "express";
import { passingStatsDB, shootingStatsDB, defenseStatsDB } from "../../db/leaderboard/leaderboard";

async function shootingStats(req: express.Request, res: express.Response) {
    const regionalCode = req.params.regionalCode as string;
    const teamsShootingStatsSorted = await shootingStatsDB(regionalCode);

    return res.status(200).json(teamsShootingStatsSorted);
}

async function passingStats(req: express.Request, res: express.Response) {
    const regionalCode = req.params.regionalCode as string;
    const teamsPassingStatsSorted = await passingStatsDB(regionalCode);

    return res.status(200).json(teamsPassingStatsSorted);
}

async function defenseStats(req: express.Request, res: express.Response) {
    const regionalCode = req.params.regionalCode as string;
    const teamsDefenseStatsSorted = await defenseStatsDB(regionalCode);

    return res.status(200).json(teamsDefenseStatsSorted);
}

export {
    shootingStats,
    passingStats,
    defenseStats
}