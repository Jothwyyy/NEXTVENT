import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { Evento } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";
import { transaccion } from "../utils/transaccion";

export const formatoQr = /^[A-Za-z0-9_-]{43}$/;

export function huellaQr(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function crearServicioPases(clave: Buffer) {
  if (clave.length !== 32) throw new Error("El cifrado de pases requiere una clave de 32 bytes.");

  function emitir(id: Types.ObjectId) {
    const token = randomBytes(32).toString("base64url");
    const nonce = randomBytes(12);
    const cifrador = createCipheriv("aes-256-gcm", clave, nonce);
    cifrador.setAAD(Buffer.from(id.toHexString()));
    const cifrado = Buffer.concat([cifrador.update(token, "utf8"), cifrador.final()]);
    const qrCifrado = Buffer.concat([nonce, cifrador.getAuthTag(), cifrado]).toString("base64url");
    return { token, qrCifrado, qrHuella: huellaQr(token) };
  }

  function recuperar(id: Types.ObjectId, qrCifrado: string): string {
    const datos = Buffer.from(qrCifrado, "base64url");
    const descifrador = createDecipheriv("aes-256-gcm", clave, datos.subarray(0, 12));
    descifrador.setAAD(Buffer.from(id.toHexString()));
    descifrador.setAuthTag(datos.subarray(12, 28));
    return Buffer.concat([descifrador.update(datos.subarray(28)), descifrador.final()]).toString("utf8");
  }

  async function consultar(id: unknown, usuario: Types.ObjectId) {
    const _id = validarId(id);
    return transaccion(async (sesion) => {
      const inscripcion = await Inscripcion.findOne({ _id, usuario }).select("+qrCifrado").session(sesion);
      if (!inscripcion) throw new HttpError(404, "Inscripción no encontrada.");
      if (inscripcion.estado !== "confirmada") throw new HttpError(409, "La inscripción está cancelada.", "INSCRIPCION_CANCELADA");
      if (inscripcion.qrUsadoEn) throw new HttpError(409, "El pase ya fue utilizado.", "QR_YA_UTILIZADO");

      const evento = await Evento.exists({ _id: inscripcion.evento, estado: "publicado", $expr: { $gt: ["$fechaFin", "$$NOW"] } }).session(sesion);
      if (!evento) throw new HttpError(409, "El evento ya no admite pases.", "EVENTO_NO_DISPONIBLE");
      if (inscripcion.qrCifrado) return recuperar(inscripcion._id, inscripcion.qrCifrado);

      // Compatibilidad con inscripciones confirmadas antes de habilitar los pases.
      const { qrCifrado, qrHuella, token } = emitir(inscripcion._id);
      inscripcion.set({ qrCifrado, qrHuella });
      await inscripcion.save({ session: sesion });
      return token;
    });
  }

  return { emitir, consultar };
}

export type ServicioPases = ReturnType<typeof crearServicioPases>;
