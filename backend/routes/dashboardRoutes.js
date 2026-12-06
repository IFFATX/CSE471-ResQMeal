import express from "express";

import {
  getCommunityMembers,
  getCommunityImpact,
} from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/community-members", getCommunityMembers);

router.get("/community-impact", getCommunityImpact);

export default router;
