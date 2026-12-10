import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { Usuario } from "../models/Usuario";
import { normalizarEmail } from "../services/auth.service";
import { HttpError } from "../utils/http-error";

async function habilitarOrganizador(): Promise<void> {
  if (process.argv.length !== 3) throw new HttpError(400, "Uso: npm run rol:organizador -- correo@example.com");
  const email = normalizarEmail(process.argv[2]);
  try {
    await connectDatabase();
    const resultado = await Usuario.updateOne({ email }, { $set: { rol: "organizador" } });
    if (resultado.matchedCount === 0) throw new HttpError(404, "No existe una cuenta con ese correo.");
    console.log("La cuenta tiene el rol de organizador.");
  } finally {
    await mongoose.disconnect();
  }
}

habilitarOrganizador().catch((error: unknown) => {
  console.error(error instanceof HttpError ? error.message : "No se pudo conectar o actualizar la cuenta en MongoDB.");
  process.exitCode = 1;
});
