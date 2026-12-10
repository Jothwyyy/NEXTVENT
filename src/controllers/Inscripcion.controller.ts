import type { RequestHandler } from "express";
import { toDataURL } from "qrcode";
import { cuentaActual } from "../middlewares/auth.middleware";
import { cancelarInscripcion, listarInscripciones, reservarCupo } from "../services/inscripcion.service";
import type { ServicioPases } from "../services/pase.service";
import { HttpError } from "../utils/http-error";
import { faseEvento } from "../services/evento.service";

function sinDatos(body: unknown): void {
  if (body !== undefined && (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 0)) {
    throw new HttpError(400, "Esta operación no acepta campos en el cuerpo.");
  }
}

export function crearControladorPases(pases: ServicioPases): Record<"reservar" | "consultarQr", RequestHandler> {
  return {
    reservar: async (req, res) => {
      sinDatos(req.body);
      const { inscripcion, nueva } = await reservarCupo(req.params.id, cuentaActual(res), pases);
      const { _id, evento, estado, confirmadaEn } = inscripcion;
      res.status(nueva ? 201 : 200).json({ _id, evento, estado, confirmadaEn });
    },
    consultarQr: async (req, res) => {
      const token = await pases.consultar(req.params.id, cuentaActual(res)._id);
      const imagen = await toDataURL(token, { errorCorrectionLevel: "M", width: 320 });
      res.json({ imagen });
    },
  };
}

export const cancelar: RequestHandler = async (req, res) => {
  sinDatos(req.body);
  const { _id, evento, estado, confirmadaEn, canceladaEn } = await cancelarInscripcion(req.params.id, cuentaActual(res)._id);
  res.json({ _id, evento, estado, confirmadaEn, canceladaEn });
};

export const listarPropias: RequestHandler = async (req, res) => {
  const inscripciones = await listarInscripciones(cuentaActual(res)._id, req.query);
  res.json(inscripciones.map(({ _id, evento, estado, confirmadaEn, canceladaEn, qrUsadoEn }) => ({
    _id, estado, confirmadaEn, canceladaEn,
    asistencia: qrUsadoEn ? { estado: "registrada", fechaAsistencia: qrUsadoEn } : { estado: "pendiente" },
    evento: evento && {
      _id: evento._id, titulo: evento.titulo, estado: evento.estado, fase: faseEvento(evento), visibilidad: evento.visibilidad,
      fechaInicio: evento.fechaInicio, fechaFin: evento.fechaFin, ubicacion: evento.ubicacion,
    },
  })));
};
