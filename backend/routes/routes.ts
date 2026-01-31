import express from "express";

import authRouter from "./auth/auth";
import homeRouter from "./home/home";
import matchRouter from "./matches/matches";
import teamRouter from "./teams/teams";
import alliancesRouter from "./alliances/alliances";
import leaderboardRouter from "./leaderboard/leaderboard";

import { supabase } from "../db/connect";

const router = express.Router();

router.use("/auth", authRouter);
router.use("/home", homeRouter);
router.use("/matches", matchRouter);
router.use("/teams", teamRouter);
router.use("/alliances", alliancesRouter);
router.use("/leaderboard", leaderboardRouter);

export default router;