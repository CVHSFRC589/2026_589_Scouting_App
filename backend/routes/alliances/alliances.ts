import express from "express";

import simulateAlliances from "./simulate";

const router = express.Router();

router.use("/simulate", simulateAlliances);

router.get("/", (req: express.Request, res: express.Response) => {
    res.status(200).json({
        message: "/alliances endpoint",
    });
});

export default router;