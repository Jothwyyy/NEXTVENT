import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { limite } from './api'
import type { EstadoEvento, FaseEvento, ResumenEvento } from './api'

const trazos = {
  arrow: 'M4 12h15m-6-6 6 6-6 6', back: 'M20 12H5m6 6-6-6 6-6',
  calendar: 'M7 3v4m10-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  pin: 'M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Zm6 0v10',
  scan: 'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4m3-4h10',
  plus: 'M12 5v14M5 12h14', check: 'm5 12 4 4L19 6',
  users: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m11-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3a4 4 0 0 1 0 7m5 9v-2a4 4 0 0 0-3-4',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.5 4.5 5 5',
  mail: 'M4 6h16v12H4zm0 1 8 6 8-6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  alert: 'M12 8v5m0 4h.01M10.3 4.4 3 17a2 2 0 0 0 1.7 3h14.6a2 2 0 0 0 1.7-3L13.7 4.4a2 2 0 0 0-3.4 0Z',
} as const

export function Icon({ name, size = 20 }: { name: keyof typeof trazos; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={trazos[name]}/></svg>
}

export function Marca() {
  return <span className="marca"><span className="marca-simbolo" aria-hidden="true"><i /><i /></span>NEXTVENT<span className="marca-punto">.</span></span>
}

export function Cabecera({ etiqueta, titulo, descripcion, acciones }: { etiqueta: string; titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return <header className="cabecera"><div><p className="etiqueta">{etiqueta}</p><h1 tabIndex={-1}>{titulo}</h1>{descripcion && <p className="secundario">{descripcion}</p>}</div>{acciones && <div className="acciones">{acciones}</div>}</header>
}

export function Aviso({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={`aviso ${error ? 'aviso-error' : ''}`} role={error ? 'alert' : 'status'}><Icon name={error ? 'alert' : 'check'} size={19}/><span>{children}</span></div>
}

export function EstadoVacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return <div className="vacio"><span className="vacio-icono"><Icon name="calendar" /></span><h2>{titulo}</h2>{children}</div>
}

const estados: Record<FaseEvento, string> = { proximo: 'Próximo', en_curso: 'En curso', finalizado: 'Finalizado', borrador: 'Borrador', cancelado: 'Cancelado' }
export function Estado({ estado, fase }: { estado: EstadoEvento; fase?: FaseEvento }) {
  const visual = estado === 'publicado' ? fase ?? 'proximo' : estado
  return <span className={`estado estado-${visual}`}>{estados[visual]}</span>
}
const diaLargo = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeStyle: 'short' })
const diaCorto = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' })
export const fecha = (iso: string) => diaLargo.format(new Date(iso))
export const fechaCorta = (iso: string) => diaCorto.format(new Date(iso))
export function DatosBasicos({ evento }: { evento: ResumenEvento }) {
  return <ul className="metadatos"><li><Icon name="calendar" size={17}/><time dateTime={evento.fechaInicio}>{fecha(evento.fechaInicio)}</time></li><li><Icon name="pin" size={17}/><span>{[evento.ubicacion.nombre, evento.ubicacion.ciudad].filter(Boolean).join(' · ')}</span></li></ul>
}

export function Paginacion({ pagina, cantidad, cambiar }: { pagina: number; cantidad: number; cambiar: (n: number) => void }) {
  if (pagina === 1 && cantidad < limite) return null
  return <nav className="paginacion" aria-label="Paginación"><button className="boton secundario-boton" disabled={pagina <= 1} onClick={() => cambiar(pagina - 1)}>Anterior</button><span>Página {pagina}</span><button className="boton secundario-boton" disabled={cantidad < limite} onClick={() => cambiar(pagina + 1)}>Siguiente</button></nav>
}

export function mensaje(error: unknown) { return error instanceof Error ? error.message : 'No se pudo completar la operación.' }

export function useConsulta<T>(cargar: (signal: AbortSignal) => Promise<T>) {
  const [estado, setEstado] = useState<{ datos?: T; error?: string }>({})
  const [revision, setRevision] = useState(0)
  const cargarRef = useRef(cargar)
  useEffect(() => { cargarRef.current = cargar }, [cargar])
  useEffect(() => {
    const control = new AbortController()
    cargarRef.current(control.signal).then(
      datos => { if (!control.signal.aborted) setEstado({ datos }) },
      error => { if (!control.signal.aborted) setEstado({ error: mensaje(error) }) },
    )
    return () => control.abort()
  }, [revision])
  return { ...estado, recargar: () => { setEstado({}); setRevision(n => n + 1) } }
}

export function Resultado<T>({ consulta, children }: { consulta: ReturnType<typeof useConsulta<T>>; children: (datos: T) => ReactNode }) {
  if (consulta.error) return <div className="bloque"><Aviso error>{consulta.error}</Aviso><button className="boton secundario-boton" onClick={consulta.recargar}>Reintentar</button></div>
  if (consulta.datos === undefined) return <p className="cargando" role="status">Cargando…</p>
  return children(consulta.datos)
}

export function useAccion() {
  const bloqueo = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  async function ejecutar(accion: () => Promise<void>) {
    if (bloqueo.current) return
    bloqueo.current = true
    setOcupado(true)
    setError('')
    try { await accion() } catch (error) { setError(mensaje(error)) }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  return { ocupado, error, ejecutar, limpiarError: () => setError('') }
}

export function enviar(evento: FormEvent<HTMLFormElement>) {
  evento.preventDefault()
  return new FormData(evento.currentTarget)
}

export const ir = (ruta: string) => { window.location.hash = ruta }
