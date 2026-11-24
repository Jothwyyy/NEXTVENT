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
  },
  {
    timestamps: true,
  },
);

inscripcionSchema.index({ usuario: 1, evento: 1 }, { unique: true });

export type InscripcionData = InferSchemaType<typeof inscripcionSchema>

export const Inscripcion = model("Inscripcion", inscripcionSchema)
