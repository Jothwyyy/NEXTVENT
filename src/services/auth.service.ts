import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Types } from "mongoose";
import { Sesion } from "../models/Sesion";
import { roles, Usuario } from "../models/Usuario";
import type { UsuarioData } from "../models/Usuario";
import { HttpError } from "../utils/http-error";
import { RecuperacionContrasena } from "../models/RecuperacionContrasena";
import { config } from "../config/env";
import { enviarRecuperacionCorreo } from "./correo.service";
import { transaccion } from "../utils/transaccion";

const duracionSesionMs = 7 * 24 * 60 * 60 * 1000;
const maxDerivaciones = 4;
let derivaciones = 0;

// Limita la memoria dedicada a derivaciones simultáneas por proceso.
async function derivar(password: string, salt: Buffer): Promise<Buffer> {
  if (derivaciones >= maxDerivaciones) {
    throw new HttpError(503, "Demasiadas solicitudes de acceso. Intenta de nuevo.");
  }
  derivaciones++;
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, hash) => {
        if (error) reject(error);
        else resolve(hash);
      });
    });
  } finally {
    derivaciones--;
  }
}

export interface Cuenta {
  _id: Types.ObjectId;
  nombre: string;
  email: string;
  rol: UsuarioData["rol"];
}

function cuentaPublica(usuario: Cuenta): Cuenta {
  const { _id, nombre, email, rol } = usuario;
  return { _id, nombre, email, rol };
}

export function normalizarEmail(email: unknown): string {
  if (typeof email !== "string") throw new HttpError(400, "El correo no es válido.");
  const normalizado = email.trim().toLowerCase();
  if (normalizado.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(normalizado)) {
    throw new HttpError(400, "El correo no es válido.");
  }
  return normalizado;
}

function leerPassword(password: unknown, minimo: number): string {
  if (typeof password !== "string" || Buffer.byteLength(password) > 256 || [...password].length < minimo) {
    throw new HttpError(400, `La contraseña debe tener al menos ${minimo} caracteres y no superar 256 bytes.`);
  }
  return password;
}

export async function registrarCuenta(datos: Record<string, unknown>): Promise<Cuenta> {
  const email = normalizarEmail(datos.email);
  const password = leerPassword(datos.password, 8);
  const nombre = datos.nombre;
  const rol = datos.rol === undefined ? "participante" : roles.find((opcion) => opcion === datos.rol);
  if (typeof nombre !== "string" || nombre.trim().length < 2 || nombre.trim().length > 100) {
    throw new HttpError(400, "El nombre debe tener entre 2 y 100 caracteres.");
  }
  if (!rol) throw new HttpError(400, "Elige un rol válido: participante u organizador.");

  const salt = randomBytes(16);
  const hash = await derivar(password, salt);
  const passwordHash = `scrypt-v1$${salt.toString("hex")}$${hash.toString("hex")}`;
  const usuario = await Usuario.create({ nombre, email, passwordHash, rol });
  return cuentaPublica(usuario);
}

function huellaRecuperacion(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function solicitarRecuperacion(email: unknown): Promise<void> {
  const correo = normalizarEmail(email);
  if (!config.SMTP) throw new HttpError(503, "La recuperación de contraseña aún no está configurada.");
  const usuario = await Usuario.findOne({ email: correo });
  if (!usuario) return;

  const desde = new Date(Date.now() - 10 * 60 * 1000);
  const reciente = await RecuperacionContrasena.exists({ usuario: usuario._id, createdAt: { $gt: desde } });
  if (reciente) return;

  await RecuperacionContrasena.deleteMany({ usuario: usuario._id });
  const token = randomBytes(32).toString("base64url");
  const expiraEn = new Date(Date.now() + 30 * 60 * 1000);
  await RecuperacionContrasena.create({ usuario: usuario._id, huella: huellaRecuperacion(token), expiraEn });
  const enlace = `${config.WEB_ORIGIN}/#/restablecer?token=${encodeURIComponent(token)}`;
  try {
    await enviarRecuperacionCorreo(config.SMTP, correo, enlace);
  } catch (error) {
    await RecuperacionContrasena.deleteOne({ huella: huellaRecuperacion(token) });
    console.error("No se pudo enviar el correo de recuperación.", error instanceof Error ? error.message : "error desconocido");
  }
}

export async function restablecerContrasena(token: unknown, nuevaPassword: unknown): Promise<void> {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new HttpError(400, "El enlace de recuperación no es válido o ya venció.");
  }
  const password = leerPassword(nuevaPassword, 8);
  const recuperacion = await RecuperacionContrasena.findOne({ huella: huellaRecuperacion(token), expiraEn: { $gt: new Date() }, usadaEn: null });
  if (!recuperacion) throw new HttpError(400, "El enlace de recuperación no es válido o ya venció.");

  const salt = randomBytes(16);
  const hash = await derivar(password, salt);
  const passwordHash = `scrypt-v1$${salt.toString("hex")}$${hash.toString("hex")}`;
  await transaccion(async (sesion) => {
    const consumida = await RecuperacionContrasena.findOneAndUpdate({
      _id: recuperacion._id, expiraEn: { $gt: new Date() }, usadaEn: null,
    }, { $currentDate: { usadaEn: true } }, { returnDocument: "after", session: sesion });
    if (!consumida) throw new HttpError(400, "El enlace de recuperación no es válido o ya venció.");
    await Usuario.updateOne({ _id: consumida.usuario }, { $set: { passwordHash } }, { session: sesion });
    await Sesion.deleteMany({ usuario: consumida.usuario }, { session: sesion });
  });
}

export async function actualizarPerfil(id: Types.ObjectId, datos: Record<string, unknown>): Promise<Cuenta> {
  const cambios: Record<string, string> = {};
  if ("nombre" in datos) {
    if (typeof datos.nombre !== "string" || datos.nombre.trim().length < 2 || datos.nombre.trim().length > 100) {
      throw new HttpError(400, "El nombre debe tener entre 2 y 100 caracteres.");
    }
    cambios.nombre = datos.nombre.trim();
  }
  if ("email" in datos) cambios.email = normalizarEmail(datos.email);
  if (!Object.keys(cambios).length) throw new HttpError(400, "Indica el nombre o correo que quieres actualizar.");
  const usuario = await Usuario.findByIdAndUpdate(id, { $set: cambios }, { returnDocument: "after", runValidators: true });
  if (!usuario) throw new HttpError(404, "Cuenta no encontrada.");
  return cuentaPublica(usuario);
}

export async function verificarCredenciales(email: unknown, password: unknown): Promise<Cuenta> {
  const correo = normalizarEmail(email);
  const clave = leerPassword(password, 1);
  const usuario = await Usuario.findOne({ email: correo }).select("+passwordHash");
  const formato = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(usuario?.passwordHash ?? "");
  // Incluso si la cuenta no existe, se deriva una clave para reducir diferencias de tiempo.
  const salt = formato?.[1] ? Buffer.from(formato[1], "hex") : Buffer.alloc(16);
  const esperado = formato?.[2] ? Buffer.from(formato[2], "hex") : Buffer.alloc(64);
  const hash = await derivar(clave, salt);
  if (!timingSafeEqual(esperado, hash) || !formato || !usuario) {
    throw new HttpError(401, "Correo o contraseña incorrectos.");
  }
  return cuentaPublica(usuario);
}

function huella(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type TransporteSesion = "web" | "movil";

function filtroTransporte(transporte: TransporteSesion) {
  // Las sesiones web existentes no tienen este campo.
  return transporte === "movil" ? { transporte: "movil" as const } : { transporte: { $ne: "movil" as const } };
}

export async function crearSesion(usuario: Types.ObjectId, anterior?: string, transporte: TransporteSesion = "web") {
  await revocarSesion(anterior, transporte);
  const token = randomBytes(32).toString("base64url");
  const expiraEn = new Date(Date.now() + duracionSesionMs);
  await Sesion.create({ usuario, huella: huella(token), expiraEn, ...(transporte === "movil" && { transporte }) });
  return { token, expiraEn };
}

export async function revocarSesion(token: string | undefined, transporte: TransporteSesion = "web"): Promise<void> {
  if (token) await Sesion.deleteOne({ huella: huella(token), ...filtroTransporte(transporte) });
}

export async function buscarCuentaDeSesion(token: string | undefined, transporte: TransporteSesion = "web"): Promise<Cuenta | null> {
  if (!token) return null;
  const sesion = await Sesion.findOne({ huella: huella(token), expiraEn: { $gt: new Date() }, ...filtroTransporte(transporte) });
  if (!sesion) return null;
  const usuario = await Usuario.findById(sesion.usuario);
  return usuario ? cuentaPublica(usuario) : null;
}
