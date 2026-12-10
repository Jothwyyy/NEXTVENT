import express from "express";
import { crearApiRouter } from "./routes";
import { verificarOrigen } from "./middlewares/auth.middleware";
import { errorMiddleware } from "./middlewares/error.middleware";
import { crearServicioPases } from "./services/pase.service";

export function crearApp({ origenWeb, cookieSegura, claveQr, frontend }: { origenWeb: string; cookieSegura: boolean; claveQr: Buffer; frontend?: string }) {
  const app = express();
  app.use("/api", verificarOrigen(origenWeb), express.json(), crearApiRouter(cookieSegura, crearServicioPases(claveQr)));
  app.use("/api", (_req, res) => {
    res.status(404).json({ mensaje: "Ruta no encontrada." });
  });
  if (frontend) app.use(express.static(frontend));

  app.use((_req, res) => {
    res.status(404).json({ mensaje: "Ruta no encontrada." });
  });

  app.use(errorMiddleware);
  return app;
}
