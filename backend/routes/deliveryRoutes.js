import express from "express";

import {
  getAvailableRequests,
  acceptDeliveryRequest,
  getActiveDelivery,
  generateDeliveryOTP,
  verifyDeliveryOTP,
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

export default router;
