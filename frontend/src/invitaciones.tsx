import { useState } from 'react'
import { api } from './api'
import type { Evento } from './api'
import { Aviso, Cabecera, DatosBasicos, enviar, Estado, EstadoVacio, fecha, Icon, Paginacion, Resultado, useAccion, useConsulta } from './ui'

export function BandejaInvitaciones() {
  const [pagina, setPagina] = useState(1)
  return <><Cabecera etiqueta="Tu agenda personal" titulo="Mis invitaciones" descripcion="Consulta los eventos a los que te invitaron con el correo de tu cuenta."/>
    <Recibidas key={pagina} pagina={pagina} cambiar={setPagina}/></>
}

function Recibidas({ pagina, cambiar }: { pagina: number; cambiar: (n: number) => void }) {
  const consulta = useConsulta(signal => api.invitaciones(pagina, signal))
  return <Resultado consulta={consulta}>{invitaciones => <>
    {invitaciones.length ? <div className="lista">{invitaciones.map(({ _id, evento, inscrito }) => <article className="tarjeta panel fila" key={_id}>
      <div className="bloque"><div className="acciones"><span className={`estado ${inscrito ? 'estado-publicado' : 'estado-finalizado'}`}>{inscrito ? 'Inscripción confirmada' : 'Por invitación'}</span>{evento && evento.estado !== 'publicado' && <Estado estado={evento.estado}/>}</div><h2>{evento?.titulo ?? 'Evento no disponible'}</h2>{evento && <DatosBasicos evento={evento}/>}</div>
      {inscrito ? <a className="boton secundario-boton" href="#/inscripciones">Mis inscripciones <Icon name="arrow" size={17}/></a>
        : evento?.estado === 'publicado' && <a className="boton secundario-boton" href={`#/invitaciones/${evento._id}`} aria-label={`Ver invitación: ${evento.titulo}`}>Ver invitación <Icon name="arrow" size={17}/></a>}
    </article>)}</div> : <EstadoVacio titulo={pagina === 1 ? 'Todavía no tienes invitaciones' : 'No hay más invitaciones'}><p>Las invitaciones enviadas a tu correo aparecerán aquí.</p></EstadoVacio>}
    <Paginacion pagina={pagina} cantidad={invitaciones.length} cambiar={cambiar}/>
  </>}</Resultado>
}

export function GestionInvitaciones({ evento }: { evento: Evento }) {
  const [pagina, setPagina] = useState(1)
  const [revision, setRevision] = useState(0)
  const [aviso, setAviso] = useState('')
  const accion = useAccion()
  const abierto = evento.estado === 'publicado' && evento.inscripcionesAbiertas
  return <section className="agenda" aria-labelledby="titulo-invitaciones">
    <div className="titulo-seccion"><div><p className="etiqueta">Acceso privado</p><h2 id="titulo-invitaciones">Invitaciones del evento</h2></div></div>
    <div className="tarjeta panel bloque">
      {abierto ? <form className="formulario formulario-invitacion" onSubmit={event => {
        const formulario = event.currentTarget
        const email = String(enviar(event).get('email')).trim()
        setAviso('')
        void accion.ejecutar(async () => {
          await api.invitar(evento._id, email)
          formulario.reset()
          setAviso('La invitación ya está disponible para la cuenta con ese correo.')
          setPagina(1)
          setRevision(n => n + 1)
        })
      }}>
        <label>Correo de la persona invitada<input name="email" type="email" autoComplete="off" maxLength={254} required disabled={accion.ocupado}/></label>
        <button className="boton primario" disabled={accion.ocupado}><Icon name="mail" size={17}/> {accion.ocupado ? 'Enviando…' : 'Enviar invitación'}</button>
      </form> : <p className="secundario">{evento.estado === 'borrador' ? 'Publica el evento para enviar invitaciones.' : 'El envío de invitaciones está cerrado.'}</p>}
      {aviso && <Aviso>{aviso}</Aviso>}{accion.error && <Aviso error>{accion.error}</Aviso>}
      {evento.estado !== 'borrador' && <Enviadas key={`${pagina}:${revision}`} id={evento._id} pagina={pagina} cambiar={setPagina}/>}
    </div>
  </section>
}

function Enviadas({ id, pagina, cambiar }: { id: string; pagina: number; cambiar: (n: number) => void }) {
  const consulta = useConsulta(signal => api.invitacionesEnviadas(id, pagina, signal))
  return <Resultado consulta={consulta}>{invitaciones => <>
    {invitaciones.length ? <ul className="invitaciones-enviadas" aria-label="Invitaciones enviadas">{invitaciones.map(({ _id, email, createdAt }) => <li key={_id}><span>{email}</span><time dateTime={createdAt}>{fecha(createdAt)}</time></li>)}</ul> : <p className="secundario">{pagina === 1 ? 'Aún no has enviado invitaciones.' : 'No hay más invitaciones.'}</p>}
    <Paginacion pagina={pagina} cantidad={invitaciones.length} cambiar={cambiar}/>
  </>}</Resultado>
}
