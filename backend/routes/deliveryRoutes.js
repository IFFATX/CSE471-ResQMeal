import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getAvailableRequests,
  acceptDeliveryRequest,
  getActiveDelivery,
  generateDeliveryOTP,
  verifyDeliveryOTP,
  requestDelivery,
  updateVolunteerLocation,
  getDeliveryTracking,
  checkDeliverySafety,
} from "../controllers/deliveryController.js";

const router = express.Router();

// API 03: View available delivery requests
router.get("/available", getAvailableRequests);

// API 04: Accept delivery request
router.put("/:id/accept", acceptDeliveryRequest);

// API 05: View active delivery
router.get("/active/:volunteerId", getActiveDelivery);

// OTP generation for local testing
router.post("/:id/generate-otp", generateDeliveryOTP);

// API 06: Verify pickup or handover OTP
router.post("/:id/verify-otp", verifyDeliveryOTP);
router.post("/request/:claimId", protect, requestDelivery);
router.get("/:id/tracking", protect, getDeliveryTracking);
router.patch("/:id/location", protect, updateVolunteerLocation);
router.get("/:id/safety", protect, checkDeliverySafety);

export default router;
