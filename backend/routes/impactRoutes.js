import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  getImpactOverview,
  getDonationTrends,
  getLeaderboard,
  getMyBadges,
} from "../controllers/impactController.js";

const router = express.Router();

router.get("/overview", getImpactOverview); // API 5
router.get("/trends", getDonationTrends); // API 6
router.get("/leaderboard", getLeaderboard); // API 7
router.get("/my-badges", protect, getMyBadges); // API 8

export default router;
