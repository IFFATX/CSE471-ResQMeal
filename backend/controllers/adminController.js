import mongoose from "mongoose";
import Verification from "../models/Verification.js";
import { sendEmail } from "../utils/sendEmail.js";

const User = () => mongoose.model("User");

const ROLES = ["donor", "ngo", "volunteer", "admin"];
const STATUSES = ["pending", "approved", "rejected"];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- Emails sent to the user ----------
const approvedEmail = (name) => ({
  subject: "Your ResQMeal account is verified",
  text: `Hi ${name},\n\nGood news! An admin has reviewed your documents and your ResQMeal account is now verified. A verified badge is now shown on your account.\n\nThank you for helping rescue surplus food.\nResQMeal Team`,
  html: `<p>Hi ${escapeHtml(name)},</p><p>Good news! An admin has reviewed your documents and your <b>ResQMeal account is now verified</b>. A verified badge is now shown on your account.</p><p>Thank you for helping rescue surplus food.<br/>ResQMeal Team</p>`,
});

const rejectedEmail = (name, reason) => ({
  subject: "Your ResQMeal verification was not approved",
  text: `Hi ${name},\n\nAn admin has reviewed your documents, but your verification was not approved.\n\nReason: ${reason}\n\nYou can log in and upload new documents from the Verification page.\nResQMeal Team`,
  html: `<p>Hi ${escapeHtml(name)},</p><p>An admin has reviewed your documents, but your verification was <b>not approved</b>.</p><p><b>Reason:</b> ${escapeHtml(reason)}</p><p>You can log in and upload new documents from the Verification page.<br/>ResQMeal Team</p>`,
});

// Finds a pending request, or sends the right error
const findPendingRequest = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ message: "Invalid verification id" });
    return null;
  }
  const verification = await Verification.findById(req.params.id).populate("user", "name email");
  if (!verification) {
    res.status(404).json({ message: "Verification request not found" });
    return null;
  }
  if (verification.status !== "pending") {
    res.status(400).json({ message: `This request is already ${verification.status}` });
    return null;
  }
  if (!verification.user) {
    res.status(404).json({ message: "The user of this request no longer exists" });
    return null;
  }
  return verification;
};

// API 4: GET /api/admin/verifications?status=pending  -> all verification requests
export const getVerificationRequests = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== "all") {
      if (!STATUSES.includes(req.query.status)) {
        return res.status(400).json({ message: "status must be pending, approved, rejected or all" });
      }
      filter.status = req.query.status;
    }

    const requests = await Verification.find(filter)
      .populate("user", "name email phone role isApproved")
      .populate("reviewedBy", "name")
      .sort({ updatedAt: -1 });

    const countRows = await Verification.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
    const counts = { pending: 0, approved: 0, rejected: 0 };
    countRows.forEach((row) => (counts[row._id] = row.count));

    res.status(200).json({ count: requests.length, counts, requests });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 5: PATCH /api/admin/verifications/:id/approve  -> approve, give badge, send email
export const approveVerification = async (req, res) => {
  try {
    const verification = await findPendingRequest(req, res);
    if (!verification) return;

    verification.set({ status: "approved", adminNote: "", reviewedBy: req.user._id, reviewedAt: new Date() });
    await verification.save();
    await User().findByIdAndUpdate(verification.user._id, { isApproved: true }); // verified badge

    const email = await sendEmail({ to: verification.user.email, ...approvedEmail(verification.user.name) });

    res.status(200).json({
      message: `${verification.user.name} is now verified`,
      emailSent: email.sent,
      verification,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 6: PATCH /api/admin/verifications/:id/reject  -> reject with a reason, send email
export const rejectVerification = async (req, res) => {
  try {
    const reason = String(req.body.reason || "").trim();
    if (reason.length < 5) {
      return res.status(400).json({ message: "Please write a reason (at least 5 characters)" });
    }

    const verification = await findPendingRequest(req, res);
    if (!verification) return;

    verification.set({ status: "rejected", adminNote: reason, reviewedBy: req.user._id, reviewedAt: new Date() });
    await verification.save();
    await User().findByIdAndUpdate(verification.user._id, { isApproved: false });

    const email = await sendEmail({ to: verification.user.email, ...rejectedEmail(verification.user.name, reason) });

    res.status(200).json({
      message: `Verification of ${verification.user.name} was rejected`,
      emailSent: email.sent,
      verification,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 7: GET /api/admin/users?role=donor&search=rahim  -> all users
export const getUsers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.role && req.query.role !== "all") {
      if (!ROLES.includes(req.query.role)) {
        return res.status(400).json({ message: `role must be one of: ${ROLES.join(", ")}` });
      }
      filter.role = req.query.role;
    }
    if (req.query.search) {
      const pattern = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const users = await User().find(filter).select("-password").sort({ createdAt: -1 }).lean();

    // Add each user's verification status
    const requests = await Verification.find({ user: { $in: users.map((u) => u._id) } }).select("user status").lean();
    const statusByUser = Object.fromEntries(requests.map((r) => [String(r.user), r.status]));

    res.status(200).json({
      count: users.length,
      users: users.map((u) => ({
        ...u,
        isBlocked: Boolean(u.isBlocked),
        verificationStatus: statusByUser[String(u._id)] || "not_submitted",
      })),
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 8: PATCH /api/admin/users/:id/role  -> change a user's role
export const updateUserRole = async (req, res) => {
  try {
    const role = String(req.body.role || "").toLowerCase();
    if (!ROLES.includes(role)) {
      return res.status(400).json({ message: `role must be one of: ${ROLES.join(", ")}` });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot change your own role" });
    }

    const user = await User().findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true }).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({ message: `${user.name} is now ${role}`, user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 9: PATCH /api/admin/users/:id/access  -> block or unblock a user
export const updateUserAccess = async (req, res) => {
  try {
    if (typeof req.body.isBlocked !== "boolean") {
      return res.status(400).json({ message: "isBlocked must be true or false" });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot block your own account" });
    }

    const target = await User().findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: "User not found" });
    }
    if (target.role === "admin") {
      return res.status(400).json({ message: "Admin accounts cannot be blocked" });
    }

    target.isBlocked = req.body.isBlocked;
    await target.save();

    res.status(200).json({
      message: `${target.name} is now ${req.body.isBlocked ? "blocked" : "active"}`,
      user: { _id: target._id, name: target.name, email: target.email, role: target.role, isBlocked: target.isBlocked },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
