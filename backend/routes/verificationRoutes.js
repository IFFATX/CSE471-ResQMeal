import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadVerificationDocs } from "../middleware/documentUploadMiddleware.js";
import {
  submitVerification,
  getMyVerification,
  getVerificationDocument,
} from "../controllers/verificationController.js";

const router = express.Router();

router.post("/", protect, authorizeRoles("donor", "ngo"), uploadVerificationDocs, submitVerification); // API 1
router.get("/me", protect, authorizeRoles("donor", "ngo"), getMyVerification); // API 2
router.get("/:id/documents/:index", protect, getVerificationDocument); // API 3 (owner or admin)

export default router;
