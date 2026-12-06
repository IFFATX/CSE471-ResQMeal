import express from "express";

import {
  registerUser,
  loginUser,
  updateThemePreference,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Registration API
router.post("/register", registerUser);

// Login API
router.post("/login", loginUser);

// Update user theme preference API
router.patch("/preferences/theme", protect, updateThemePreference);

export default router;
