import { Router } from "express";
import { sendEmail } from "../lib/mailer";
import { env } from "../lib/env";

export const testEmailRouter = Router();

testEmailRouter.get("/", async (req, res) => {
  try {
    const to = req.query.email as string;
    if (!to) {
      res.status(400).json({ error: "Please provide an email address in the query string: ?email=your@email.com" });
      return;
    }

    await sendEmail({
      to,
      subject: "Test Email from Circuvo",
      html: "<p>This is a test email to verify SMTP configuration.</p>",
      text: "This is a test email to verify SMTP configuration.",
    });

    res.json({
      success: true,
      message: `Test email successfully sent to ${to}`,
      config: {
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        from: env.EMAIL_FROM,
        hasUser: !!(env.EMAIL_USER || env.SMTP_USER),
        hasPass: !!(env.EMAIL_PASS || env.SMTP_PASS)
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || String(error),
      config: {
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        from: env.EMAIL_FROM,
        hasUser: !!(env.EMAIL_USER || env.SMTP_USER),
        hasPass: !!(env.EMAIL_PASS || env.SMTP_PASS)
      }
    });
  }
});
