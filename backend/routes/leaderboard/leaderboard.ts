import express from "express";

const router = express.Router();
const { shootingStats } = require("../../controllers/leaderboard/leaderboard");

router.get("/", (req: express.Request, res: express.Response) => {
    res.status(200).json({
        message: "/leaderboard endpoint",
    });
});

router.get("/shooting/:regionalCode", shootingStats);

export default router;