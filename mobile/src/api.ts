export type Cuenta = { _id: string; nombre: string; email: string; rol: 'participante' | 'organizador' };
export type EstadoEvento = 'borrador' | 'publicado' | 'cancelado' | 'finalizado';
export type Visibilidad = 'publico' | 'invitacion';
export type ResumenEvento = {
  _id: string;
  titulo: string;
  fechaInicio: string;
  fechaFin: string;
  estado: EstadoEvento;
  fase: 'borrador' | 'cancelado' | 'proximo' | 'en_curso' | 'finalizado';
  visibilidad: Visibilidad;
  ubicacion: { nombre?: string; direccion: string; ciudad: string };
};
export type Evento = ResumenEvento & {
  descripcion: string;
  capacidad: number;
  categorias: string[];
  cuposDisponibles: number;
  inscripcionesAbiertas: boolean;
};
export type DatosEvento = Pick<Evento, 'titulo' | 'descripcion' | 'fechaInicio' | 'fechaFin' | 'ubicacion' | 'categorias' | 'capacidad'> & { visibilidad?: Visibilidad };
type Registro = { _id: string; estado: 'confirmada' | 'cancelada'; asistencia: { estado: 'pendiente' | 'registrada'; fechaAsistencia?: string } };
export type Inscripcion = Registro & { evento: ResumenEvento | null };
export type Inscrito = Registro & { usuario: Pick<Cuenta, '_id' | 'email' | 'nombre'> | null };
export type Invitacion = { _id: string; createdAt: string; evento: ResumenEvento | null; inscrito: boolean };
export type InvitacionEnviada = { _id: string; createdAt: string; email: string };
export type Notificacion = { _id: string; mensaje: string; createdAt: string; leidaEn?: string };
type ResumenOrganizador = { eventos: number; eventosPublicados: number; inscripcionesConfirmadas: number; asistenciasRegistradas: number };
type Estadisticas = { inscritosConfirmados: number; asistentes: number; lugaresDisponibles: number; porcentajeOcupacion: number; porcentajeAsistencia: number };
type Filtros = { categoria: string; desde: string; hasta: string };

export const base = (process.env.EXPO_PUBLIC_API_URL?.trim() || 'https://nextvent.vercel.app/api').replace(/\/+$/, '');
export const limite = 12;

export class EventoNoDisponible extends Error {}
export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string, public codigo?: string) { super(mensaje); }
}

async function consultar<T>(ruta: string, { signal, token, method, body, csv }: {
  signal?: AbortSignal; token?: string; method?: 'POST' | 'PATCH'; body?: object; csv?: boolean;
} = {}): Promise<T> {
  // React Native no implementa URL.parse en todas las versiones.
  if (!/^https?:\/\/(?:[\w.-]+|\[[\da-f:]+\])(?::\d+)?(?:\/[\w.-]+)*\/api$/i.test(base) ||
      (!base.startsWith('https://') && !(__DEV__ && base.startsWith('http://')))) {
    throw new Error('La URL de la API no es válida. Revisa EXPO_PUBLIC_API_URL.');
  }
  let respuesta: Response;
  try {
    respuesta = await fetch(`${base}${ruta}`, {
      signal, method, credentials: 'omit', body: body && JSON.stringify(body),
      headers: { Accept: csv ? 'text/csv, application/json' : 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('No se pudo conectar con NEXTVENT. Revisa tu conexión e inténtalo de nuevo.');
  }
  const json = respuesta.headers.get('content-type')?.includes('application/json');
  if (!method && respuesta.status === 404 && json && /^\/eventos\/[^/]+$/.test(ruta)) {
    throw new EventoNoDisponible('Este evento ya no está disponible.');
  }
  if (!respuesta.ok) {
    const datos = json ? await respuesta.json().catch(() => null) : null;
    const detalles = datos?.errores && typeof datos.errores === 'object' ? Object.values(datos.errores).filter(v => typeof v === 'string').join(' ') : '';
    throw new ErrorApi(respuesta.status, detalles || (typeof datos?.mensaje === 'string' ? datos.mensaje : 'No se pudo completar la solicitud. Inténtalo de nuevo.'), datos?.codigo);
  }
  if (respuesta.status === 204) return undefined as T;
  if (csv && respuesta.headers.get('content-type')?.includes('text/csv')) return respuesta.text() as Promise<T>;
  if (!json) {
    throw new Error('NEXTVENT no devolvió la respuesta esperada.');
  }
  return respuesta.json() as Promise<T>;
}

const pagina = (n: number) => `?pagina=${n}&limite=${limite}`;
const id = encodeURIComponent;
const propio = (evento: string) => `/organizador/eventos/${id(evento)}`;
const evento = (eventoId: string) => `/eventos/${id(eventoId)}`;

export const api = {
  registro: (nombre: string, email: string, password: string, rol: Cuenta['rol']) => consultar<Cuenta>('/auth/registro', { method: 'POST', body: { nombre, email, password, rol } }),
  recuperar: (email: string) => consultar<{ mensaje: string }>('/auth/recuperar', { method: 'POST', body: { email } }),
  login: (email: string, password: string) => consultar<{ cuenta: Cuenta; token: string }>('/auth/movil/login', { method: 'POST', body: { email, password } }),
  logout: (token: string) => consultar<void>('/auth/movil/logout', { method: 'POST', token }),
  cuenta: (token: string, signal?: AbortSignal) => consultar<Cuenta>('/me', { token, signal }),
  actualizarCuenta: (token: string, nombre: string, email: string) => consultar<Cuenta>('/me', { method: 'PATCH', token, body: { nombre, email } }),
  catalogo: (pagina: number, texto: string, disponible: boolean, signal: AbortSignal, filtros?: Filtros) => {
    const params = new URLSearchParams({ pagina: String(pagina), limite: String(limite) });
    if (texto) params.set('q', texto);
    if (disponible) params.set('disponible', 'true');
    if (filtros) for (const [campo, valor] of Object.entries(filtros)) if (valor) params.set(campo, valor);
    return consultar<Evento[]>(`/eventos?${params}`, { signal });
  },
  evento: (eventoId: string, signal: AbortSignal) => consultar<Evento>(evento(eventoId), { signal }),
  reservar: (token: string, eventoId: string) => consultar<{ _id: string }>(`${evento(eventoId)}/inscripciones`, { token, method: 'POST' }),
  inscripciones: (token: string, n: number, signal: AbortSignal) => consultar<Inscripcion[]>(`/me/inscripciones${pagina(n)}`, { token, signal }),
  cancelarInscripcion: (token: string, inscripcion: string) => consultar<unknown>(`/inscripciones/${id(inscripcion)}/cancelar`, { token, method: 'POST' }),
  pase: (token: string, inscripcion: string, signal: AbortSignal) => consultar<{ imagen: string }>(`/inscripciones/${id(inscripcion)}/qr`, { token, signal }),
  invitaciones: (token: string, n: number, signal: AbortSignal) => consultar<Invitacion[]>(`/me/invitaciones${pagina(n)}`, { token, signal }),
  eventoInvitado: (token: string, eventoId: string, signal: AbortSignal) => consultar<Evento>(`/me/invitaciones/${id(eventoId)}/evento`, { token, signal }),
  notificaciones: (token: string, n: number, signal: AbortSignal) => consultar<{ items: Notificacion[]; noLeidas: number }>(`/me/notificaciones${pagina(n)}`, { token, signal }),
  leerNotificacion: (token: string, notificacion: string) => consultar<void>(`/me/notificaciones/${id(notificacion)}/leer`, { token, method: 'PATCH' }),
  leerTodas: (token: string) => consultar<void>('/me/notificaciones/leer', { token, method: 'POST' }),
  resumen: (token: string, signal: AbortSignal) => consultar<ResumenOrganizador>('/organizador/resumen', { token, signal }),
  organizados: (token: string, n: number, signal: AbortSignal) => consultar<Evento[]>(`/organizador/eventos${pagina(n)}`, { token, signal }),
  propio: (token: string, eventoId: string, signal: AbortSignal) => consultar<Evento>(propio(eventoId), { token, signal }),
  guardar: (token: string, body: DatosEvento, eventoId?: string) => consultar<Evento>(eventoId ? evento(eventoId) : '/eventos', { token, body, method: eventoId ? 'PATCH' : 'POST' }),
  cambiarEstado: (token: string, eventoId: string, accion: 'publicar' | 'cancelar' | 'finalizar') => consultar<Evento>(`${evento(eventoId)}/${accion}`, { token, method: 'POST' }),
  enviados: (token: string, eventoId: string, n: number, signal: AbortSignal) => consultar<InvitacionEnviada[]>(`${propio(eventoId)}/invitaciones${pagina(n)}`, { token, signal }),
  invitar: (token: string, eventoId: string, email: string) => consultar<InvitacionEnviada>(`${propio(eventoId)}/invitaciones`, { token, method: 'POST', body: { email } }),
  inscritos: (token: string, eventoId: string, n: number, signal: AbortSignal) => consultar<Inscrito[]>(`${evento(eventoId)}/inscripciones${pagina(n)}`, { token, signal }),
  validar: (token: string, eventoId: string, codigo: string) => consultar<{ fechaAsistencia: string }>(`${evento(eventoId)}/asistencias/validar`, { token, method: 'POST', body: { codigo } }),
  manual: (token: string, eventoId: string, inscripcionId: string) => consultar<{ fechaAsistencia: string }>(`${evento(eventoId)}/asistencias/manual`, { token, method: 'POST', body: { inscripcionId } }),
  estadisticas: (token: string, eventoId: string, signal: AbortSignal) => consultar<Estadisticas>(`${propio(eventoId)}/estadisticas`, { token, signal }),
  csv: (token: string, eventoId: string) => consultar<string>(`${propio(eventoId)}/inscripciones.csv`, { token, csv: true }),
};
