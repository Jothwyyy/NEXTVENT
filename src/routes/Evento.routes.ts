import { Router } from "express";
import { escanear, listarDelEvento, registrarManual } from "../controllers/Asistencia.controller";
import type { RequestHandler } from "express";
import { cancelar, consultarPropio, consultarPublicado, crear, editar, finalizar, listarPropios, listarPublicados, publicar } from "../controllers/Evento.controller";
import { autenticar, exigirOrganizador, exigirParticipante, noAlmacenar } from "../middlewares/auth.middleware";
import { enviadas, enviar } from "../controllers/Invitacion.controller";
import { estadisticas, exportarCsv, resumen } from "../controllers/Reporte.controller";

export function crearEventoRouter(reservar: RequestHandler) {
  const router = Router();
  router.get("/", listarPublicados);
  router.get("/:id", consultarPublicado);
  router.post("/", autenticar, exigirOrganizador, crear);
  router.patch("/:id", autenticar, exigirOrganizador, editar);
  router.post("/:id/publicar", autenticar, exigirOrganizador, publicar);
  router.post("/:id/cancelar", autenticar, exigirOrganizador, cancelar);
  router.post("/:id/finalizar", autenticar, exigirOrganizador, finalizar);
  router.post("/:id/inscripciones", noAlmacenar, autenticar, exigirParticipante, reservar);
  router.get("/:id/inscripciones", noAlmacenar, autenticar, exigirOrganizador, listarDelEvento);
  router.post("/:id/asistencias/validar", noAlmacenar, autenticar, exigirOrganizador, escanear);
  router.post("/:id/asistencias/manual", noAlmacenar, autenticar, exigirOrganizador, registrarManual);
  return router;
}

export const organizadorRouter = Router();
organizadorRouter.use(noAlmacenar, autenticar, exigirOrganizador);
organizadorRouter.get("/eventos", listarPropios);
organizadorRouter.get("/resumen", resumen);
organizadorRouter.get("/eventos/:id", consultarPropio);
organizadorRouter.get("/eventos/:id/estadisticas", estadisticas);
organizadorRouter.get("/eventos/:id/inscripciones.csv", exportarCsv);
organizadorRouter.get("/eventos/:id/invitaciones", enviadas);
organizadorRouter.post("/eventos/:id/invitaciones", enviar);
