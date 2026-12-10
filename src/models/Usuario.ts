import { Schema, model } from "mongoose"
import type { InferSchemaType } from "mongoose"

export const roles = ["participante", "organizador"] as const;

const usuarioSchema = new Schema(
  {
    nombre: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    rol: {
      type: String,
      enum: roles,
      default: "participante",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

export type UsuarioData = InferSchemaType<typeof usuarioSchema>

export const Usuario = model("Usuario", usuarioSchema, "Usuario")
