import { useState } from 'react'
import { api } from './api'
import type { DatosEvento, Evento } from './api'
import { GestionInvitaciones } from './invitaciones'
import { Aviso, Cabecera, DatosBasicos, enviar, Estado, EstadoVacio, fecha, Icon, ir, Paginacion, Resultado, useAccion, useConsulta } from './ui'

const base = '/organizador/eventos'
const href = (id: string) => `#${base}/${id}`

export function MisEventos() {
  const [pagina, setPagina] = useState(1)
  return <><Cabecera etiqueta="Espacio del organizador" titulo="Mis eventos" descripcion="Gestiona tus publicaciones, inscripciones y control de acceso." acciones={<a className="boton primario" href={`#${base}/nuevo`}><Icon name="plus" size={18}/> Crear evento</a>}/>
    <Resumen/>
    <PaginaEventos key={pagina} pagina={pagina} cambiar={setPagina}/></>
}

function Resumen() {
  const consulta = useConsulta(signal => api.resumenOrganizador(signal))
  return <Resultado consulta={consulta}>{datos => <section className="resumen-grid" aria-label="Resumen de actividad">
    {[['Eventos',datos.eventos],['Publicados',datos.eventosPublicados],['Inscripciones confirmadas',datos.inscripcionesConfirmadas],['Asistencias registradas',datos.asistenciasRegistradas]].map(([titulo,valor]) => <article className="tarjeta resumen-tarjeta" key={titulo}><span>{titulo}</span><strong>{valor}</strong></article>)}
  </section>}</Resultado>
}

function PaginaEventos({ pagina, cambiar }: { pagina: number; cambiar: (n: number) => void }) {
  const consulta = useConsulta(signal => api.organizados(pagina, signal))
  return <Resultado consulta={consulta}>{eventos => <>
    {eventos.length ? <div className="lista">{eventos.map(evento => <article className="tarjeta panel fila" key={evento._id}><div className="bloque"><div className="acciones"><Estado estado={evento.estado}/>{evento.visibilidad === 'invitacion' && <span className="estado estado-finalizado">Por invitación</span>}</div><h2>{evento.titulo}</h2><DatosBasicos evento={evento}/></div><a className="boton secundario-boton" href={href(evento._id)} aria-label={`Gestionar evento: ${evento.titulo}`}>Gestionar <Icon name="arrow" size={17}/></a></article>)}</div> : <EstadoVacio titulo={pagina === 1 ? 'Aún no has creado eventos' : 'No hay más eventos'}><p>{pagina === 1 ? 'Crea un borrador y publícalo cuando esté listo.' : 'Puedes volver a la página anterior.'}</p></EstadoVacio>}
    <Paginacion pagina={pagina} cantidad={eventos.length} cambiar={cambiar}/>
  </>}</Resultado>
}

export function Editor({ id }: { id?: string }) {
  if (id) return <EditarEvento id={id}/>
  return <FormularioEvento/>
}

function EditarEvento({ id }: { id: string }) {
  const consulta = useConsulta(signal => api.propio(id, signal))
  return <Resultado consulta={consulta}>{evento => <FormularioEvento evento={evento}/>}</Resultado>
}

function fechaLocal(valor?: string) {
  if (!valor) return ''
  const d = new Date(valor)
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`
}

function FormularioEvento({ evento }: { evento?: Evento }) {
  const accion = useAccion()
  const puedeCambiarVisibilidad = !evento || evento.estado === 'borrador'
  const destino = evento ? href(evento._id) : `#${base}`
  return <><a className="volver" href={destino}><Icon name="back" size={17}/> {evento ? 'Gestionar evento' : 'Mis eventos'}</a>
    <Cabecera etiqueta="Espacio del organizador" titulo={evento ? 'Editar evento' : 'Crear un evento'} descripcion="Las fechas se muestran en la zona horaria de tu dispositivo."/>
    <form className="tarjeta panel formulario formulario-evento" onSubmit={event => {
      const campos = enviar(event)
      const valor = (campo: string) => String(campos.get(campo)).trim()
      void accion.ejecutar(async () => {
        const inicio = new Date(valor('inicio'))
        const fin = new Date(valor('fin'))
        if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fin.getTime()) || fin <= inicio) throw new Error('Indica una fecha de fin posterior al inicio.')
        const datos: DatosEvento = {
          titulo: valor('titulo'), descripcion: valor('descripcion'), fechaInicio: inicio.toISOString(), fechaFin: fin.toISOString(),
          ubicacion: { nombre: valor('lugar'), direccion: valor('direccion'), ciudad: valor('ciudad') },
          capacidad: Number(valor('capacidad')), categorias: valor('categorias').split(',').map(texto => texto.trim()).filter(Boolean),
        }
        if (puedeCambiarVisibilidad) datos.visibilidad = valor('visibilidad') === 'invitacion' ? 'invitacion' : 'publico'
        const guardado = await api.guardar(datos, evento?._id)
        ir(`${base}/${guardado._id}`)
      })
    }}>
      <label>Título<input name="titulo" maxLength={200} required defaultValue={evento?.titulo}/></label>
      <label>Descripción<textarea name="descripcion" rows={4} maxLength={5000} required defaultValue={evento?.descripcion}/></label>
      <div className="form-grid"><label>Inicio<input type="datetime-local" name="inicio" step={1} required defaultValue={fechaLocal(evento?.fechaInicio)}/></label><label>Fin<input type="datetime-local" name="fin" step={1} required defaultValue={fechaLocal(evento?.fechaFin)}/></label></div>
      <div className="form-grid"><label>Recinto (opcional)<input name="lugar" defaultValue={evento?.ubicacion.nombre}/></label><label>Ciudad<input name="ciudad" required defaultValue={evento?.ubicacion.ciudad}/></label></div>
      <label>Dirección<input name="direccion" required defaultValue={evento?.ubicacion.direccion}/></label>
      <div className="form-grid"><label>Capacidad<input type="number" min={Math.max(1, evento?.cuposOcupados ?? 0)} step={1} name="capacidad" required defaultValue={evento?.capacidad}/></label><label>Categorías (separadas por comas)<input name="categorias" defaultValue={evento?.categorias.join(', ')}/></label></div>
      {puedeCambiarVisibilidad ? <label>Tipo de acceso<select name="visibilidad" defaultValue={evento?.visibilidad ?? 'publico'} aria-describedby="ayuda-visibilidad"><option value="publico">Público</option><option value="invitacion">Por invitación</option></select><small id="ayuda-visibilidad" className="secundario">Los eventos por invitación solo aparecen para las personas invitadas. El acceso queda fijo al publicar.</small></label> : <p className="secundario">Acceso: {evento?.visibilidad === 'invitacion' ? 'Por invitación' : 'Público'}</p>}
      {accion.error && <Aviso error>{accion.error}</Aviso>}
      <div className="acciones"><button className="boton primario" disabled={accion.ocupado}>{accion.ocupado ? 'Guardando…' : evento ? 'Guardar cambios' : 'Crear borrador'}</button><a className="boton secundario-boton" href={destino}>Volver sin guardar</a></div>
    </form>
  </>
}

export function Administrar({ id }: { id: string }) {
  const consulta = useConsulta(signal => api.propio(id, signal))
  const [aviso, setAviso] = useState('')
  return <><a href={`#${base}`} className="volver"><Icon name="back" size={17}/> Mis eventos</a>{aviso && <Aviso>{aviso}</Aviso>}
    <Resultado consulta={consulta}>{evento => <PanelEvento evento={evento} alCambiar={texto => { setAviso(texto); consulta.recargar() }}/>}</Resultado>
  </>
}

function PanelEvento({ evento, alCambiar }: { evento: Evento; alCambiar: (mensaje: string) => void }) {
  const accion = useAccion()
  const [confirmar, setConfirmar] = useState(false)
  const [pagina, setPagina] = useState(1)
  const ahora = Date.now()
  const borrador = evento.estado === 'borrador'
  const publicado = evento.estado === 'publicado'
  const privado = evento.visibilidad === 'invitacion'
  const futuro = ahora < Date.parse(evento.fechaInicio)
  const termino = ahora >= Date.parse(evento.fechaFin)
  const editable = borrador || (publicado && futuro)
  const actualizar = (operacion: 'publicar' | 'cancelar' | 'finalizar', texto: string) => void accion.ejecutar(async () => { await api.cambiarEstado(evento._id, operacion); alCambiar(texto) })
  return <><Cabecera etiqueta="Gestión de evento" titulo={evento.titulo} acciones={publicado && !termino && <a href={`${href(evento._id)}/escanear`} className="boton primario"><Icon name="scan" size={18}/> Abrir escáner</a>}/>
    <div className="tarjeta panel bloque">
      <div className="acciones"><Estado estado={evento.estado}/>{privado && <span className="estado estado-finalizado">Por invitación</span>}<span className="secundario">{evento.cuposOcupados ?? 0} de {evento.capacidad} lugares ocupados</span></div><DatosBasicos evento={evento}/>
      {accion.error && <Aviso error>{accion.error}</Aviso>}
      <div className="acciones">
        {editable && <a className="boton secundario-boton" href={`${href(evento._id)}/editar`}>Editar evento</a>}
        {borrador && futuro && <button className="boton primario" disabled={accion.ocupado} onClick={() => actualizar('publicar', privado ? 'Evento publicado. Ya puedes enviar invitaciones.' : 'Evento publicado en el catálogo.')}>Publicar evento</button>}
        {editable && !confirmar && <button className="boton secundario-boton" disabled={accion.ocupado} onClick={() => setConfirmar(true)}>Cancelar evento</button>}
        {publicado && !privado && <a href={`#/eventos/${evento._id}`} className="boton secundario-boton">Ver página pública</a>}
        {publicado && termino && <button className="boton primario" disabled={accion.ocupado} onClick={() => actualizar('finalizar', 'Evento finalizado. Se conserva el historial de asistencia.')}>Finalizar evento</button>}
      </div>
      {accion.ocupado && <p role="status">Actualizando evento…</p>}
      {confirmar && <div className="bloque"><p>Se cancelarán las inscripciones y los pases quedarán invalidados.</p><div className="acciones"><button className="boton peligro" disabled={accion.ocupado} onClick={() => actualizar('cancelar', 'Evento cancelado. Los pases se revocaron.')}>Sí, cancelar el evento</button><button className="boton secundario-boton" disabled={accion.ocupado} onClick={() => { setConfirmar(false); accion.limpiarError() }}>Conservar evento</button></div></div>}
    </div>
    {publicado && <Estadisticas id={evento._id}/>}
    {privado && <GestionInvitaciones evento={evento}/>}
    <section className="agenda" aria-labelledby="titulo-inscritos"><div className="titulo-seccion"><div><p className="etiqueta">Control de acceso</p><h2 id="titulo-inscritos">Inscritos y asistencia</h2></div></div>
      <ListaInscritos key={pagina} id={evento._id} pagina={pagina} cambiar={setPagina}/></section>
  </>
}

function Estadisticas({ id }: { id: string }) {
  const consulta = useConsulta(signal => api.estadisticasEvento(id, signal))
  const accion = useAccion()
  return <section className="agenda" aria-labelledby="titulo-estadisticas"><div className="titulo-seccion"><div><p className="etiqueta">Rendimiento</p><h2 id="titulo-estadisticas">Estadísticas del evento</h2></div><button className="boton secundario-boton" disabled={accion.ocupado} onClick={() => void accion.ejecutar(async () => {
    const archivo = await api.csv(id, new AbortController().signal)
    const url = URL.createObjectURL(archivo)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `nextvent-inscripciones-${id}.csv`
    enlace.click()
    URL.revokeObjectURL(url)
  })}>{accion.ocupado ? 'Preparando CSV…' : 'Exportar lista CSV'}</button></div>
    {accion.error && <Aviso error>{accion.error}</Aviso>}
    <Resultado consulta={consulta}>{datos => <div className="estadisticas-grid tarjeta panel">
      {[['Inscritos confirmados',datos.inscritosConfirmados],['Asistentes',datos.asistentes],['Lugares disponibles',datos.lugaresDisponibles],['Ocupación',`${datos.porcentajeOcupacion}%`],['Asistencia',`${datos.porcentajeAsistencia}%`]].map(([titulo,valor]) => <div key={titulo}><span>{titulo}</span><strong>{valor}</strong></div>)}
    </div>}</Resultado>
  </section>
}

function ListaInscritos({ id, pagina, cambiar }: { id: string; pagina: number; cambiar: (n: number) => void }) {
  const consulta = useConsulta(signal => api.inscritos(id, pagina, signal))
  return <Resultado consulta={consulta}>{inscritos => <>
    {inscritos.length ? <div className="lista">{inscritos.map(item => <article key={item._id} className="tarjeta panel fila"><div className="bloque"><h3>{item.usuario?.nombre ?? 'Cuenta no disponible'}</h3><p className="secundario">{item.usuario?.email}</p><code className="id-inscripcion">ID de inscripción: {item._id}</code></div><div className="estados-inscrito"><div><span className="etiqueta">Inscripción</span><span className={`estado ${item.estado === 'confirmada' ? 'estado-publicado' : 'estado-cancelado'}`}>{item.estado === 'confirmada' ? 'Confirmada' : 'Cancelada'}</span></div><div><span className="etiqueta">Asistencia</span><span className={`estado ${item.asistencia.estado === 'registrada' ? 'estado-finalizado' : 'estado-borrador'}`}>{item.asistencia.estado === 'registrada' ? 'Registrada' : 'Pendiente'}</span>{item.asistencia.fechaAsistencia && <small>{fecha(item.asistencia.fechaAsistencia)}</small>}</div></div></article>)}</div> : <EstadoVacio titulo={pagina === 1 ? 'No hay personas inscritas' : 'No hay más inscripciones'}/>}
    <Paginacion pagina={pagina} cantidad={inscritos.length} cambiar={cambiar}/>
  </>}</Resultado>
}
