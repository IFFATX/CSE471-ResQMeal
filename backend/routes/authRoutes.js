import express from "express";

import {
  registerUser,
  loginUser,
  updateThemePreference,
} from "../controllers/authController.js";

import {
  getMyAccount,
  updateMyAccount,
} from "../controllers/accountController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Registration API
router.post("/register", registerUser);

// Login API
router.post("/login", loginUser);

// Update user theme preference API
router.patch("/preferences/theme", protect, updateThemePreference);

// Settings page: view and update your own account (name, email, phone)
router.get("/me", protect, getMyAccount);
router.put("/me", protect, updateMyAccount);

export default router;
