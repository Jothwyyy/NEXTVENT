import type { HydratedDocument, Types } from "mongoose";
import { Evento } from "../models/Evento";
import type { EventoData } from "../models/Evento";
import { Inscripcion } from "../models/Inscripcion";
import { Notificacion } from "../models/Notificacion";
import { leerDatos, leerPaginacion, validarId } from "../utils/entrada";
import { HttpError } from "../utils/http-error";
import { transaccion } from "../utils/transaccion";
import { notificarParticipantes } from "./notificacion.service";

type EventoDoc = HydratedDocument<EventoData>;
const camposEditables = ["titulo", "descripcion", "fechaInicio", "fechaFin", "ubicacion", "capacidad", "categorias", "visibilidad"];
const fechaIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

function datosEditables(body: unknown) {
  const datos = leerDatos(body, camposEditables);
  for (const campo of ["titulo", "descripcion"] as const) {
    if (campo in datos && typeof datos[campo] !== "string") throw new HttpError(400, `${campo} debe ser texto.`);
  }
  for (const campo of ["fechaInicio", "fechaFin"] as const) {
    const valor = datos[campo];
    if (campo in datos && (typeof valor !== "string" || !fechaIso.test(valor) || !Number.isFinite(Date.parse(valor)))) {
      throw new HttpError(400, `${campo} debe ser una fecha ISO 8601 con zona horaria.`);
    }
  }
  if ("capacidad" in datos && (typeof datos.capacidad !== "number" || !Number.isSafeInteger(datos.capacidad) || datos.capacidad < 1)) {
    throw new HttpError(400, "La capacidad debe ser un entero positivo.");
  }
  if ("categorias" in datos && (!Array.isArray(datos.categorias) || datos.categorias.some((categoria) => typeof categoria !== "string"))) {
    throw new HttpError(400, "Las categorías deben ser una lista de textos.");
  }
  if ("visibilidad" in datos && datos.visibilidad !== "publico" && datos.visibilidad !== "invitacion") {
    throw new HttpError(400, "El acceso debe ser público o por invitación.");
  }
  if ("ubicacion" in datos) {
    const ubicacion = leerDatos(datos.ubicacion, ["nombre", "direccion", "ciudad"]);
    if (typeof ubicacion.direccion !== "string" || typeof ubicacion.ciudad !== "string"
      || ("nombre" in ubicacion && typeof ubicacion.nombre !== "string")) {
      throw new HttpError(400, "La ubicación debe incluir dirección y ciudad como texto.");
    }
  }
  return datos;
}

export function eventoPublico(evento: EventoDoc) {
  const { _id, titulo, descripcion, fechaInicio, fechaFin, ubicacion, capacidad, estado, categorias, cuposOcupados, visibilidad } = evento;
  return {
    _id, titulo, descripcion, fechaInicio, fechaFin, ubicacion, capacidad, estado, categorias, visibilidad,
    cuposDisponibles: capacidad - cuposOcupados,
    inscripcionesAbiertas: estado === "publicado" && fechaInicio.getTime() > Date.now(),
    fase: faseEvento(evento, Date.now()),
  };
}

export function faseEvento(evento: Pick<EventoDoc, "estado" | "fechaInicio" | "fechaFin">, ahora = Date.now()) {
  if (evento.estado === "borrador" || evento.estado === "cancelado") return evento.estado;
  if (evento.estado === "finalizado" || evento.fechaFin.getTime() <= ahora) return "finalizado";
  if (evento.fechaInicio.getTime() <= ahora) return "en_curso";
  return "proximo";
}

export function eventoPropio(evento: EventoDoc) {
  return { ...eventoPublico(evento), organizador: evento.organizador, cuposOcupados: evento.cuposOcupados };
}

export function listarEventos(query: Record<string, unknown>, organizador?: Types.ObjectId) {
  const { limite, salto } = leerPaginacion(query);
  const filtro: Record<string, unknown> = organizador ? { organizador } : { estado: "publicado", visibilidad: { $ne: "invitacion" } };
  const and: Record<string, unknown>[] = [];
  const texto = query.q;
  if (texto !== undefined) {
    if (typeof texto !== "string" || texto.trim().length > 100) throw new HttpError(400, "La búsqueda debe tener hasta 100 caracteres.");
    if (texto.trim()) {
      const seguro = texto.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      and.push({ $or: [{ titulo: { $regex: seguro, $options: "i" } }, { descripcion: { $regex: seguro, $options: "i" } }] });
    }
  }
  if (query.categoria !== undefined) {
    if (typeof query.categoria !== "string" || query.categoria.trim().length > 60) throw new HttpError(400, "La categoría no es válida.");
    filtro.categorias = query.categoria.trim().toLocaleLowerCase("es");
  }
  const desde = parsearDia(query.desde, "desde");
  const hasta = parsearDia(query.hasta, "hasta");
  if (desde && hasta && desde > hasta) throw new HttpError(400, "La fecha desde debe ser anterior o igual a la fecha hasta.");
  if (desde || hasta) {
    filtro.fechaInicio = { ...(desde ? { $gte: desde } : {}), ...(hasta ? { $lt: new Date(hasta.getTime() + 86400000) } : {}) };
  }
  if (query.disponible !== undefined) {
    if (query.disponible !== "true" && query.disponible !== "false") throw new HttpError(400, "disponible debe ser true o false.");
    const disponible: Record<string, unknown> = { $expr: { $lt: [{ $ifNull: ["$cuposOcupados", 0] }, "$capacidad"] } };
    if (query.disponible === "true") {
      and.push({ estado: "publicado" }, { fechaInicio: { $gt: new Date() } }, disponible);
    } else {
      and.push({ $or: [
        { estado: { $ne: "publicado" } },
        { fechaInicio: { $lte: new Date() } },
        { $expr: { $gte: [{ $ifNull: ["$cuposOcupados", 0] }, "$capacidad"] } },
      ] });
    }
  }
  if (and.length) filtro.$and = and;
  return Evento.find(filtro)
    .sort({ fechaInicio: 1, _id: 1 }).skip(salto).limit(limite).exec();
}

function parsearDia(valor: unknown, campo: string): Date | undefined {
  if (valor === undefined) return undefined;
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) throw new HttpError(400, `${campo} debe tener formato AAAA-MM-DD.`);
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  if (!Number.isFinite(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) throw new HttpError(400, `${campo} no es una fecha válida.`);
  return fecha;
}

async function buscarEvento(id: unknown, organizador?: Types.ObjectId) {
  const _id = validarId(id);
  const evento = await Evento.findOne(organizador ? { _id, organizador } : { _id, estado: "publicado", visibilidad: { $ne: "invitacion" } });
  if (!evento) throw new HttpError(404, "Evento no encontrado.");
  return evento;
}

export const consultarEvento = buscarEvento;

export function crearEvento(body: unknown, organizador: Types.ObjectId) {
  return Evento.create({ ...datosEditables(body), organizador, estado: "borrador" });
}

export async function editarEvento(id: unknown, body: unknown, organizador: Types.ObjectId) {
  const evento = await buscarEvento(id, organizador);
  if (evento.estado !== "borrador" && (evento.estado !== "publicado" || evento.fechaInicio.getTime() <= Date.now())) {
    throw new HttpError(409, "Este evento ya no se puede editar.");
  }
  const datos = datosEditables(body);
  if (evento.estado !== "borrador" && "visibilidad" in datos && datos.visibilidad !== evento.visibilidad) {
    throw new HttpError(409, "Solo los borradores pueden cambiar el tipo de acceso.");
  }
  const ubicacionNueva = datos.ubicacion as { nombre?: string; direccion: string; ciudad: string } | undefined;
  const aviso = [
    "fechaInicio" in datos && new Date(String(datos.fechaInicio)).getTime() !== evento.fechaInicio.getTime(),
    "fechaFin" in datos && new Date(String(datos.fechaFin)).getTime() !== evento.fechaFin.getTime(),
    ubicacionNueva !== undefined && [ubicacionNueva.nombre ?? "", ubicacionNueva.direccion.trim(), ubicacionNueva.ciudad.trim()].join("\0")
      !== [evento.ubicacion.nombre ?? "", evento.ubicacion.direccion, evento.ubicacion.ciudad].join("\0"),
  ].some(Boolean);
  evento.set(datos);
  if (evento.capacidad < evento.cuposOcupados) {
    throw new HttpError(409, "La capacidad no puede ser inferior a los cupos ocupados.");
  }
  if (evento.estado === "publicado" && evento.fechaInicio.getTime() <= Date.now()) {
    throw new HttpError(409, "Un evento publicado debe conservar una fecha de inicio futura al editarse.");
  }
  await evento.validate();
  return transaccion(async (sesion) => {
    await evento.save({ session: sesion });
    if (aviso && evento.estado === "publicado") {
      const inscritos = await Inscripcion.find({ evento: evento._id, estado: "confirmada" }).select("usuario").session(sesion).lean();
      await notificarParticipantes(inscritos.map(({ usuario }) => usuario), "evento_modificado", `Se actualizó la fecha o ubicación de «${evento.titulo}».`, evento._id, sesion);
    }
    return evento;
  });
}

export async function publicarEvento(id: unknown, organizador: Types.ObjectId) {
  const evento = await buscarEvento(id, organizador);
  if (evento.estado === "publicado") return evento;
  if (evento.estado !== "borrador" || evento.fechaInicio.getTime() <= Date.now()) {
    throw new HttpError(409, "Solo se puede publicar un borrador que aún no inicia.");
  }
  evento.estado = "publicado";
  return evento.save();
}

export function cancelarEvento(id: unknown, organizador: Types.ObjectId) {
  const _id = validarId(id);
  return transaccion(async (sesion) => {
    const actual = await Evento.findOne({ _id, organizador }).session(sesion);
    if (!actual) throw new HttpError(404, "Evento no encontrado.");
    if (actual.estado === "cancelado") return actual;

    const inscritos = await Inscripcion.find({ evento: actual._id, estado: "confirmada" }).select("usuario").session(sesion).lean();
    const evento = await Evento.findOneAndUpdate({ _id, organizador, $or: [
      { estado: "borrador" },
      { estado: "publicado", $expr: { $gt: ["$fechaInicio", "$$NOW"] } },
    ] }, { $set: { estado: "cancelado", cuposOcupados: 0 }, $inc: { __v: 1 } }, { returnDocument: "after", session: sesion });
    if (!evento) throw new HttpError(409, "Solo se puede cancelar un borrador o un evento publicado que aún no inicia.");

    await Inscripcion.updateMany({ evento: evento._id, estado: "confirmada" }, {
      $set: { estado: "cancelada" },
      $currentDate: { canceladaEn: true },
      $unset: { qrCifrado: 1 },
    }, { session: sesion });
    await notificarParticipantes(inscritos.map(({ usuario }) => usuario), "evento_cancelado", `Se canceló el evento «${evento.titulo}».`, evento._id, sesion);
    return evento;
  });
}

export async function finalizarEvento(id: unknown, organizador: Types.ObjectId) {
  const _id = validarId(id);
  const evento = await Evento.findOneAndUpdate({
    _id, organizador, estado: "publicado", $expr: { $lte: ["$fechaFin", "$$NOW"] },
  }, { $set: { estado: "finalizado" }, $inc: { __v: 1 } }, { returnDocument: "after" });
  if (evento) return evento;

  const actual = await buscarEvento(_id, organizador);
  if (actual.estado === "finalizado") return actual;
  throw new HttpError(409, "Solo se puede finalizar un evento publicado cuando termina su horario.");
}
