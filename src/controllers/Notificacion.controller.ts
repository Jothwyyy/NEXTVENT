import type { RequestHandler } from "express";
import { cuentaActual } from "../middlewares/auth.middleware";
import { listarNotificaciones, marcarTodasLeidas, marcarNotificacionLeida } from "../services/notificacion.service";

export const listar: RequestHandler = async (req, res) => {
  res.json(await listarNotificaciones(cuentaActual(res)._id, req.query));
};

export const leerUna: RequestHandler = async (req, res) => {
  await marcarNotificacionLeida(req.params.id, cuentaActual(res)._id);
  res.status(204).end();
};

export const leerTodas: RequestHandler = async (_req, res) => {
  await marcarTodasLeidas(cuentaActual(res)._id);
  res.status(204).end();
};
