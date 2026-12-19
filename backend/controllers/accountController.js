import User from "../models/User.js";

// Settings page (Member-4): view and update your own account details

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// What the Settings page needs (never the password)
const accountInfo = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isVerified: user.isVerified,
  preferences: {
    theme: ["light", "dark"].includes(user.preferences?.theme)
      ? user.preferences.theme
      : null,
  },
});

// GET MY ACCOUNT
// GET /api/auth/me   (any logged-in user)
export const getMyAccount = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: accountInfo(req.user),
  });
};

// UPDATE MY ACCOUNT (name, email, phone)
// PUT /api/auth/me   (any logged-in user)
// Body: { name, email, phone }
export const updateMyAccount = async (req, res) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "")
      .trim()
      .toLowerCase();
    const phone = String(req.body?.phone ?? "").trim();

    // 1. Check the fields
    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name, email and phone are all required.",
      });
    }

    if (name.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name can be at most 60 characters.",
      });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    const digits = phone.replace(/\D/g, "");
    if (
      !/^\+?[\d\s-]+$/.test(phone) ||
      digits.length < 10 ||
      digits.length > 15
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid phone number (10 to 15 digits).",
      });
    }

    // 2. An NGO's food claims are linked to its name, so NGOs can't rename here
    if (req.user.role === "ngo" && name !== req.user.name) {
      return res.status(400).json({
        success: false,
        message:
          "NGO names are linked to your food claims, so they can't be changed here.",
      });
    }

    // 3. The email must not belong to another account
    const emailTaken = await User.findOne({
      email,
      _id: { $ne: req.user._id },
    });

    if (emailTaken) {
      return res.status(409).json({
        success: false,
        message: "Another account already uses this email.",
      });
    }

    // 4. Save
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { name, email, phone } },
      { returnDocument: "after", runValidators: true },
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found. Please log in again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Your account details are saved.",
      user: accountInfo(user),
    });
  } catch (error) {
    console.error("Update Account Error:", error.message);

    // Two saves with the same email at the same moment
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Another account already uses this email.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to save your account details.",
    });
  }
};
