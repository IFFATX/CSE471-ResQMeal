import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import {
  getVerificationRequests,
  approveVerification,
  rejectVerification,
  getUsers,
  updateUserRole,
  updateUserAccess,
} from "../controllers/adminController.js";

const router = express.Router();

// Every admin route needs a logged-in admin
router.use(protect, authorizeRoles("admin"));

router.get("/verifications", getVerificationRequests); // API 4
router.patch("/verifications/:id/approve", approveVerification); // API 5
router.patch("/verifications/:id/reject", rejectVerification); // API 6
router.get("/users", getUsers); // API 7
router.patch("/users/:id/role", updateUserRole); // API 8
router.patch("/users/:id/access", updateUserAccess); // API 9

export default router;
