import type { RequestHandler } from "express";
import { cuentaActual } from "../middlewares/auth.middleware";
import { listarInscritos, registrarAsistenciaManual, validarAsistencia } from "../services/asistencia.service";
import { leerDatos } from "../utils/entrada";

export const escanear: RequestHandler = async (req, res) => {
  const { codigo } = leerDatos(req.body, ["codigo"]);
  res.status(201).json(await validarAsistencia(req.params.id, cuentaActual(res)._id, codigo));
};

export const listarDelEvento: RequestHandler = async (req, res) => {
  res.json(await listarInscritos(req.params.id, cuentaActual(res)._id, req.query));
};

export const registrarManual: RequestHandler = async (req, res) => {
  const { inscripcionId } = leerDatos(req.body, ["inscripcionId"]);
  res.status(201).json(await registrarAsistenciaManual(req.params.id, cuentaActual(res)._id, inscripcionId));
};
