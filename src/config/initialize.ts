import mongoose from "mongoose";
import { connectDatabase, verificarSoporteTransacciones } from "./database";
import { Asistencia } from "../models/Asistencia";
import { Evento } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { Invitacion } from "../models/Invitacion";
import { Notificacion } from "../models/Notificacion";
import { RecuperacionContrasena } from "../models/RecuperacionContrasena";
import { Sesion } from "../models/Sesion";
import { Usuario } from "../models/Usuario";

let inicializacion: Promise<void> | undefined;

export function inicializarBackend(): Promise<void> {
  if (!inicializacion) {
    inicializacion = (async () => {
      if (mongoose.connection.readyState !== 1) await connectDatabase();
      await verificarSoporteTransacciones();
      await Promise.all([
        Usuario.init(), Evento.init(), Sesion.init(), Inscripcion.init(), Asistencia.init(),
        Invitacion.init(), Notificacion.init(), RecuperacionContrasena.init(),
      ]);
    })().catch((error: unknown) => {
      inicializacion = undefined;
      throw error;
    });
  }
  return inicializacion;
}
