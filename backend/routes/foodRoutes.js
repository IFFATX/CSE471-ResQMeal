import express from "express";
import { protect, allowRoles } from "../middleware/authMiddleware.js";
import { uploadFoodPhotos } from "../middleware/uploadMiddleware.js";
import {
  createFoodListing,
  getAvailableListings,
  getMyListings,
  getListingById,
} from "../controllers/foodController.js";

const router = express.Router();

router.post("/", protect, allowRoles("donor"), uploadFoodPhotos, createFoodListing); // API 1
router.get("/", getAvailableListings); // API 2
router.get("/my-listings", protect, allowRoles("donor"), getMyListings); // API 3
router.get("/:id", getListingById); // API 4

export default router;
