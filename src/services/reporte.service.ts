import mongoose from "mongoose";
import type { Types } from "mongoose";
import { Asistencia } from "../models/Asistencia";
import { Evento } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";

export async function resumenOrganizador(organizador: Types.ObjectId) {
  const eventos = await Evento.find({ organizador }).select("_id capacidad cuposOcupados estado").lean();
  const ids = eventos.map(({ _id }) => _id);
  const inscripcionIds = ids.length ? await Inscripcion.find({ evento: { $in: ids }, estado: "confirmada" }).distinct("_id") : [];
  const [confirmadas, asistencias] = ids.length ? await Promise.all([
    Inscripcion.countDocuments({ evento: { $in: ids }, estado: "confirmada" }),
    Asistencia.countDocuments({ inscripcion: { $in: inscripcionIds } }),
  ]) : [0, 0];
  return {
    eventos: eventos.length,
    eventosPublicados: eventos.filter(({ estado }) => estado === "publicado").length,
    inscripcionesConfirmadas: confirmadas,
    asistenciasRegistradas: asistencias,
  };
}

export async function estadisticasEvento(id: unknown, organizador: Types.ObjectId) {
  const _id = validarId(id);
  const evento = await Evento.findOne({ _id, organizador }).select("capacidad cuposOcupados estado").lean();
  if (!evento) throw new HttpError(404, "Evento no encontrado.");
  const [confirmadas, totalAsistencias] = await Promise.all([
    Inscripcion.countDocuments({ evento: _id, estado: "confirmada" }),
    Asistencia.countDocuments({ inscripcion: { $in: await Inscripcion.find({ evento: _id, estado: "confirmada" }).distinct("_id") } }),
  ]);
  const porcentajeOcupacion = evento.capacidad ? Math.round((evento.cuposOcupados / evento.capacidad) * 10000) / 100 : 0;
  const porcentajeAsistencia = confirmadas ? Math.round((totalAsistencias / confirmadas) * 10000) / 100 : 0;
  return {
    inscritosConfirmados: confirmadas,
    asistentes: totalAsistencias,
    lugaresDisponibles: Math.max(0, evento.capacidad - evento.cuposOcupados),
    porcentajeOcupacion,
    porcentajeAsistencia,
  };
}

export async function csvInscripciones(id: unknown, organizador: Types.ObjectId): Promise<AsyncGenerator<string>> {
  const evento = validarId(id);
  if (!(await Evento.exists({ _id: evento, organizador }))) throw new HttpError(404, "Evento no encontrado.");
  return (async function* () {
    yield "inscripcion_id,nombre,email,estado_inscripcion,estado_asistencia,fecha_asistencia,metodo_asistencia\r\n";
    const cursor = Inscripcion.aggregate([
      { $match: { evento: new mongoose.Types.ObjectId(evento) } },
      { $sort: { _id: 1 } },
      { $lookup: { from: "Usuario", localField: "usuario", foreignField: "_id", as: "usuario" } },
      { $unwind: { path: "$usuario", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "Asistencia", localField: "_id", foreignField: "inscripcion", as: "asistencia" } },
      { $unwind: { path: "$asistencia", preserveNullAndEmptyArrays: true } },
      { $project: {
        _id: 1, estado: 1, nombre: "$usuario.nombre", email: "$usuario.email",
        fecha: "$asistencia.fechaAsistencia", metodo: "$asistencia.metodo",
      } },
    ]).cursor({ batchSize: 250 });
    for await (const fila of cursor) {
      const valores = [
        String(fila._id), fila.nombre ?? "", fila.email ?? "", fila.estado,
        fila.fecha ? "registrada" : "pendiente", fila.fecha?.toISOString() ?? "", fila.metodo ?? "",
      ];
      yield `${valores.map(celdaCsv).join(",")}\r\n`;
    }
  })();
}

function celdaCsv(valor: string) {
  const seguro = /^[=+@\-\t\r]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replace(/"/g, '""')}"`;
}
