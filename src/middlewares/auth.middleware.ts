import type { Request, RequestHandler, Response } from "express";
import { buscarCuentaDeSesion } from "../services/auth.service";
import type { Cuenta } from "../services/auth.service";
import { HttpError } from "../utils/http-error";

export const cookieSesion = "nextvent_sesion";

export function leerTokenSesion(req: Request): string | undefined {
  for (const par of req.headers.cookie?.split(";") ?? []) {
    const coincidencia = /^nextvent_sesion=([A-Za-z0-9_-]{43})$/.exec(par.trim());
    if (coincidencia) return coincidencia[1];
  }
}

export function leerTokenMovil(req: Request): string | undefined {
  return /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.get("Authorization") ?? "")?.[1];
}

export function cuentaActual(res: Response): Cuenta {
  const cuenta = res.locals.cuenta as Cuenta | undefined;
  if (!cuenta) throw new HttpError(401, "Inicia sesión para continuar.");
  return cuenta;
}

export const autenticar: RequestHandler = async (req, res, next) => {
  const cookie = leerTokenSesion(req);
  if (req.get("Authorization") !== undefined) {
    if (cookie) throw new HttpError(401, "Usa un solo tipo de sesión.");
    res.locals.cuenta = await buscarCuentaDeSesion(leerTokenMovil(req), "movil");
  } else {
    res.locals.cuenta = await buscarCuentaDeSesion(cookie);
  }
  cuentaActual(res);
  next();
};

export const exigirOrganizador: RequestHandler = (_req, res, next) => {
  if (cuentaActual(res).rol !== "organizador") {
    throw new HttpError(403, "Esta operación requiere el rol de organizador.");
  }
  next();
};

export const exigirParticipante: RequestHandler = (_req, res, next) => {
  if (cuentaActual(res).rol !== "participante") {
    throw new HttpError(403, "Esta operación requiere el rol de participante.");
  }
  next();
};

export const noAlmacenar: RequestHandler = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};

export function verificarOrigen(origenPermitido: string): RequestHandler {
  return (req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origen = req.get("Origin");
      const sitio = req.get("Sec-Fetch-Site");
      if (origen !== undefined ? origen !== origenPermitido : sitio !== undefined && sitio !== "same-origin") {
        throw new HttpError(403, "Origen no permitido.");
      }
    }
    next();
  };
}
