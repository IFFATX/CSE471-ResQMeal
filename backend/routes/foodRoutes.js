import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadFoodPhotos } from "../middleware/uploadMiddleware.js";
import {
  createFoodListing,
  getAvailableListings,
  getMyListings,
  getListingById,
} from "../controllers/foodController.js";
import {
  getAvailableFoodListings,
  updateFoodListing,
  cancelFoodListing,
  repostFoodListing,
} from "../controllers/foodClaimController.js";

const router = express.Router();

router.post("/", protect, authorizeRoles("donor"), uploadFoodPhotos, createFoodListing);
router.get("/available", getAvailableFoodListings);
router.get("/my-listings", protect, authorizeRoles("donor"), getMyListings);
router.get("/", getAvailableListings);
router.patch("/:id/cancel", protect, authorizeRoles("donor"), cancelFoodListing);
router.post("/:id/repost", protect, authorizeRoles("donor"), repostFoodListing);
router.patch("/:id", protect, authorizeRoles("donor"), updateFoodListing);
router.get("/:id", getListingById);

export default router;
