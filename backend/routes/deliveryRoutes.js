import express from "express";

import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

import {
  requestPickup,
  getAvailableRequests,
  acceptDeliveryRequest,
  getActiveDelivery,
  getMyDeliveries,
  cancelDeliveryRequest,
  createPickupCode,
  createHandoverCode,
  verifyDeliveryOTP,
  getDonorOptions,
} from "../controllers/deliveryController.js";

const router = express.Router();

// Every delivery route needs a logged-in user
router.use(protect);

// TEMPORARY (demo): donors list for the NGO request form
router.get("/donors", authorizeRoles("ngo"), getDonorOptions);

// API 03: NGO requests a pickup
router.post("/request", authorizeRoles("ngo"), requestPickup);

// API 04: Volunteer views open requests
router.get("/available", authorizeRoles("volunteer"), getAvailableRequests);

// API 06: Volunteer views their active delivery
router.get("/active", authorizeRoles("volunteer"), getActiveDelivery);

// API 07: Donor, NGO or volunteer views their deliveries
router.get(
  "/mine",
  authorizeRoles("donor", "ngo", "volunteer"),
  getMyDeliveries,
);

// API 05: Volunteer accepts a request (first one wins)
router.put("/:id/accept", authorizeRoles("volunteer"), acceptDeliveryRequest);

// API 08: NGO cancels a request before it's accepted
router.put("/:id/cancel", authorizeRoles("ngo"), cancelDeliveryRequest);

// API 09: Donor creates the pickup code, NGO creates the handover code
router.post("/:id/pickup-code", authorizeRoles("donor"), createPickupCode);
router.post("/:id/handover-code", authorizeRoles("ngo"), createHandoverCode);

// API 10: Volunteer verifies the pickup or handover code
router.post("/:id/verify-otp", authorizeRoles("volunteer"), verifyDeliveryOTP);

export default router;
