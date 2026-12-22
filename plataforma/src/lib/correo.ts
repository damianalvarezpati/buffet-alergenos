// Envío de correos por SMTP (Gmail). Los datos van en variables de entorno de Vercel.
import "server-only";
import nodemailer from "nodemailer";

export function correoConfigurado() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/** Manda un correo. Devuelve false si falla (y lo deja escrito en el registro de Vercel). */
export async function mandarCorreo(para: string, asunto: string, html: string): Promise<boolean> {
  try {
    const transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 465),
      secure: Number(process.env.SMTP_PORT ?? 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporte.sendMail({ from: process.env.MAIL_FROM ?? process.env.SMTP_USER, to: para, subject: asunto, html });
    return true;
  } catch (e) {
    console.error("[correo] no salió:", e instanceof Error ? e.message : String(e));
    return false;
  }
}
