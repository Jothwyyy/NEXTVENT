import { isObjectIdOrHexString } from "mongoose";
import { HttpError } from "./http-error";

export function validarId(id: unknown): string {
  if (typeof id !== "string" || !isObjectIdOrHexString(id)) {
    throw new HttpError(400, "El id debe ser un ObjectId válido.");
  }
  return id;
}

export function leerDatos(body: unknown, campos: readonly string[]): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length === 0) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON no vacío.");
  }

  const datos = body as Record<string, unknown>;
  if (Object.keys(datos).some((campo) => !campos.includes(campo))) {
    throw new HttpError(400, "El cuerpo contiene campos no permitidos.");
  }
  return datos;
}

export function leerPaginacion(query: Record<string, unknown>) {
  const { limite = "20", pagina = "1" } = query;
  if (typeof limite !== "string" || typeof pagina !== "string" || !/^\d{1,2}$/.test(limite) || !/^\d{1,5}$/.test(pagina)
    || Number(limite) < 1 || Number(limite) > 50 || Number(pagina) < 1 || Number(pagina) > 10000) {
    throw new HttpError(400, "La página debe estar entre 1 y 10000 y el límite entre 1 y 50.");
  }
  return { limite: Number(limite), salto: (Number(pagina) - 1) * Number(limite) };
}
