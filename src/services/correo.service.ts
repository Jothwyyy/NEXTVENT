import nodemailer from "nodemailer";
import type { Config } from "../config/env";
import { HttpError } from "../utils/http-error";

export async function enviarRecuperacionCorreo(configuracion: Config["SMTP"], destinatario: string, enlace: string): Promise<void> {
  if (!configuracion) throw new HttpError(503, "La recuperación de contraseña aún no está configurada.");
  const transporte = nodemailer.createTransport({
    host: configuracion.host,
    port: configuracion.port,
    secure: configuracion.secure,
    auth: { user: configuracion.user, pass: configuracion.password },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
  });
  try {
    await transporte.sendMail({
      from: configuracion.from,
      to: destinatario,
      subject: "Restablece tu contraseña de NEXTVENT",
      text: `Recibimos una solicitud para restablecer tu contraseña. Abre este enlace, válido durante 30 minutos y para un solo uso:\n\n${enlace}\n\nSi no solicitaste el cambio, ignora este correo.`,
      html: `<p>Recibimos una solicitud para restablecer tu contraseña de NEXTVENT.</p><p><a href="${enlace}">Crear una contraseña nueva</a></p><p>El enlace vence en 30 minutos y solo se puede usar una vez. Si no solicitaste el cambio, ignora este correo.</p>`,
    });
  } finally {
    transporte.close();
  }
}
