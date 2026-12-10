import type { RequestHandler } from "express";
import { cuentaActual } from "../middlewares/auth.middleware";
import { consultarEventoInvitado, enviarInvitacion, listarEnviadas, listarRecibidas } from "../services/invitacion.service";
import { leerDatos } from "../utils/entrada";

export const enviar: RequestHandler = async (req, res) => {
  const { email } = leerDatos(req.body, ["email"]);
  res.status(201).json(await enviarInvitacion(req.params.id, cuentaActual(res)._id, email));
};

export const enviadas: RequestHandler = async (req, res) => {
  res.json(await listarEnviadas(req.params.id, cuentaActual(res)._id, req.query));
};

export const recibidas: RequestHandler = async (req, res) => {
  const { email, _id } = cuentaActual(res);
  res.json(await listarRecibidas(email, _id, req.query));
};

export const consultarInvitado: RequestHandler = async (req, res) => {
  res.json(await consultarEventoInvitado(req.params.id, cuentaActual(res).email));
};
