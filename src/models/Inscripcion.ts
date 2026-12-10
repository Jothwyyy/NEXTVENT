import { Schema, model } from "mongoose"
import type { InferSchemaType } from "mongoose"

const inscripcionSchema = new Schema(
  {
    usuario: {
      type: Schema.Types.ObjectId,
      ref: "Usuario",
      required: true,
    },
    evento: {
      type: Schema.Types.ObjectId,
      ref: "Evento",
      required: true,
      index: true,
    },
    estado: {
      type: String,
      enum: ["confirmada", "cancelada"],
      default: "confirmada",
      required: true,
    },
    confirmadaEn: Date,
    canceladaEn: Date,
    qrHuella: { type: String, select: false },
    qrCifrado: { type: String, select: false },
    qrUsadoEn: Date,
  },
  {
    timestamps: true,
  },
);

inscripcionSchema.index({ usuario: 1, evento: 1 }, { unique: true });
inscripcionSchema.index({ usuario: 1, updatedAt: -1, _id: -1 });
inscripcionSchema.index({ evento: 1, _id: 1 });
inscripcionSchema.index({ qrHuella: 1 }, { unique: true, partialFilterExpression: { qrHuella: { $type: "string" } } });

export type InscripcionData = InferSchemaType<typeof inscripcionSchema>

export const Inscripcion = model("Inscripcion", inscripcionSchema, "Inscripcion")
