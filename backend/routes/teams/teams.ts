import express from "express";

import { getAllTeams, getTeam, getUniversalStats } from "../../controllers/teams/teams";

const router = express.Router();

router.get("/", async (req: express.Request, res: express.Response) => {
    res.status(200).json({
        message: "/teams endpoint",
    });
});

router.get("/get/:regionalCode", async (req: express.Request, res: express.Response) => {
    const regionalCode: string = req.params.regionalCode as string;
    res.status(200).json(await getAllTeams(regionalCode));
});

router.get("/get/:regionalCode/:teamNumber", async (req: express.Request, res: express.Response) => {
    const teamNumber: number = parseInt(req.params.teamNumber as string);
    const regionalCode: string = req.params.regionalCode as string;
    res.status(200).json(await getTeam(teamNumber, regionalCode));
});

router.get("/universalStats/:regionalCode", async (req: express.Request, res: express.Response) => {
    const regionalCode: string = req.params.regionalCode as string;
    res.status(200).json(await getUniversalStats(regionalCode));
});

export default router;