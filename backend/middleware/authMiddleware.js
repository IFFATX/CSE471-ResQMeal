import jwt from "jsonwebtoken";
import mongoose from "mongoose";

// Checks the "Authorization: Bearer <token>" header and loads the logged-in user
export const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized. Token missing." });
    }

    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId =
      decoded.id || decoded.userId || decoded._id || decoded.user?.id || decoded.user?._id;

    const User = mongoose.model("User");
    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(401).json({ message: "Not authorized. User not found." });
    }

    // Module 2: an admin can block an account (manage access)
    if (user.isBlocked) {
      return res.status(403).json({ message: "Your account has been blocked. Please contact the admin." });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Not authorized. Invalid or expired token." });
  }
};

// Allows only the given roles, e.g. allowRoles("donor")
export const allowRoles = (...roles) => (req, res, next) => {
  const role = String(req.user?.role || "").toLowerCase();
  if (!roles.includes(role)) {
    return res
      .status(403)
      .json({ message: `Access denied. Only ${roles.join(", ")} accounts can do this.` });
  }
  next();
};
