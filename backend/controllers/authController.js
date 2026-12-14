import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// REGISTER USER
export const registerUser = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    // 1. Check required fields
    if (!name || !email || !phone || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields.",
      });
    }

    // 2. Check password length
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    // 3. Allow only public registration roles
    const allowedRoles = ["donor", "ngo", "volunteer"];

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: "Invalid registration role.",
      });
    }

    // 4. Check if email already exists
    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    // 5. Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 6. Create new user
    const newUser = await User.create({
      name,
      email: email.toLowerCase().trim(),
      phone,
      password: hashedPassword,
      role,
    });

    // 7. Send response
    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        isVerified: newUser.isVerified,
      },
    });
  } catch (error) {
    console.error("Registration Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error during registration.",
    });
  }
};

////// LOGIN USER////////
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Check required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password.",
      });
    }

    // 2. Find user by email
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // 3. Compare password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Blocked users cannot log in (Module 2: manage access)
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account has been blocked. Please contact the admin.",
      });
    }

    // 4. Generate JWT token
    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      },
    );

    // 5. Get saved theme preference (null if the user hasn't picked one yet)
    const savedTheme = ["light", "dark"].includes(user.preferences?.theme)
      ? user.preferences.theme
      : null;

    // 6. Return successful login
    return res.status(200).json({
      success: true,
      message: "Login successful!",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        preferences: {
          theme: savedTheme,
        },
      },
    });
  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error during login.",
    });
  }
};

// UPDATE USER THEME PREFERENCE
export const updateThemePreference = async (req, res) => {
  try {
    const { theme } = req.body || {};

    // Validate theme
    if (!["light", "dark"].includes(theme)) {
      return res.status(400).json({
        success: false,
        message: "Theme must be either light or dark.",
      });
    }

    // Update logged-in user's theme
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          "preferences.theme": theme,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).select("_id preferences.theme");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Theme preference updated successfully.",
      data: {
        theme: user.preferences?.theme || theme,
      },
    });
  } catch (error) {
    console.error("Theme Update Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating theme.",
    });
  }
};
