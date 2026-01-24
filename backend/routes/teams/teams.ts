import express from "express";

import { getAllTeams, getTeam } from "../../controllers/teams/teams";

const router = express.Router();

router.get("/", (req: express.Request, res: express.Response) => {
    res.status(200).json({
        message: "/teams endpoint",
    });
});

router.get("/get", (req: express.Request, res: express.Response) => {
    res.status(200).json(getAllTeams());
});

export default router;