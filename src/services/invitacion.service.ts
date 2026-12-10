import { mongo } from "mongoose";
import type { Types } from "mongoose";
import { Evento } from "../models/Evento";
import type { EventoData } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { Invitacion } from "../models/Invitacion";
import { leerPaginacion, validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";
import { normalizarEmail } from "./auth.service";
import { eventoPublico, faseEvento } from "./evento.service";

export async function enviarInvitacion(id: unknown, organizador: Types.ObjectId, correo: unknown) {
  const evento = validarId(id);
  const email = normalizarEmail(correo);
  const propio = await Evento.findOne({ _id: evento, organizador });
  if (!propio) throw new HttpError(404, "Evento no encontrado.");
  if (propio.visibilidad !== "invitacion" || propio.estado !== "publicado" || propio.fechaInicio.getTime() <= Date.now()) {
    throw new HttpError(409, "Publica el evento por invitación y envía las invitaciones antes de su inicio.");
  }
  try {
    const { _id, createdAt } = await Invitacion.create({ evento, email });
    return { _id, email, createdAt };
  } catch (error) {
    if (error instanceof mongo.MongoServerError && error.code === 11000) {
      throw new HttpError(409, "Ya invitaste a este correo a este evento.");
    }
    throw error;
  }
}

export async function listarEnviadas(id: unknown, organizador: Types.ObjectId, query: Record<string, unknown>) {
  const evento = validarId(id);
  const { salto, limite } = leerPaginacion(query);
  if (!(await Evento.exists({ _id: evento, organizador }))) throw new HttpError(404, "Evento no encontrado.");
  return Invitacion.find({ evento }).select("email createdAt").sort({ createdAt: -1, _id: -1 }).skip(salto).limit(limite).lean();
}

type EventoInvitado = Pick<EventoData, "titulo" | "fechaInicio" | "fechaFin" | "ubicacion" | "estado" | "visibilidad"> & { _id: Types.ObjectId };

export async function listarRecibidas(email: string, usuario: Types.ObjectId, query: Record<string, unknown>) {
  const { salto, limite } = leerPaginacion(query);
  const invitaciones = await Invitacion.find({ email }).select("evento createdAt").sort({ createdAt: -1, _id: -1 }).skip(salto).limit(limite)
    .populate<{ evento: EventoInvitado | null }>("evento", "titulo fechaInicio fechaFin ubicacion estado visibilidad").lean();
  const eventos = invitaciones.flatMap(({ evento }) => evento ? [evento._id] : []);
  const confirmadas = eventos.length ? await Inscripcion.find({ usuario, estado: "confirmada", evento: { $in: eventos } }).select("evento").lean() : [];
  const confirmadasPorEvento = new Set(confirmadas.map(({ evento }) => String(evento)));
  return invitaciones.map(({ _id, evento, createdAt }) => ({
    _id, createdAt,
    evento: evento && { ...evento, fase: faseEvento(evento) },
    inscrito: !!evento && confirmadasPorEvento.has(String(evento._id)),
  }));
}

export async function consultarEventoInvitado(id: unknown, email: string) {
  const _id = validarId(id);
  if (!(await Invitacion.exists({ evento: _id, email }))) throw new HttpError(404, "Evento no encontrado.");
  const evento = await Evento.findOne({ _id, estado: "publicado", visibilidad: "invitacion" });
  if (!evento) throw new HttpError(404, "Evento no encontrado.");
  return eventoPublico(evento);
}
