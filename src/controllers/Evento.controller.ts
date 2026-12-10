import type { RequestHandler } from "express";
import { cuentaActual } from "../middlewares/auth.middleware";
import { cancelarEvento, consultarEvento, crearEvento, editarEvento, eventoPropio, eventoPublico, finalizarEvento, listarEventos, publicarEvento } from "../services/evento.service";

export const listarPublicados: RequestHandler = async (req, res) => {
  res.json((await listarEventos(req.query)).map(eventoPublico));
};

export const consultarPublicado: RequestHandler = async (req, res) => {
  res.json(eventoPublico(await consultarEvento(req.params.id)));
};

export const listarPropios: RequestHandler = async (req, res) => {
  res.json((await listarEventos(req.query, cuentaActual(res)._id)).map(eventoPropio));
};

export const consultarPropio: RequestHandler = async (req, res) => {
  res.json(eventoPropio(await consultarEvento(req.params.id, cuentaActual(res)._id)));
};

export const crear: RequestHandler = async (req, res) => {
  res.status(201).json(eventoPropio(await crearEvento(req.body, cuentaActual(res)._id)));
};

export const editar: RequestHandler = async (req, res) => {
  res.json(eventoPropio(await editarEvento(req.params.id, req.body, cuentaActual(res)._id)));
};

export const publicar: RequestHandler = async (req, res) => {
  res.json(eventoPropio(await publicarEvento(req.params.id, cuentaActual(res)._id)));
};

export const cancelar: RequestHandler = async (req, res) => {
  res.json(eventoPropio(await cancelarEvento(req.params.id, cuentaActual(res)._id)));
};

export const finalizar: RequestHandler = async (req, res) => {
  res.json(eventoPropio(await finalizarEvento(req.params.id, cuentaActual(res)._id)));
};
