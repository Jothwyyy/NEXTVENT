import { Schema, model } from "mongoose";

const sesionSchema = new Schema({
  huella: { type: String, required: true, unique: true },
  usuario: { type: Schema.Types.ObjectId, ref: "Usuario", required: true },
  expiraEn: { type: Date, required: true },
  transporte: { type: String, enum: ["movil"] },
}, { timestamps: true });

sesionSchema.index({ expiraEn: 1 }, { expireAfterSeconds: 0 });

export const Sesion = model("Sesion", sesionSchema, "Sesion");
