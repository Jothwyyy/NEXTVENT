import { Schema, model } from "mongoose"
import type { InferSchemaType } from "mongoose"

const asistenciaSchema = new Schema(
  {
    inscripcion: {
      type: Schema.Types.ObjectId,
      ref: "Inscripcion",
      required: true,
      unique: true,
    },
    fechaAsistencia: {
      type: Date,
      default: Date.now,
      required: true,
    },
    validadaPor: {
      type: Schema.Types.ObjectId,
      ref: "Usuario",
      required: true,
    },
    metodo: {
      type: String,
      enum: ["qr", "manual"] as const,
      default: "qr",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

export type AsistenciaData = InferSchemaType<typeof asistenciaSchema>

export const Asistencia = model("Asistencia", asistenciaSchema, "Asistencia")
