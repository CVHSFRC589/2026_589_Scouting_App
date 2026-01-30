import express from "express";
import { FetchMatch } from "../../controllers/matches/matches";

const router = express.Router();

router.post("/getMatch/:regionalCode/:matchNumber", FetchMatch);

export default router;