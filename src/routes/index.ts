import { Router } from "express";
import { actualizarCuenta, consultarCuenta } from "../controllers/Auth.controller";
import { cancelar, crearControladorPases, listarPropias } from "../controllers/Inscripcion.controller";
import { consultarInvitado, recibidas } from "../controllers/Invitacion.controller";
import { leerTodas, leerUna, listar as notificaciones } from "../controllers/Notificacion.controller";
import { autenticar, noAlmacenar } from "../middlewares/auth.middleware";
import type { ServicioPases } from "../services/pase.service";
import { crearAuthRouter } from "./auth.routes";
import { crearEventoRouter, organizadorRouter } from "./Evento.routes";

export function crearApiRouter(cookieSegura: boolean, pases: ServicioPases) {
  const router = Router();
  const { reservar, consultarQr } = crearControladorPases(pases);
  router.use("/auth", crearAuthRouter(cookieSegura));
  router.get("/me", noAlmacenar, autenticar, consultarCuenta);
  router.patch("/me", noAlmacenar, autenticar, actualizarCuenta);
  router.get("/me/inscripciones", noAlmacenar, autenticar, listarPropias);
  router.get("/me/invitaciones", noAlmacenar, autenticar, recibidas);
  router.get("/me/invitaciones/:id/evento", noAlmacenar, autenticar, consultarInvitado);
  router.get("/me/notificaciones", noAlmacenar, autenticar, notificaciones);
  router.post("/me/notificaciones/leer", noAlmacenar, autenticar, leerTodas);
  router.patch("/me/notificaciones/:id/leer", noAlmacenar, autenticar, leerUna);
  router.post("/inscripciones/:id/cancelar", noAlmacenar, autenticar, cancelar);
  router.get("/inscripciones/:id/qr", noAlmacenar, autenticar, consultarQr);
  router.use("/eventos", crearEventoRouter(reservar));
  router.use("/organizador", organizadorRouter);
  return router;
}
