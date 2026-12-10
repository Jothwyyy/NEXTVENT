import type { Types } from "mongoose";
import { Asistencia } from "../models/Asistencia";
import { Evento } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { leerPaginacion, validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";
import { transaccion } from "../utils/transaccion";
import { formatoQr, huellaQr } from "./pase.service";

const qrInvalido = () => new HttpError(400, "El código QR no es válido.", "QR_INVALIDO");
const qrUsado = () => new HttpError(409, "El pase ya fue utilizado.", "QR_YA_UTILIZADO");

export function validarAsistencia(idEvento: unknown, organizador: Types.ObjectId, codigo: unknown) {
  const _id = validarId(idEvento);
  if (typeof codigo !== "string" || !formatoQr.test(codigo)) throw qrInvalido();
  const qrHuella = huellaQr(codigo);

  return transaccion(async (sesion) => {
    const evento = await Evento.findOne({ _id, organizador }).session(sesion);
    if (!evento) throw new HttpError(404, "Evento no encontrado.");

    const inscripcion = await Inscripcion.findOne({ qrHuella }).session(sesion);
    if (!inscripcion) throw qrInvalido();
    if (!inscripcion.evento.equals(evento._id)) {
      throw new HttpError(409, "El pase pertenece a otro evento.", "QR_OTRO_EVENTO");
    }
    if (inscripcion.estado !== "confirmada") {
      throw new HttpError(409, "La inscripción está cancelada.", "INSCRIPCION_CANCELADA");
    }
    if (inscripcion.qrUsadoEn || await Asistencia.exists({ inscripcion: inscripcion._id }).session(sesion)) throw qrUsado();

    // Comparte la escritura del evento con cambios de estado y de cupo.
    const habilitado = await Evento.updateOne({
      _id, organizador, estado: "publicado",
      $expr: { $and: [{ $lte: ["$fechaInicio", "$$NOW"] }, { $gt: ["$fechaFin", "$$NOW"] }] },
    }, { $inc: { __v: 1 } }, { session: sesion, timestamps: false });
    if (habilitado.matchedCount === 0) {
      throw new HttpError(409, "El evento no está en su horario de acceso.", "ESCANEO_CERRADO");
    }

    const usado = await Inscripcion.findOneAndUpdate({ _id: inscripcion._id, qrHuella, estado: "confirmada", qrUsadoEn: null }, {
      $currentDate: { qrUsadoEn: true },
      $unset: { qrCifrado: 1 },
    }, { returnDocument: "after", session: sesion });
    if (!usado?.qrUsadoEn) throw qrUsado();

    const asistencia = new Asistencia({ inscripcion: usado._id, fechaAsistencia: usado.qrUsadoEn, validadaPor: organizador });
    await asistencia.save({ session: sesion });
    return { _id: asistencia._id, inscripcion: asistencia.inscripcion, fechaAsistencia: asistencia.fechaAsistencia };
  });
}

export function registrarAsistenciaManual(idEvento: unknown, organizador: Types.ObjectId, idInscripcion: unknown) {
  const eventoId = validarId(idEvento);
  const inscripcionId = validarId(idInscripcion);
  return transaccion(async (sesion) => {
    const evento = await Evento.findOne({ _id: eventoId, organizador }).session(sesion);
    if (!evento) throw new HttpError(404, "Evento no encontrado.");
    const inscripcion = await Inscripcion.findOne({ _id: inscripcionId, evento: eventoId, estado: "confirmada" }).session(sesion);
    if (!inscripcion) throw new HttpError(404, "No se encontró una inscripción confirmada de este evento.");
    if (inscripcion.qrUsadoEn || await Asistencia.exists({ inscripcion: inscripcion._id }).session(sesion)) throw qrUsado();

    const habilitado = await Evento.updateOne({
      _id: eventoId, organizador, estado: "publicado",
      $expr: { $and: [{ $lte: ["$fechaInicio", "$$NOW"] }, { $gt: ["$fechaFin", "$$NOW"] }] },
    }, { $inc: { __v: 1 } }, { session: sesion, timestamps: false });
    if (!habilitado.matchedCount) throw new HttpError(409, "El evento no está en su horario de acceso.", "ESCANEO_CERRADO");

    const actualizada = await Inscripcion.findOneAndUpdate({
      _id: inscripcion._id, evento: eventoId, estado: "confirmada", qrUsadoEn: null,
    }, { $currentDate: { qrUsadoEn: true }, $unset: { qrCifrado: 1 } }, { returnDocument: "after", session: sesion });
    if (!actualizada?.qrUsadoEn) throw qrUsado();
    const asistencia = new Asistencia({
      inscripcion: actualizada._id, fechaAsistencia: actualizada.qrUsadoEn, validadaPor: organizador, metodo: "manual",
    });
    await asistencia.save({ session: sesion });
    return { _id: asistencia._id, inscripcion: asistencia.inscripcion, fechaAsistencia: asistencia.fechaAsistencia, metodo: asistencia.metodo };
  });
}

export async function listarInscritos(idEvento: unknown, organizador: Types.ObjectId, query: Record<string, unknown>) {
  const evento = validarId(idEvento);
  const { salto, limite } = leerPaginacion(query);
  if (!(await Evento.exists({ _id: evento, organizador }))) throw new HttpError(404, "Evento no encontrado.");

  const inscripciones = await Inscripcion.find({ evento }).select("usuario estado confirmadaEn canceladaEn")
    .sort({ _id: 1 }).skip(salto).limit(limite)
    .populate<{ usuario: { _id: Types.ObjectId; nombre: string; email: string } | null }>("usuario", "nombre email");
  const asistencias = await Asistencia.find({ inscripcion: { $in: inscripciones.map(({ _id }) => _id) } })
    .select("inscripcion fechaAsistencia metodo").lean();
  const porInscripcion = new Map(asistencias.map((asistencia) => [String(asistencia.inscripcion), asistencia.fechaAsistencia]));
  return inscripciones.map(({ _id, usuario, estado, confirmadaEn, canceladaEn }) => ({
    _id,
    usuario: usuario && { _id: usuario._id, nombre: usuario.nombre, email: usuario.email },
    estado, confirmadaEn, canceladaEn,
    asistencia: porInscripcion.has(String(_id))
      ? { estado: "registrada", fechaAsistencia: porInscripcion.get(String(_id)) }
      : { estado: "pendiente" },
  }));
}
