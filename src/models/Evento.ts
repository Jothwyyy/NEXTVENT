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
      index: true,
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
    estado: {
      type: String,
      enum: ["borrador", "publicado", "cancelado", "finalizado"],
      default: "borrador",
      required: true,
    },
    categorias: {
      type: [{ type: String, trim: true, lowercase: true }],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

eventoSchema.index({ estado: 1, fechaInicio: 1 });

export type EventoData = InferSchemaType<typeof eventoSchema>

export const Evento = model("Evento", eventoSchema)
