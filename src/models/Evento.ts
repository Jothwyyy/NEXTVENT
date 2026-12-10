import { Schema, model } from "mongoose"
import type { InferSchemaType } from "mongoose"

const ubicacionSchema = new Schema(
  {
    nombre: {
      type: String,
      trim: true,
    },
    direccion: {
      type: String,
      required: true,
      trim: true,
    },
    ciudad: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false },
);

const eventoSchema = new Schema(
  {
    titulo: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    descripcion: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    organizador: {
      type: Schema.Types.ObjectId,
      ref: "Usuario",
      required: true,
    },
    fechaInicio: {
      type: Date,
      required: true,
    },
    fechaFin: {
      type: Date,
      required: true,
      validate: {
        validator: function (this: { fechaInicio: Date }, value: Date): boolean {
          return value > this.fechaInicio;
        },
        message: "La fecha de fin debe ser posterior a la fecha de inicio.",
      },
    },
    ubicacion: {
      type: ubicacionSchema,
      required: true,
    },
    capacidad: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "La capacidad debe ser un número entero.",
      },
    },
    cuposOcupados: {
      type: Number,
      min: 0,
      validate: Number.isSafeInteger,
      default: 0,
      required: true,
    },
    estado: {
      type: String,
      enum: ["borrador", "publicado", "cancelado", "finalizado"],
      default: "borrador",
      required: true,
    },
    visibilidad: {
      type: String,
      enum: ["publico", "invitacion"] as const,
      default: "publico",
      required: true,
    },
    categorias: {
      type: [{ type: String, trim: true, lowercase: true }],
      default: [],
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

eventoSchema.index({ estado: 1, fechaInicio: 1, _id: 1 });
eventoSchema.index({ organizador: 1, fechaInicio: 1, _id: 1 });

export type EventoData = InferSchemaType<typeof eventoSchema>

export const Evento = model("Evento", eventoSchema, "Evento")
