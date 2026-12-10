import type { ClientSession, Types } from "mongoose";
import { Notificacion } from "../models/Notificacion";
import { leerPaginacion, validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";

export type TipoNotificacion = "inscripcion_confirmada" | "evento_modificado" | "evento_cancelado";

export async function crearNotificacion(
  usuario: Types.ObjectId,
  tipo: TipoNotificacion,
  mensaje: string,
  evento?: Types.ObjectId,
  session?: ClientSession,
) {
  await Notificacion.create([{ usuario, tipo, mensaje, ...(evento ? { evento } : {}) }], session ? { session } : {});
}

export async function notificarParticipantes(
  usuarios: Types.ObjectId[],
  tipo: TipoNotificacion,
  mensaje: string,
  evento: Types.ObjectId,
  session: ClientSession,
) {
  const destinatarios = [...new Map(usuarios.map((id) => [String(id), id])).values()];
  if (!destinatarios.length) return;
  await Notificacion.insertMany(destinatarios.map((usuario) => ({ usuario, tipo, mensaje, evento })), { session });
}

export async function listarNotificaciones(usuario: Types.ObjectId, query: Record<string, unknown>) {
  const { limite, salto } = leerPaginacion(query);
  const [items, noLeidas] = await Promise.all([
    Notificacion.find({ usuario }).sort({ createdAt: -1, _id: -1 }).skip(salto).limit(limite)
      .select("tipo mensaje evento leidaEn createdAt").lean(),
    Notificacion.countDocuments({ usuario, leidaEn: null }),
  ]);
  return { items, noLeidas };
}

export async function marcarNotificacionLeida(id: unknown, usuario: Types.ObjectId) {
  const _id = validarId(id);
  const resultado = await Notificacion.updateOne({ _id, usuario, leidaEn: null }, { $currentDate: { leidaEn: true } });
  if (!resultado.matchedCount && !(await Notificacion.exists({ _id, usuario }))) {
    throw new HttpError(404, "Notificación no encontrada.");
  }
}

export async function marcarTodasLeidas(usuario: Types.ObjectId) {
  await Notificacion.updateMany({ usuario, leidaEn: null }, { $currentDate: { leidaEn: true } });
}
