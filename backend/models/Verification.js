import mongoose from "mongoose";

// Document types a donor or NGO can upload
export const DOCUMENT_TYPES = [
  "National ID",
  "Trade License",
  "NGO Registration Certificate",
  "Food Safety Certificate",
  "Other",
];

const documentSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true }, // name of the saved file on the server
    originalName: { type: String, required: true }, // name of the file on the user's computer
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { _id: false }
);

// One verification request per user (a rejected user can submit again)
const verificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    role: { type: String, enum: ["donor", "ngo"], required: true },
    documentType: { type: String, enum: DOCUMENT_TYPES, required: true },
    documents: { type: [documentSchema], default: [] },
    note: { type: String, trim: true, default: "" },

    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    adminNote: { type: String, trim: true, default: "" }, // reason when rejected
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Verification = mongoose.model("Verification", verificationSchema);
export default Verification;
