import mongoose from "mongoose";
import { sendEmail } from "../utils/sendEmail.js";
import { buildMonthlyReportPdf, buildCertificatePdf } from "../utils/pdfReports.js";
import { getMonthlyReportData, getMilestones, previousMonth } from "../utils/impactStats.js";

const User = () => mongoose.model("User");

// Demo accounts with made-up addresses are skipped when emailing everyone
const DEMO_EMAIL = /@(test\.com|example\.com)$/i;

// Checks "YYYY-MM" and that it is not a future month; empty = last month
const readMonth = (value) => {
  const month = value || previousMonth();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { error: "month must look like 2026-11" };

  const now = new Date(Date.now() + 6 * 60 * 60 * 1000); // Bangladesh time
  const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  if (month > current) return { error: "You cannot get a report for a future month" };

  return { month };
};

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const reportFileName = (month) => `ResQMeal-Impact-Report-${month}.pdf`;

const sendPdf = (res, buffer, fileName) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.send(buffer);
};

// Builds one user's report and emails it
export const emailMonthlyReport = async (user, month) => {
  const data = await getMonthlyReportData(user, month);
  const pdf = await buildMonthlyReportPdf(data);

  return sendEmail({
    to: user.email,
    subject: `Your ResQMeal impact report - ${data.label}`,
    text: `Hi ${user.name},\n\nYour ResQMeal monthly impact report for ${data.label} is attached as a PDF.\nThis month the community saved ${data.community.mealsSaved} meals and avoided about ${data.community.co2AvoidedKg} kg of CO2.\n\nThank you for being part of ResQMeal!\nResQMeal Team`,
    html: `<p>Hi ${escapeHtml(user.name)},</p><p>Your ResQMeal <b>monthly impact report for ${data.label}</b> is attached as a PDF.</p><p>This month the community saved <b>${data.community.mealsSaved} meals</b> and avoided about <b>${data.community.co2AvoidedKg} kg of CO2</b>.</p><p>Thank you for being part of ResQMeal!<br/>ResQMeal Team</p>`,
    attachments: [{ filename: reportFileName(month), content: pdf, contentType: "application/pdf" }],
  });
};

// Emails the report to every donor, NGO and volunteer (used by the admin button and the monthly job)
export const emailReportsToEveryone = async (month) => {
  const users = await User().find({ role: { $in: ["donor", "ngo", "volunteer"] } }).select("-password");
  const result = { month, sent: 0, notSent: 0, skipped: 0 };

  for (const user of users) {
    if (user.isBlocked || DEMO_EMAIL.test(user.email)) {
      result.skipped += 1;
      continue;
    }
    const email = await emailMonthlyReport(user, month);
    if (email.sent) result.sent += 1;
    else result.notSent += 1;
  }

  return result;
};

// API 10: GET /api/reports/monthly?month=2026-11  -> download my monthly report PDF
export const downloadMyMonthlyReport = async (req, res) => {
  try {
    const { month, error } = readMonth(req.query.month);
    if (error) return res.status(400).json({ message: error });

    const data = await getMonthlyReportData(req.user, month);
    const pdf = await buildMonthlyReportPdf(data);
    sendPdf(res, pdf, reportFileName(month));
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 11: POST /api/reports/monthly/email  { month }  -> email my monthly report to me
export const emailMyMonthlyReport = async (req, res) => {
  try {
    const { month, error } = readMonth(req.body?.month);
    if (error) return res.status(400).json({ message: error });

    const email = await emailMonthlyReport(req.user, month);
    if (!email.sent) {
      return res.status(502).json({ message: `The report could not be emailed (${email.reason})` });
    }
    res.status(200).json({ message: `Your report for ${month} was emailed to ${req.user.email}` });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 12: POST /api/reports/monthly/send-all  { month }  -> admin emails the report to all users
export const sendReportsToEveryone = async (req, res) => {
  try {
    const { month, error } = readMonth(req.body?.month);
    if (error) return res.status(400).json({ message: error });

    const result = await emailReportsToEveryone(month);
    res.status(200).json({
      message: `Reports for ${month}: ${result.sent} emailed, ${result.notSent} not sent, ${result.skipped} skipped (blocked or demo accounts)`,
      ...result,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 13: GET /api/reports/certificates  -> my milestones and which certificates I can download
export const getMyCertificates = async (req, res) => {
  try {
    const milestones = await getMilestones(req.user);
    res.status(200).json({
      role: String(req.user.role || "").toLowerCase(),
      earnedCount: milestones.filter((m) => m.earned).length,
      certificates: milestones,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 14: GET /api/reports/certificates/:milestoneId  -> download a certificate PDF (only if earned)
export const downloadCertificate = async (req, res) => {
  try {
    const milestones = await getMilestones(req.user);
    const milestone = milestones.find((m) => m.id === req.params.milestoneId);

    if (!milestone) {
      return res.status(404).json({ message: "Certificate not found for your role" });
    }
    if (!milestone.earned) {
      return res.status(403).json({
        message: `Not earned yet: ${milestone.current} / ${milestone.target} ${milestone.unit}`,
      });
    }

    const certificateId = `RQM-${String(req.user._id).slice(-6).toUpperCase()}-${milestone.id.toUpperCase()}`;
    const pdf = await buildCertificatePdf({
      user: req.user,
      role: String(req.user.role).toLowerCase(),
      milestone,
      certificateId,
    });
    sendPdf(res, pdf, `ResQMeal-Certificate-${milestone.id}.pdf`);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
