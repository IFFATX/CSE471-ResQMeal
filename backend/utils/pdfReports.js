import PDFDocument from "pdfkit";

// Builds the PDFs for Module 3b with PDFKit and returns them as a Buffer
const GREEN = "#237A45";
const LIGHT_GREEN = "#E8F0E8";
const CREAM = "#FBF7EE";
const TEXT = "#2B2A27";
const GREY = "#7A756A";
const GOLD = "#B7791F";

const toBuffer = (doc) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });

const formatNumber = (value) => Number(value || 0).toLocaleString("en-US");
const roleLabel = (role) => (role === "ngo" ? "NGO" : role ? role[0].toUpperCase() + role.slice(1) : "Member");

// ======================================
// MONTHLY IMPACT REPORT (A4, portrait)
// ======================================
export const buildMonthlyReportPdf = async ({ user, role, label, community, personal, milestones }) => {
  const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `ResQMeal Impact Report - ${label}` } });
  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - 100;

  // Header band
  doc.rect(0, 0, pageWidth, 120).fill(GREEN);
  doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(26).text("ResQMeal", 50, 34);
  doc.font("Helvetica").fontSize(13).text("Monthly Impact Report", 50, 66);
  doc.font("Helvetica-Bold").fontSize(16).text(label, 50, 40, { width: contentWidth, align: "right" });
  doc.font("Helvetica").fontSize(10).text("Smart Surplus Food Rescue Network", 50, 70, { width: contentWidth, align: "right" });

  // Greeting
  doc.fillColor(TEXT).font("Helvetica-Bold").fontSize(15).text(`Hi ${user.name},`, 50, 150);
  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor(GREY)
    .text(
      `Here is what you and the ResQMeal community achieved in ${label}. Thank you for helping good food reach people instead of going to waste.`,
      50,
      174,
      { width: contentWidth }
    );
  doc.fillColor(GREY).fontSize(10).text(`Account: ${user.email}  |  Role: ${roleLabel(role)}`, 50, 210);

  let y = 245;

  // Personal numbers
  if (personal.length > 0) {
    doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(14).text("Your month", 50, y);
    y += 26;

    personal.forEach(([name, value], index) => {
      if (index % 2 === 0) doc.rect(50, y - 6, contentWidth, 26).fill(LIGHT_GREEN);
      doc.fillColor(TEXT).font("Helvetica").fontSize(11).text(name, 62, y);
      doc.font("Helvetica-Bold").text(formatNumber(value), 50, y, { width: contentWidth - 12, align: "right" });
      y += 26;
    });
    y += 20;
  }

  // Community numbers (4 boxes)
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(14).text("ResQMeal community this month", 50, y);
  y += 28;

  const boxes = [
    ["Meals saved", formatNumber(community.mealsSaved)],
    ["Food rescued", `${formatNumber(community.foodRescuedKg)} kg`],
    ["CO2 avoided", `${formatNumber(community.co2AvoidedKg)} kg`],
    ["Deliveries", formatNumber(community.deliveries)],
  ];
  const gap = 12;
  const boxWidth = (contentWidth - gap * 3) / 4;

  boxes.forEach(([name, value], i) => {
    const x = 50 + i * (boxWidth + gap);
    doc.roundedRect(x, y, boxWidth, 70, 8).fill(CREAM);
    doc.roundedRect(x, y, boxWidth, 70, 8).lineWidth(1).stroke("#E8DDC9");
    doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(17).text(value, x, y + 16, { width: boxWidth, align: "center" });
    doc.fillColor(GREY).font("Helvetica").fontSize(10).text(name, x, y + 44, { width: boxWidth, align: "center" });
  });
  y += 88;

  doc
    .fillColor(GREY)
    .fontSize(10)
    .text(
      `${formatNumber(community.listingsPosted)} listings with ${formatNumber(community.mealsPosted)} meals were posted this month.`,
      50,
      y,
      { width: contentWidth }
    );
  y += 34;

  // Milestones
  if (milestones.length > 0) {
    doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(14).text("Your milestones", 50, y);
    y += 26;

    milestones.forEach((m) => {
      doc.circle(58, y + 6, 5).fill(m.earned ? GREEN : "#D6CDBA");
      doc.fillColor(TEXT).font(m.earned ? "Helvetica-Bold" : "Helvetica").fontSize(11).text(m.name, 72, y);
      doc
        .fillColor(m.earned ? GREEN : GREY)
        .font("Helvetica")
        .fontSize(10)
        .text(m.earned ? "Earned - certificate available" : `${formatNumber(m.current)} / ${formatNumber(m.target)} ${m.unit}`, 50, y + 1, {
          width: contentWidth,
          align: "right",
        });
      y += 22;
    });
  }

  // Footer (bottom margin set to 0 so the footer stays on the same page)
  doc.page.margins.bottom = 0;
  const footerY = doc.page.height - 80;
  doc.moveTo(50, footerY).lineTo(pageWidth - 50, footerY).lineWidth(1).stroke("#E8DDC9");
  doc
    .fillColor(GREY)
    .font("Helvetica")
    .fontSize(8.5)
    .text(
      "Meals saved = servings of delivered listings. Estimates: 0.4 kg of food per meal and 2.5 kg of CO2 avoided per kg of food rescued.",
      50,
      footerY + 10,
      { width: contentWidth }
    )
    .text(`Generated on ${new Date().toLocaleDateString("en-GB")} by ResQMeal.`, 50, footerY + 34, { width: contentWidth });

  return toBuffer(doc);
};

// ======================================
// APPRECIATION CERTIFICATE (A4, landscape)
// ======================================
export const buildCertificatePdf = async ({ user, role, milestone, certificateId }) => {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 0,
    info: { Title: `ResQMeal Certificate - ${milestone.name}` },
  });
  const w = doc.page.width;
  const h = doc.page.height;

  // Background and borders
  doc.rect(0, 0, w, h).fill(CREAM);
  doc.rect(24, 24, w - 48, h - 48).lineWidth(6).stroke(GREEN);
  doc.rect(38, 38, w - 76, h - 76).lineWidth(1.5).stroke(GOLD);

  // Title
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(16).text("ResQMeal", 0, 72, { width: w, align: "center", characterSpacing: 3 });
  doc.fillColor(TEXT).font("Helvetica-Bold").fontSize(38).text("Certificate of Appreciation", 0, 104, { width: w, align: "center" });
  doc.moveTo(w / 2 - 80, 158).lineTo(w / 2 + 80, 158).lineWidth(2).stroke(GOLD);

  // Name
  doc.fillColor(GREY).font("Helvetica").fontSize(14).text("This certificate is proudly presented to", 0, 186, { width: w, align: "center" });
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(34).text(user.name, 60, 216, { width: w - 120, align: "center" });

  // Achievement
  const what =
    role === "volunteer"
      ? `for completing ${formatNumber(milestone.target)} ${milestone.target === 1 ? "delivery" : "deliveries"} as a ResQMeal volunteer`
      : `for donating ${formatNumber(milestone.target)} ${milestone.unit === "listings" ? (milestone.target === 1 ? "listing" : "listings") : "meals"} as a ResQMeal donor`;

  doc.fillColor(GREY).font("Helvetica").fontSize(14).text(`in recognition of reaching the milestone`, 0, 272, { width: w, align: "center" });
  doc.fillColor(TEXT).font("Helvetica-Bold").fontSize(22).text(`"${milestone.name}"`, 0, 296, { width: w, align: "center" });
  doc.fillColor(GREY).font("Helvetica").fontSize(13).text(what, 0, 330, { width: w, align: "center" });
  doc
    .fontSize(12)
    .text("Thank you for helping good food reach people instead of going to waste.", 0, 352, { width: w, align: "center" });

  // Seal
  const sealX = w / 2;
  const sealY = 430;
  doc.circle(sealX, sealY, 34).fill(GREEN);
  doc.circle(sealX, sealY, 28).lineWidth(1.5).stroke("#FFFFFF");
  doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(9).text("RESQMEAL", sealX - 34, sealY - 10, { width: 68, align: "center" });
  doc.font("Helvetica").fontSize(8).text("VERIFIED", sealX - 34, sealY + 2, { width: 68, align: "center" });

  // Date and signature
  const issued = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  doc.moveTo(110, 470).lineTo(300, 470).lineWidth(1).stroke(TEXT);
  doc.fillColor(TEXT).font("Helvetica-Bold").fontSize(12).text(issued, 110, 450, { width: 190, align: "center" });
  doc.fillColor(GREY).font("Helvetica").fontSize(10).text("Date issued", 110, 478, { width: 190, align: "center" });

  doc.moveTo(w - 300, 470).lineTo(w - 110, 470).lineWidth(1).stroke(TEXT);
  doc.fillColor(TEXT).font("Helvetica-Bold").fontSize(12).text("ResQMeal Team", w - 300, 450, { width: 190, align: "center" });
  doc.fillColor(GREY).font("Helvetica").fontSize(10).text("Smart Surplus Food Rescue Network", w - 300, 478, { width: 190, align: "center" });

  doc.fillColor(GREY).fontSize(9).text(`Certificate ID: ${certificateId}`, 0, h - 66, { width: w, align: "center" });

  return toBuffer(doc);
};
