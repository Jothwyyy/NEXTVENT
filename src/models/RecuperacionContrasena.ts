import { Schema, model } from "mongoose";

const recuperacionSchema = new Schema({
  usuario: { type: Schema.Types.ObjectId, ref: "Usuario", required: true },
  huella: { type: String, required: true, unique: true },
  expiraEn: { type: Date, required: true },
  usadaEn: Date,
}, { timestamps: true });

recuperacionSchema.index({ expiraEn: 1 }, { expireAfterSeconds: 0 });
recuperacionSchema.index({ usuario: 1, createdAt: -1 });

export const RecuperacionContrasena = model("RecuperacionContrasena", recuperacionSchema, "RecuperacionContrasena");
