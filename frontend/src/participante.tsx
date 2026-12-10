import { useRef, useState } from 'react'
import { api } from './api'
import type { Cuenta, Evento, FiltrosCatalogo, Inscripcion } from './api'
import { Aviso, Cabecera, DatosBasicos, EstadoVacio, fecha, fechaCorta, Icon, ir, Paginacion, Resultado, useAccion, useConsulta } from './ui'

export function Catalogo() {
  const lista = useRef<HTMLElement>(null)
  const [pagina, setPagina] = useState(1)
  const [filtros, setFiltros] = useState<FiltrosCatalogo>({ q: '', categoria: '', desde: '', hasta: '', disponible: '' })
  return <>
    <section className="portada" aria-labelledby="titulo-portada">
      <div className="portada-texto"><p className="etiqueta"><span className="punto"/> AGENDA ABIERTA <span className="portada-linea"/></p>
        <h1 id="titulo-portada">Lo mejor<br/>pasa <em>en vivo.</em></h1>
        <p className="portada-bajada">Descubre eventos que te mueven, reserva tu lugar y lleva tu pase contigo.</p>
        <button className="boton portada-boton" onClick={() => { lista.current?.focus({ preventScroll: true }); lista.current?.scrollIntoView({ block: 'start' }) }}>Explorar eventos <Icon name="arrow" size={18}/></button>
      </div>
      <div className="portada-foto" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}evento-nextfest.png`} alt=""/><div className="portada-marca"><Icon name="ticket" size={29}/></div><div className="portada-pie"><span>LA EXPERIENCIA ES EN VIVO</span><span>↗</span></div></div>
    </section>
    <section className="agenda" ref={lista} tabIndex={-1} aria-labelledby="titulo-agenda">
      <div className="titulo-seccion"><div><p className="etiqueta">ELIGE TU PRÓXIMA EXPERIENCIA</p><h2 id="titulo-agenda">Explora la agenda</h2></div><span className="rotulo"><Icon name="calendar" size={16}/> EVENTOS PUBLICADOS</span></div>
      <PaginaCatalogo key={`${pagina}:${JSON.stringify(filtros)}`} pagina={pagina} filtros={filtros} aplicar={setFiltros} cambiar={n => { setPagina(n); lista.current?.focus({ preventScroll: true }); lista.current?.scrollIntoView({ block: 'start' }) }}/>
    </section>
  </>
}

function PaginaCatalogo({ pagina, filtros, aplicar, cambiar }: { pagina: number; filtros: FiltrosCatalogo; aplicar: (filtros: FiltrosCatalogo) => void; cambiar: (n: number) => void }) {
  const [borrador, setBorrador] = useState(filtros)
  const [aplicados, setAplicados] = useState(filtros)
  const consulta = useConsulta(signal => api.catalogo(pagina, aplicados, signal))
  return <Resultado consulta={consulta}>{eventos => {
    return <>
      <form className="filtros-catalogo" onSubmit={event => { event.preventDefault(); aplicar(borrador); setAplicados(borrador); cambiar(1) }}>
        <label className="busqueda"><Icon name="search"/><span className="sr-only">Palabras clave</span><input type="search" placeholder="Buscar en nombre o descripción" value={borrador.q} onChange={event => setBorrador({ ...borrador, q: event.target.value })}/></label>
        <div className="filtros-detalle">
          <label>Categoría<input value={borrador.categoria} onChange={event => setBorrador({ ...borrador, categoria: event.target.value })} placeholder="Todas las categorías" maxLength={60}/></label>
          <label>Desde<input type="date" value={borrador.desde} onChange={event => setBorrador({ ...borrador, desde: event.target.value })}/></label>
          <label>Hasta<input type="date" value={borrador.hasta} onChange={event => setBorrador({ ...borrador, hasta: event.target.value })}/></label>
          <label>Disponibilidad<select value={borrador.disponible} onChange={event => setBorrador({ ...borrador, disponible: event.target.value })}><option value="">Todos</option><option value="true">Con lugares disponibles</option><option value="false">Sin lugares / fuera de fecha</option></select></label>
          <button className="boton secundario-boton" type="submit">Aplicar filtros</button>
        </div>
      </form>
      {eventos.length ? <div className="cuadricula">{eventos.map(evento => <TarjetaEvento key={evento._id} evento={evento}/>)}</div> : <EstadoVacio titulo={Object.values(aplicados).some(Boolean) ? 'No encontramos coincidencias' : pagina === 1 ? 'Aún no hay eventos publicados' : 'No hay más eventos'}><p>{Object.values(aplicados).some(Boolean) ? 'Prueba otras palabras o amplía los filtros de fecha y disponibilidad.' : pagina === 1 ? 'Vuelve pronto para descubrir las próximas experiencias.' : 'Puedes volver a la página anterior.'}</p></EstadoVacio>}
      <Paginacion pagina={pagina} cantidad={eventos.length} cambiar={cambiar}/>
    </>
  }}</Resultado>
}

function Disponibilidad({ evento }: { evento: Evento }) {
  const disponible = evento.inscripcionesAbiertas && evento.cuposDisponibles > 0
  const texto = !evento.inscripcionesAbiertas ? 'Inscripciones cerradas' : evento.cuposDisponibles <= 0 ? 'Cupo agotado' : `${evento.cuposDisponibles} ${evento.cuposDisponibles === 1 ? 'lugar disponible' : 'lugares disponibles'}`
  return <span className={`estado ${disponible ? 'estado-publicado' : 'estado-borrador'}`}>{texto}</span>
}

function TarjetaEvento({ evento }: { evento: Evento }) {
  return <article className="tarjeta evento-card"><div className="evento-franja"><span>{fechaCorta(evento.fechaInicio)}</span><Icon name="ticket" size={27}/></div><div className="evento-cuerpo bloque">
    <p className="etiqueta">{evento.categorias.slice(0, 2).join(' / ') || 'Evento'}</p><h3>{evento.titulo}</h3><DatosBasicos evento={evento}/><div><Disponibilidad evento={evento}/></div>
    <a className="boton secundario-boton" href={`#/eventos/${evento._id}`} aria-label={`Ver evento: ${evento.titulo}`}>Ver evento <Icon name="arrow" size={17}/></a>
  </div></article>
}

export function Detalle({ id, cuenta, invitado = false }: { id: string; cuenta: Cuenta | null | undefined; invitado?: boolean }) {
  const consulta = useConsulta(signal => invitado ? api.eventoInvitado(id, signal) : api.evento(id, signal))
  const accion = useAccion()
  return <><a className="volver" href={invitado ? '#/invitaciones' : '#/'}><Icon name="back" size={17}/> {invitado ? 'Mis invitaciones' : 'Explorar eventos'}</a><Resultado consulta={consulta}>{evento => <>
    <Cabecera etiqueta={invitado ? 'Evento por invitación' : evento.categorias.join(' / ') || 'Agenda NEXTVENT'} titulo={evento.titulo}/>
    <div className="detalle-grid"><section className="tarjeta panel bloque"><h2>Acerca del evento</h2><p className="descripcion-evento">{evento.descripcion}</p><h2>Lugar y horario</h2><DatosBasicos evento={evento}/><p>{evento.ubicacion.direccion}</p><p>Finaliza: <time dateTime={evento.fechaFin}>{fecha(evento.fechaFin)}</time></p></section>
      <aside className="tarjeta panel bloque reserva"><Icon name="ticket" size={32}/><h2>Reserva tu lugar</h2><div><Disponibilidad evento={evento}/></div>
        {accion.error && <Aviso error>{accion.error}</Aviso>}
        {evento.inscripcionesAbiertas && evento.cuposDisponibles > 0 && (cuenta === null ? <a className="boton primario" href={`#/acceso?volver=${encodeURIComponent(`/eventos/${id}`)}`}>Inicia sesión para inscribirte</a> : cuenta?.rol === 'participante' ?
          <button className="boton primario" disabled={accion.ocupado} onClick={() => void accion.ejecutar(async () => { await api.reservar(id); ir('/inscripciones') })}>{accion.ocupado ? 'Reservando…' : invitado ? 'Aceptar y reservar' : 'Inscribirme'}<Icon name="arrow" size={17}/></button> : cuenta ? <p className="secundario">Las reservas están disponibles para cuentas de participante.</p> : <p role="status">Comprobando la sesión…</p>)}
        {cuenta?.rol === 'participante' && <a className="enlace-texto" href="#/inscripciones">Ir a mis inscripciones</a>}
      </aside></div>
  </>}</Resultado></>
}

export function MisInscripciones() {
  const [pagina, setPagina] = useState(1)
  return <><Cabecera etiqueta="Tu agenda personal" titulo="Mis inscripciones" descripcion="Consulta tus reservas y abre el pase para entrar al evento."/>
    <PaginaInscripciones key={pagina} pagina={pagina} cambiar={setPagina}/></>
}

function PaginaInscripciones({ pagina, cambiar }: { pagina: number; cambiar: (n: number) => void }) {
  const consulta = useConsulta(signal => api.inscripciones(pagina, signal))
  const [aviso, setAviso] = useState('')
  return <>{aviso && <Aviso>{aviso}</Aviso>}<Resultado consulta={consulta}>{inscripciones => <>
    {inscripciones.length ? <div className="lista">{inscripciones.map(item => <FilaInscripcion key={item._id} item={item} cancelada={() => { setAviso('Inscripción cancelada. Se liberó tu lugar.'); consulta.recargar() }}/>)}</div> : <EstadoVacio titulo={pagina === 1 ? 'Todavía no tienes inscripciones' : 'No hay más inscripciones'}><a className="boton secundario-boton" href="#/">Explorar eventos <Icon name="arrow" size={17}/></a></EstadoVacio>}
    <Paginacion pagina={pagina} cantidad={inscripciones.length} cambiar={cambiar}/>
  </>}</Resultado></>
}

function FilaInscripcion({ item, cancelada }: { item: Inscripcion; cancelada: () => void }) {
  const [confirmar, setConfirmar] = useState(false)
  const accion = useAccion()
  const { evento, asistencia } = item
  const confirmada = item.estado === 'confirmada'
  const publicado = evento?.estado === 'publicado'
  const ahora = Date.now()
  return <article className="tarjeta panel fila">
    <div className="bloque"><div className="acciones"><span className={`estado ${confirmada ? 'estado-publicado' : 'estado-cancelado'}`}>{confirmada ? 'Confirmada' : 'Cancelada'}</span>{asistencia.estado === 'registrada' && <span className="estado estado-finalizado">Asistencia registrada</span>}</div>
      <h2>{evento?.titulo ?? 'Evento no disponible'}</h2>{evento && <DatosBasicos evento={evento}/>}{asistencia.fechaAsistencia && <p>Acceso: {fecha(asistencia.fechaAsistencia)}</p>}
    </div>
    <div className="bloque fila-acciones">
      {accion.error && <Aviso error>{accion.error}</Aviso>}
      {confirmada && publicado && ahora < Date.parse(evento.fechaFin) && asistencia.estado !== 'registrada' && <a className="boton primario" href={`#/pases/${item._id}`}><Icon name="ticket" size={17}/> Abrir pase QR</a>}
      {confirmada && publicado && ahora < Date.parse(evento.fechaInicio) && !confirmar && <button className="boton secundario-boton" onClick={() => setConfirmar(true)}>Cancelar inscripción</button>}
      {confirmar && <><p>¿Quieres liberar tu lugar?</p><button className="boton peligro" disabled={accion.ocupado} onClick={() => void accion.ejecutar(async () => { await api.cancelarInscripcion(item._id); cancelada() })}>{accion.ocupado ? 'Cancelando…' : 'Sí, cancelar'}</button><button className="boton secundario-boton" disabled={accion.ocupado} onClick={() => { setConfirmar(false); accion.limpiarError() }}>Conservar mi lugar</button></>}
      {!confirmada && publicado && ahora < Date.parse(evento.fechaInicio) && <a className="boton secundario-boton" href={`#/${evento.visibilidad === 'invitacion' ? 'invitaciones' : 'eventos'}/${evento._id}`}>Volver a inscribirme</a>}
    </div>
  </article>
}

export function Pase({ id }: { id: string }) {
  const consulta = useConsulta(signal => api.pase(id, signal))
  return <><a className="volver" href="#/inscripciones"><Icon name="back" size={17}/> Mis inscripciones</a><Cabecera etiqueta="Entrada digital" titulo="Tu pase QR" descripcion="Presenta el código en el acceso. Cada pase es válido para una sola entrada."/>
    <Resultado consulta={consulta}>{({ imagen }) => <article className="pase tarjeta"><div className="pase-cabecera"><Icon name="ticket" size={27}/><span>NEXTVENT / PASE DE ACCESO</span></div><div className="pase-cuerpo"><img src={imagen} alt="Código QR de acceso a tu evento" width={320} height={320}/><p>Abre el pase al llegar y ajusta el brillo de tu pantalla.</p></div></article>}</Resultado>
  </>
}
