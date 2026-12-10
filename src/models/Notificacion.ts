import { Schema, model } from "mongoose";

const notificacionSchema = new Schema({
  usuario: { type: Schema.Types.ObjectId, ref: "Usuario", required: true },
  evento: { type: Schema.Types.ObjectId, ref: "Evento" },
  tipo: { type: String, enum: ["inscripcion_confirmada", "evento_modificado", "evento_cancelado"] as const, required: true },
  mensaje: { type: String, required: true, maxlength: 500 },
  leidaEn: Date,
}, { timestamps: true });

notificacionSchema.index({ usuario: 1, createdAt: -1, _id: -1 });
notificacionSchema.index({ usuario: 1, leidaEn: 1 });

export const Notificacion = model("Notificacion", notificacionSchema, "Notificacion");
