import type { ClientSession, HydratedDocument, Types } from "mongoose";
import { Evento } from "../models/Evento";
import type { EventoData } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { Invitacion } from "../models/Invitacion";
import { Notificacion } from "../models/Notificacion";
import { leerPaginacion, validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";
import { transaccion } from "../utils/transaccion";
import type { ServicioPases } from "./pase.service";
import type { Cuenta } from "./auth.service";
import { crearNotificacion } from "./notificacion.service";

type EventoDoc = HydratedDocument<EventoData>;

async function ajustarCupos(evento: EventoDoc, cambio: 1 | -1, sesion: ClientSession) {
  const ocupados = { $ifNull: ["$cuposOcupados", 0] };
  // La fecha y el contador se comprueban en la escritura, no solo en la lectura previa.
  // Cambiar __v impide que una edición leída antes de la reserva reduzca el cupo en uso.
  const resultado = await Evento.updateOne({
    _id: evento._id,
    estado: "publicado",
    $expr: { $and: [
      { $gt: ["$fechaInicio", "$$NOW"] },
      cambio === 1 ? { $lt: [ocupados, "$capacidad"] } : { $gt: [ocupados, 0] },
    ] },
  }, { $inc: { cuposOcupados: cambio, __v: 1 } }, { session: sesion });

  if (resultado.matchedCount === 0) {
    if (cambio === 1 && evento.fechaInicio.getTime() > Date.now() && evento.cuposOcupados >= evento.capacidad) {
      throw new HttpError(409, "No quedan cupos para este evento.");
    }
    throw new HttpError(409, cambio === 1 ? "La inscripción está cerrada." : "No se puede cancelar esta inscripción.");
  }
}

export function reservarCupo(idEvento: unknown, cuenta: Pick<Cuenta, "_id" | "email">, pases: ServicioPases) {
  const _id = validarId(idEvento);
  const usuario = cuenta._id;
  return transaccion(async (sesion) => {
    const evento = await Evento.findOne({ _id, estado: "publicado" }).session(sesion);
    if (!evento || (evento.visibilidad === "invitacion" && !(await Invitacion.exists({ evento: _id, email: cuenta.email }).session(sesion)))) {
      throw new HttpError(404, "Evento no encontrado.");
    }
    const existente = await Inscripcion.findOne({ usuario, evento: evento._id }).session(sesion);
    if (existente?.estado === "confirmada") throw new HttpError(409, "Ya tienes una inscripción confirmada.");

    await ajustarCupos(evento, 1, sesion);
    const inscripcion = existente ?? new Inscripcion({ usuario, evento: evento._id });
    inscripcion.estado = "confirmada";
    inscripcion.confirmadaEn = new Date();
    inscripcion.set("canceladaEn", undefined);
    const { qrCifrado, qrHuella } = pases.emitir(inscripcion._id);
    inscripcion.set({ qrCifrado, qrHuella });
    await inscripcion.save({ session: sesion });
    await crearNotificacion(usuario, "inscripcion_confirmada", `Tu inscripción a «${evento.titulo}» está confirmada.`, evento._id, sesion);
    return { inscripcion, nueva: !existente };
  });
}

export function cancelarInscripcion(idInscripcion: unknown, usuario: Types.ObjectId) {
  const _id = validarId(idInscripcion);
  return transaccion(async (sesion) => {
    const inscripcion = await Inscripcion.findOne({ _id, usuario }).session(sesion);
    if (!inscripcion) throw new HttpError(404, "Inscripción no encontrada.");
    if (inscripcion.estado === "cancelada") return inscripcion;

    const evento = await Evento.findOne({ _id: inscripcion.evento, estado: "publicado" }).session(sesion);
    if (!evento) throw new HttpError(409, "El evento ya no admite cancelaciones de inscripciones.");
    await ajustarCupos(evento, -1, sesion);
    inscripcion.estado = "cancelada";
    inscripcion.canceladaEn = new Date();
    inscripcion.set("qrCifrado", undefined);
    return inscripcion.save({ session: sesion });
  });
}

export function listarInscripciones(usuario: Types.ObjectId, query: Record<string, unknown>) {
  const { salto, limite } = leerPaginacion(query);
  return Inscripcion.find({ usuario }).sort({ updatedAt: -1, _id: -1 }).skip(salto).limit(limite)
    .populate<{ evento: EventoDoc | null }>("evento", "titulo fechaInicio fechaFin ubicacion estado visibilidad").exec();
}
