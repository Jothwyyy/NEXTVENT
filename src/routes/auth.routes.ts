import { Router } from "express";
import { crearAuthController } from "../controllers/Auth.controller";
import { noAlmacenar } from "../middlewares/auth.middleware";

export function crearAuthRouter(cookieSegura: boolean) {
  const router = Router();
  const controller = crearAuthController(cookieSegura);
  router.use(noAlmacenar);
  router.post("/registro", controller.registrar);
  router.post("/login", controller.iniciarSesion);
  router.post("/logout", controller.cerrarSesion);
  router.post("/movil/login", controller.iniciarSesionMovil);
  router.post("/movil/logout", controller.cerrarSesionMovil);
  router.post("/recuperar", controller.recuperar);
  router.post("/restablecer", controller.restablecer);

  return router;
}
