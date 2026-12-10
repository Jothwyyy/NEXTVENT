import type { CookieOptions, RequestHandler } from "express";
import { cookieSesion, cuentaActual, leerTokenMovil, leerTokenSesion } from "../middlewares/auth.middleware";
import { actualizarPerfil, crearSesion, registrarCuenta, restablecerContrasena, revocarSesion, solicitarRecuperacion, verificarCredenciales } from "../services/auth.service";
import { leerDatos } from "../utils/entrada";

export function crearAuthController(cookieSegura: boolean): Record<"registrar" | "iniciarSesion" | "cerrarSesion" | "iniciarSesionMovil" | "cerrarSesionMovil" | "recuperar" | "restablecer", RequestHandler> {
  const opciones: CookieOptions = { httpOnly: true, sameSite: "lax", secure: cookieSegura, path: "/api" };

  return {
    registrar: async (req, res) => {
      const cuenta = await registrarCuenta(leerDatos(req.body, ["nombre", "email", "password", "rol"]));
      res.status(201).json(cuenta);
    },
    iniciarSesion: async (req, res) => {
      const { email, password } = leerDatos(req.body, ["email", "password"]);
      const cuenta = await verificarCredenciales(email, password);
      const { token, expiraEn } = await crearSesion(cuenta._id, leerTokenSesion(req));
      res.set("Cache-Control", "no-store").cookie(cookieSesion, token, { ...opciones, expires: expiraEn }).json(cuenta);
    },
    cerrarSesion: async (req, res) => {
      await revocarSesion(leerTokenSesion(req));
      res.clearCookie(cookieSesion, opciones).status(204).end();
    },
    iniciarSesionMovil: async (req, res) => {
      const { email, password } = leerDatos(req.body, ["email", "password"]);
      const cuenta = await verificarCredenciales(email, password);
      const { token, expiraEn } = await crearSesion(cuenta._id, undefined, "movil");
      res.json({ cuenta, token, expiraEn });
    },
    cerrarSesionMovil: async (req, res) => {
      await revocarSesion(leerTokenMovil(req), "movil");
      res.status(204).end();
    },
    recuperar: async (req, res) => {
      const { email } = leerDatos(req.body, ["email"]);
      await solicitarRecuperacion(email);
      res.status(202).json({ mensaje: "Si el correo pertenece a una cuenta, recibirá instrucciones para restablecer la contraseña." });
    },
    restablecer: async (req, res) => {
      const { token, password } = leerDatos(req.body, ["token", "password"]);
      await restablecerContrasena(token, password);
      res.status(204).end();
    },
  };
}

export const consultarCuenta: RequestHandler = (_req, res) => {
  res.json(cuentaActual(res));
};

export const actualizarCuenta: RequestHandler = async (req, res) => {
  res.json(await actualizarPerfil(cuentaActual(res)._id, leerDatos(req.body, ["nombre", "email"])));
};
