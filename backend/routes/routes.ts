import express from "express";

import authRouter from "./auth/auth";
import dataRouter from "./data/data";
import scoutRouter from "./scout/scout";

const router = express.Router();

router.use("/auth", authRouter);
router.use("/data", dataRouter);
router.use("/scout", scoutRouter);

export default router;