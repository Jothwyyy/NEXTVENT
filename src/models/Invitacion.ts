import { Schema, model } from "mongoose";

const invitacionSchema = new Schema({
  evento: { type: Schema.Types.ObjectId, ref: "Evento", required: true },
  email: { type: String, required: true, trim: true, lowercase: true },
}, { timestamps: true });

invitacionSchema.index({ evento: 1, email: 1 }, { unique: true });
invitacionSchema.index({ evento: 1, createdAt: -1, _id: -1 });
invitacionSchema.index({ email: 1, createdAt: -1, _id: -1 });

export const Invitacion = model("Invitacion", invitacionSchema, "Invitacion");
