import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { HttpError } from "../utils/http-error";

export const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ mensaje: error.message, codigo: error.codigo });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      mensaje: "Los datos enviados no son válidos.",
      errores: Object.fromEntries(
        Object.entries(error.errors).map(([campo, detalle]) => [campo, detalle.message]),
      ),
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({ mensaje: `Valor no válido para el campo ${error.path}.` });
    return;
  }

  if (error instanceof mongoose.Error.VersionError) {
    res.status(409).json({ mensaje: "El documento cambió. Recarga e intenta de nuevo." });
    return;
  }

  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    res.status(409).json({
      mensaje: "Ya existe un documento con esos datos únicos.",
      campos: Object.keys(error.keyPattern ?? {}),
    });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ mensaje: "El cuerpo no contiene un JSON válido." });
    return;
  }

  if (error instanceof Error && "status" in error && error.status === 413) {
    res.status(413).json({ mensaje: "El cuerpo de la petición es demasiado grande." });
    return;
  }

  console.error("Error no controlado:", error);
  res.status(500).json({ mensaje: "Ocurrió un error interno en el servidor." });
};
