import type { RequestHandler } from "express";
import { cuentaActual } from "../middlewares/auth.middleware";
import { csvInscripciones, estadisticasEvento, resumenOrganizador } from "../services/reporte.service";

export const resumen: RequestHandler = async (_req, res) => {
  res.json(await resumenOrganizador(cuentaActual(res)._id));
};

export const estadisticas: RequestHandler = async (req, res) => {
  res.json(await estadisticasEvento(req.params.id, cuentaActual(res)._id));
};

export const exportarCsv: RequestHandler = async (req, res) => {
  const filas = await csvInscripciones(req.params.id, cuentaActual(res)._id);
  res.status(200).set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="nextvent-evento-${req.params.id}.csv"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.write("\uFEFF");
  for await (const parte of filas) {
    if (!res.write(parte)) await new Promise<void>((resolve) => res.once("drain", resolve));
  }
  res.end();
};
