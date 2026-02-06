import express from "express";
import { shootingStats, passingStats, defenseStats } from "../../controllers/leaderboard/leaderboard";

const router = express.Router();

router.get("/", (req: express.Request, res: express.Response) => {
    res.status(200).json({
        message: "/leaderboard endpoint",
    });
});

router.get("/shooting/:regionalCode", shootingStats);
router.get("/passing/:regionalCode", passingStats);
router.get("/defense/:regionalCode", defenseStats);

export default router;