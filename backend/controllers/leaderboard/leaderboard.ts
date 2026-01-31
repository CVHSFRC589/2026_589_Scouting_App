import express from "express";

const { shootingStatsDB } = require("../../db/leaderboard/leaderboard");

async function shootingStats(req: express.Request, res: express.Response) {
    const regionalCode = req.params.regionalCode;
    const teamsShootingStatsSorted = await shootingStatsDB(regionalCode);

    return res.status(200).json(teamsShootingStatsSorted);
}

export {
    shootingStats,
}