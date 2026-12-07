import fs from "fs";
import path from "path";
import multer from "multer";

// Verification documents are private: they are NOT inside the public "uploads" folder,
// so they can only be opened through the protected API (owner or admin).
export const VERIFICATION_DIR = "private/verification";
fs.mkdirSync(VERIFICATION_DIR, { recursive: true });

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, VERIFICATION_DIR),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueName + path.extname(file.originalname).toLowerCase());
  },
});

// Only PDF, JPG or PNG files are accepted
const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error("Only PDF, JPG or PNG files are allowed"));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 3 }, // max 3 files, 5 MB each
});

// Reads up to 3 files sent in the "documents" field
export const uploadVerificationDocs = (req, res, next) => {
  upload.array("documents", 3)(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    next();
  });
};
