import nodemailer from "nodemailer";

// Sends an email with Gmail.
// Needs EMAIL_USER and EMAIL_PASS (a Gmail "App password") in backend/.env.
// If they are missing, the email is printed in the terminal instead, so the app still works.
// "attachments" is optional, e.g. [{ filename: "report.pdf", content: pdfBuffer }]
export const sendEmail = async ({ to, subject, text, html, attachments }) => {
  const { EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_USER || !EMAIL_PASS) {
    const files = attachments?.length ? ` | Attachments: ${attachments.map((a) => a.filename).join(", ")}` : "";
    console.log(`[Email not configured] To: ${to} | Subject: ${subject}${files}\n${text}`);
    return { sent: false, reason: "Email is not configured on the server" };
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: EMAIL_USER, pass: EMAIL_PASS },
    });

    await transporter.sendMail({ from: `"ResQMeal" <${EMAIL_USER}>`, to, subject, text, html, attachments });
    return { sent: true };
  } catch (error) {
    console.error("Email error:", error.message);
    return { sent: false, reason: error.message };
  }
};
