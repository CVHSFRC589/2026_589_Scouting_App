import express from "express";
const router = express.Router();

router.use("/auth", require("./auth/auth.ts"));
router.use("/data", require("./data/data.ts"));
router.use("/scout", require("./scout/scout.ts"));

module.exports = router;