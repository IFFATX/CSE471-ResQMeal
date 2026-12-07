import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import Verification, { DOCUMENT_TYPES } from "../models/Verification.js";
import { VERIFICATION_DIR } from "../middleware/documentUploadMiddleware.js";

// Deletes saved document files (used when a request is replaced or rejected input)
const deleteFiles = (fileNames = []) => {
  fileNames.forEach((name) => fs.unlink(path.join(VERIFICATION_DIR, name), () => {}));
};

// API 1: POST /api/verification  -> donor or NGO uploads verification documents
export const submitVerification = async (req, res) => {
  const uploaded = (req.files || []).map((file) => file.filename);

  try {
    const { documentType, note } = req.body;

    if (!documentType || !DOCUMENT_TYPES.includes(documentType)) {
      deleteFiles(uploaded);
      return res.status(400).json({ message: `documentType must be one of: ${DOCUMENT_TYPES.join(", ")}` });
    }
    if (uploaded.length === 0) {
      return res.status(400).json({ message: "Please upload at least one document" });
    }

    const existing = await Verification.findOne({ user: req.user._id });

    if (existing?.status === "pending") {
      deleteFiles(uploaded);
      return res.status(400).json({ message: "Your documents are already waiting for admin review" });
    }
    if (existing?.status === "approved") {
      deleteFiles(uploaded);
      return res.status(400).json({ message: "Your account is already verified" });
    }

    const documents = req.files.map((file) => ({
      fileName: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    }));

    let verification;
    if (existing) {
      // Rejected before -> replace the old documents and send for review again
      deleteFiles(existing.documents.map((doc) => doc.fileName));
      existing.set({
        documentType,
        note: note || "",
        documents,
        status: "pending",
        adminNote: "",
        reviewedBy: null,
        reviewedAt: null,
      });
      verification = await existing.save();
    } else {
      verification = await Verification.create({
        user: req.user._id,
        role: String(req.user.role).toLowerCase(),
        documentType,
        note: note || "",
        documents,
      });
    }

    res.status(201).json({ message: "Documents submitted. An admin will review them soon.", verification });
  } catch (error) {
    deleteFiles(uploaded);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 2: GET /api/verification/me  -> my verification status
export const getMyVerification = async (req, res) => {
  try {
    const verification = await Verification.findOne({ user: req.user._id });

    res.status(200).json({
      isApproved: Boolean(req.user.isApproved),
      status: verification ? verification.status : "not_submitted",
      verification,
      documentTypes: DOCUMENT_TYPES,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 3: GET /api/verification/:id/documents/:index  -> open one document (owner or admin only)
export const getVerificationDocument = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid verification id" });
    }

    const verification = await Verification.findById(req.params.id);
    if (!verification) {
      return res.status(404).json({ message: "Verification request not found" });
    }

    const isOwner = String(verification.user) === String(req.user._id);
    const isAdmin = String(req.user.role).toLowerCase() === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: "You cannot view this document" });
    }

    const doc = verification.documents[Number(req.params.index)];
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    res.type(doc.mimeType);
    res.sendFile(path.resolve(VERIFICATION_DIR, doc.fileName), (err) => {
      if (err && !res.headersSent) res.status(404).json({ message: "File is missing on the server" });
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
