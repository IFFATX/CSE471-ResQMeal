import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadFoodPhotos } from "../middleware/uploadMiddleware.js";
import {
  createFoodListing,
  getAvailableListings,
  getMyListings,
  getListingById,
  updateFoodListing,
  cancelFoodListing,
  repostFoodListing,
} from "../controllers/foodController.js";

const router = express.Router();

router.post("/", protect, authorizeRoles("donor"), uploadFoodPhotos, createFoodListing); // API 1
router.get("/", getAvailableListings); // API 2
router.get("/my-listings", protect, authorizeRoles("donor"), getMyListings); // API 3
router.patch("/:id/cancel", protect, authorizeRoles("donor"), cancelFoodListing);
router.post("/:id/repost", protect, authorizeRoles("donor"), repostFoodListing);
router.patch("/:id", protect, authorizeRoles("donor"), updateFoodListing);
router.get("/:id", getListingById); // API 4

export default router;
