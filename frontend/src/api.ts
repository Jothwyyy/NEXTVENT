export type Cuenta = { _id: string; nombre: string; email: string; rol: 'participante' | 'organizador' }
export type EstadoEvento = 'borrador' | 'publicado' | 'cancelado' | 'finalizado'
export type FaseEvento = 'borrador' | 'cancelado' | 'proximo' | 'en_curso' | 'finalizado'
export type Visibilidad = 'publico' | 'invitacion'
export type ResumenEvento = {
  _id: string; titulo: string; fechaInicio: string; fechaFin: string; estado: EstadoEvento; fase: FaseEvento; visibilidad: Visibilidad
  ubicacion: { nombre?: string; direccion: string; ciudad: string }
}
export type Evento = ResumenEvento & {
  descripcion: string; capacidad: number; categorias: string[]; cuposDisponibles: number
  inscripcionesAbiertas: boolean; cuposOcupados?: number
}
export type DatosEvento = Pick<Evento, 'titulo' | 'descripcion' | 'fechaInicio' | 'fechaFin' | 'ubicacion' | 'capacidad' | 'categorias'> & { visibilidad?: Visibilidad }
type Asistencia = { estado: 'pendiente' | 'registrada'; fechaAsistencia?: string }
type Registro = { _id: string; estado: 'confirmada' | 'cancelada'; asistencia: Asistencia }
export type Inscripcion = Registro & { evento: ResumenEvento | null }
export type Inscrito = Registro & { usuario: Pick<Cuenta, '_id' | 'email' | 'nombre'> | null }
export type InvitacionRecibida = { _id: string; createdAt: string; evento: ResumenEvento | null; inscrito: boolean }
export type InvitacionEnviada = { _id: string; createdAt: string; email: string }
export type Notificacion = { _id: string; tipo: 'inscripcion_confirmada' | 'evento_modificado' | 'evento_cancelado'; mensaje: string; evento?: string; leidaEn?: string; createdAt: string }
export type FiltrosCatalogo = { q: string; categoria: string; desde: string; hasta: string; disponible: string }
export type ResumenOrganizador = { eventos: number; eventosPublicados: number; inscripcionesConfirmadas: number; asistenciasRegistradas: number }
export type EstadisticasEvento = { inscritosConfirmados: number; asistentes: number; lugaresDisponibles: number; porcentajeOcupacion: number; porcentajeAsistencia: number }

export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string, public codigo?: string) { super(mensaje) }
}

const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')
async function pedir<T>(ruta: string, options: RequestInit = {}): Promise<T> {
  const destino = new URL(`${base}${ruta}`, window.location.origin)
  if (destino.origin !== window.location.origin) throw new Error('La API debe usar el mismo origen que NEXTVENT.')
  let respuesta: Response
  try {
    respuesta = await fetch(destino, {
      ...options, credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new Error('No se pudo conectar con NEXTVENT. Revisa tu conexión y vuelve a intentarlo.')
  }
  if (respuesta.status === 204) return undefined as T
  const datos = respuesta.headers.get('content-type')?.includes('application/json') ? await respuesta.json() : null
  if (!respuesta.ok) {
    if (respuesta.status === 401 && !ruta.startsWith('/auth/')) window.dispatchEvent(new Event('nextvent:sin-sesion'))
    const detalles = datos?.errores ? Object.values(datos.errores).filter((value): value is string => typeof value === 'string').join(' ') : ''
    throw new ErrorApi(respuesta.status, detalles || datos?.mensaje || 'No se pudo completar la solicitud.', datos?.codigo)
  }
  if (datos === null) throw new Error('La API no devolvió la respuesta esperada.')
  return datos as T
}

const escribir = (method: string, body?: object): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) })
export const limite = 12
const pagina = (n: number) => `?pagina=${n}&limite=${limite}`
export const api = {
  cuenta: (signal?: AbortSignal) => pedir<Cuenta>('/me', { signal }),
  registro: (nombre: string, email: string, password: string, rol: Cuenta['rol']) => pedir<Cuenta>('/auth/registro', escribir('POST', { nombre, email, password, rol })),
  login: (email: string, password: string) => pedir<Cuenta>('/auth/login', escribir('POST', { email, password })),
  logout: () => pedir<void>('/auth/logout', escribir('POST')),
  recuperar: (email: string) => pedir<{ mensaje: string }>('/auth/recuperar', escribir('POST', { email })),
  restablecer: (token: string, password: string) => pedir<void>('/auth/restablecer', escribir('POST', { token, password })),
  actualizarPerfil: (datos: { nombre: string; email: string }) => pedir<Cuenta>('/me', escribir('PATCH', datos)),
  catalogo: (n: number, filtros: FiltrosCatalogo, signal: AbortSignal) => {
    const params = new URLSearchParams({ pagina: String(n), limite: String(limite) })
    for (const [key, value] of Object.entries(filtros)) if (value) params.set(key, value)
    return pedir<Evento[]>(`/eventos?${params}`, { signal })
  },
  evento: (id: string, signal: AbortSignal) => pedir<Evento>(`/eventos/${id}`, { signal }),
  organizados: (n: number, signal: AbortSignal) => pedir<Evento[]>(`/organizador/eventos${pagina(n)}`, { signal }),
  propio: (id: string, signal: AbortSignal) => pedir<Evento>(`/organizador/eventos/${id}`, { signal }),
  guardar: (datos: DatosEvento, id?: string) => pedir<Evento>(id ? `/eventos/${id}` : '/eventos', escribir(id ? 'PATCH' : 'POST', datos)),
  cambiarEstado: (id: string, accion: 'publicar' | 'cancelar' | 'finalizar') => pedir<Evento>(`/eventos/${id}/${accion}`, escribir('POST')),
  inscripciones: (n: number, signal: AbortSignal) => pedir<Inscripcion[]>(`/me/inscripciones${pagina(n)}`, { signal }),
  reservar: (id: string) => pedir<{ _id: string }>(`/eventos/${id}/inscripciones`, escribir('POST')),
  cancelarInscripcion: (id: string) => pedir<unknown>(`/inscripciones/${id}/cancelar`, escribir('POST')),
  pase: (id: string, signal: AbortSignal) => pedir<{ imagen: string }>(`/inscripciones/${id}/qr`, { signal }),
  inscritos: (id: string, n: number, signal: AbortSignal) => pedir<Inscrito[]>(`/eventos/${id}/inscripciones${pagina(n)}`, { signal }),
  invitaciones: (n: number, signal: AbortSignal) => pedir<InvitacionRecibida[]>(`/me/invitaciones${pagina(n)}`, { signal }),
  eventoInvitado: (id: string, signal: AbortSignal) => pedir<Evento>(`/me/invitaciones/${id}/evento`, { signal }),
  invitacionesEnviadas: (id: string, n: number, signal: AbortSignal) => pedir<InvitacionEnviada[]>(`/organizador/eventos/${id}/invitaciones${pagina(n)}`, { signal }),
  invitar: (id: string, email: string) => pedir<InvitacionEnviada>(`/organizador/eventos/${id}/invitaciones`, escribir('POST', { email })),
  validar: (id: string, codigo: string) => pedir<{ fechaAsistencia: string }>(`/eventos/${id}/asistencias/validar`, escribir('POST', { codigo })),
  marcarAsistenciaManual: (id: string, inscripcionId: string) => pedir<{ fechaAsistencia: string }>(`/eventos/${id}/asistencias/manual`, escribir('POST', { inscripcionId })),
  notificaciones: (n: number, signal: AbortSignal) => pedir<{ items: Notificacion[]; noLeidas: number }>(`/me/notificaciones${pagina(n)}`, { signal }),
  leerNotificacion: (id: string) => pedir<void>(`/me/notificaciones/${id}/leer`, escribir('PATCH')),
  leerTodasNotificaciones: () => pedir<void>('/me/notificaciones/leer', escribir('POST')),
  resumenOrganizador: (signal: AbortSignal) => pedir<ResumenOrganizador>('/organizador/resumen', { signal }),
  estadisticasEvento: (id: string, signal: AbortSignal) => pedir<EstadisticasEvento>(`/organizador/eventos/${id}/estadisticas`, { signal }),
  async csv(id: string, signal: AbortSignal) {
    const respuesta = await fetch(`${base}/organizador/eventos/${id}/inscripciones.csv`, { signal, credentials: 'same-origin' })
    if (!respuesta.ok) throw new ErrorApi(respuesta.status, 'No se pudo exportar la lista.')
    return respuesta.blob()
  },
}
