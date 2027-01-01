import nodemailer from "nodemailer";
import ApiError from "./ApiError.js";
import logger from "./logger.js";

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true, // true for port 465 (SSL), false for port 587 (TLS)
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendEmail = async ({ to, subject, text, html }) => {
  try {
    const info = await transporter.sendMail({
      from: `"Psuedo-UTube" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text, //fall back
      html,
    });

    logger.info({ messageId: info.messageId }, "Email sent:");
    return info;
  } catch (error) {
    logger.error({ error }, "Error sending email:");
    throw new ApiError(500, "Error while sending email", [error]);
  }
};

export default sendEmail;
