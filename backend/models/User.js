import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    // Basic user information
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    // User password
    password: {
      type: String,
      required: true,
      minlength: 8,
    },

    // User role
    role: {
      type: String,
      enum: ["donor", "ngo", "volunteer", "admin"],
      required: true,
    },

    // Email verification status
    isVerified: {
      type: Boolean,
      default: false,
    },

    // Admin approval status
    isApproved: {
      type: Boolean,
      default: false,
    },

    // Blocked by admin (Module 2: manage access)
    isBlocked: {
      type: Boolean,
      default: false,
    },

    // User preferences
    preferences: {
      // Light or dark mode. Empty until the user picks one, so the
      // device's theme is used (and then saved) on their first login.
      theme: {
        type: String,
        enum: ["light", "dark"],
      },
    },
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model("User", userSchema);

export default User;
