import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import {
  downloadMyMonthlyReport,
  emailMyMonthlyReport,
  sendReportsToEveryone,
  getMyCertificates,
  downloadCertificate,
} from "../controllers/reportController.js";

const router = express.Router();

router.get("/monthly", protect, downloadMyMonthlyReport); // API 10
router.post("/monthly/email", protect, emailMyMonthlyReport); // API 11
router.post("/monthly/send-all", protect, authorizeRoles("admin"), sendReportsToEveryone); // API 12
router.get("/certificates", protect, authorizeRoles("donor", "volunteer"), getMyCertificates); // API 13
router.get("/certificates/:milestoneId", protect, authorizeRoles("donor", "volunteer"), downloadCertificate); // API 14

export default router;
