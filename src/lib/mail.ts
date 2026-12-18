import nodemailer from "nodemailer";
import { headers } from "next/headers";

const port = Number(process.env.SMTP_PORT || 587);
const user = process.env.SMTP_USER?.trim();

export const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port,
  secure: port === 465,
  auth: user
    ? {
        user,
        pass: process.env.SMTP_PASS ?? process.env.SMTP_PASSWORD ?? "",
      }
    : undefined,
});

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim());
}

export async function appOrigin() {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function sendMail(input: { to: string; subject: string; text?: string; html?: string }) {
  if (!mailConfigured()) return { ok: false as const, reason: "not_configured" as const };
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { ok: true as const };
  } catch (error) {
    console.error("Outbound email failed", error instanceof Error ? error.message : "unknown error");
    return { ok: false as const, reason: "failed" as const };
  }
}
