import express from "express";

import { getAllTeams, getTeam } from "../../controllers/teams/teams";

const router = express.Router();

router.get("/", async (req: express.Request, res: express.Response) => {
    res.status(200).json({
        message: "/teams endpoint",
    });
});

router.get("/get", async (req: express.Request, res: express.Response) => {
    res.status(200).json(await getAllTeams());
});

router.get("/get/:teamNumber", async (req: express.Request, res: express.Response) => {
    const teamNumber: number = parseInt(req.params.teamNumber as string);
    res.status(200).json(await getTeam(teamNumber));
});

export default router;