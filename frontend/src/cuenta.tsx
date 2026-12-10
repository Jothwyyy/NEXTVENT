import { useState } from 'react'
import { api } from './api'
import type { Cuenta, Notificacion } from './api'
import { Aviso, Cabecera, EstadoVacio, fecha, Icon, Paginacion, Resultado, useAccion, useConsulta } from './ui'

export function RecuperarContrasena() {
  const [enviada, setEnviada] = useState(false)
  const accion = useAccion()
  return <section className="acceso tarjeta"><div className="acceso-visual"><p className="etiqueta">RECUPERA TU CUENTA</p><p>Vuelve a<br/>lo que <em>te mueve.</em></p></div><div className="acceso-formulario">
    <Cabecera etiqueta="Acceso seguro" titulo="Restablecer contraseña" descripcion="Te enviaremos un enlace de un solo uso a tu correo."/>
    {enviada && <Aviso>Si el correo pertenece a una cuenta, recibirás las instrucciones para cambiar tu contraseña.</Aviso>}
    {accion.error && <Aviso error>{accion.error}</Aviso>}
    <form className="formulario" onSubmit={event => {
      event.preventDefault()
      const email = String(new FormData(event.currentTarget).get('email'))
      void accion.ejecutar(async () => { await api.recuperar(email); setEnviada(true) })
    }}>
      <label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <button className="boton primario" disabled={accion.ocupado}>{accion.ocupado ? 'Enviando…' : 'Enviar enlace'}</button>
    </form>
    <a className="enlace-texto" href="#/acceso">Volver a iniciar sesión</a>
  </div></section>
}

export function RestablecerContrasena({ token }: { token: string }) {
  const [completada, setCompletada] = useState(false)
  const accion = useAccion()
  return <section className="acceso tarjeta"><div className="acceso-visual"><p className="etiqueta">SEGURIDAD DE CUENTA</p><p>Una clave<br/><em>nueva.</em></p></div><div className="acceso-formulario">
    <Cabecera etiqueta="Enlace de recuperación" titulo="Elige una contraseña"/>
    {completada ? <><Aviso>Contraseña actualizada. Ya puedes iniciar sesión.</Aviso><a className="boton primario" href="#/acceso">Iniciar sesión</a></> : <>
      {accion.error && <Aviso error>{accion.error}</Aviso>}
      <form className="formulario" onSubmit={event => {
        event.preventDefault()
        const campos = new FormData(event.currentTarget)
        const password = String(campos.get('password'))
        const confirmacion = String(campos.get('confirmacion'))
        void accion.ejecutar(async () => {
          if (password !== confirmacion) throw new Error('Las contraseñas no coinciden.')
          await api.restablecer(token, password)
          setCompletada(true)
        })
      }}>
        <label>Nueva contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={256} required/></label>
        <label>Repite la contraseña<input name="confirmacion" type="password" autoComplete="new-password" minLength={8} maxLength={256} required/></label>
        <button className="boton primario" disabled={accion.ocupado}>{accion.ocupado ? 'Guardando…' : 'Guardar contraseña'}</button>
      </form>
    </>}
  </div></section>
}

export function BandejaNotificaciones() {
  const [pagina, setPagina] = useState(1)
  const [marcadas, setMarcadas] = useState(false)
  const consulta = useConsulta(signal => api.notificaciones(pagina, signal))
  const accion = useAccion()
  const [cambio, setCambio] = useState(0)
  return <><Cabecera etiqueta="Tu actividad" titulo="Notificaciones" descripcion="Confirmaciones y cambios de tus eventos." acciones={consulta.datos?.noLeidas && !marcadas ? <button className="boton secundario-boton" disabled={accion.ocupado} onClick={() => void accion.ejecutar(async () => { await api.leerTodasNotificaciones(); setMarcadas(true); setCambio(n => n + 1) })}>Marcar todas como leídas</button> : undefined}/>
    {accion.error && <Aviso error>{accion.error}</Aviso>}
    <ListaNotificaciones key={`${pagina}-${cambio}`} pagina={pagina} cambiar={setPagina}/>
  </>
}

function ListaNotificaciones({ pagina, cambiar }: { pagina: number; cambiar: (n: number) => void }) {
  const consulta = useConsulta(signal => api.notificaciones(pagina, signal))
  const accion = useAccion()
  return <Resultado consulta={consulta}>{datos => <>
    {datos.items.length ? <div className="lista">{datos.items.map(item => <TarjetaNotificacion key={item._id} item={item} leer={() => void accion.ejecutar(async () => { await api.leerNotificacion(item._id); consulta.recargar() })}/>)}</div> : <EstadoVacio titulo={pagina === 1 ? 'No hay notificaciones' : 'No hay más notificaciones'}><p>Te avisaremos cuando cambie el estado de tus eventos o inscripciones.</p></EstadoVacio>}
    {accion.error && <Aviso error>{accion.error}</Aviso>}
    <Paginacion pagina={pagina} cantidad={datos.items.length} cambiar={cambiar}/>
  </>}</Resultado>
}

function TarjetaNotificacion({ item, leer }: { item: Notificacion; leer: () => void }) {
  const titulo = item.tipo === 'inscripcion_confirmada' ? 'Inscripción confirmada' : item.tipo === 'evento_cancelado' ? 'Evento cancelado' : 'Evento actualizado'
  return <article className={`tarjeta panel fila ${item.leidaEn ? '' : 'notificacion-no-leida'}`}>
    <div className="bloque"><div className="acciones"><span className="estado estado-finalizado">{titulo}</span>{!item.leidaEn && <span className="estado estado-publicado">Nueva</span>}</div><p>{item.mensaje}</p><time className="secundario" dateTime={item.createdAt}>{fecha(item.createdAt)}</time></div>
    {!item.leidaEn && <button className="boton secundario-boton" onClick={leer}><Icon name="check" size={17}/> Marcar leída</button>}
  </article>
}

export function ActualizarPerfil({ cuenta, alActualizar, alSalir }: { cuenta: Cuenta; alActualizar: (cuenta: Cuenta) => void; alSalir: () => void }) {
  const accion = useAccion()
  const cierre = useAccion()
  const [guardado, setGuardado] = useState(false)
  return <section className="tarjeta panel bloque"><Cabecera etiqueta={cuenta.rol === 'organizador' ? 'Organizador' : 'Participante'} titulo="Mi cuenta" descripcion="Actualiza el nombre y el correo de contacto."/>
    {guardado && <Aviso>Perfil actualizado.</Aviso>}{accion.error && <Aviso error>{accion.error}</Aviso>}
    <form className="formulario" onSubmit={event => {
      event.preventDefault()
      const datos = new FormData(event.currentTarget)
      void accion.ejecutar(async () => { alActualizar(await api.actualizarPerfil({ nombre: String(datos.get('nombre')), email: String(datos.get('email')) })); setGuardado(true) })
    }}>
      <label>Nombre completo<input name="nombre" autoComplete="name" required minLength={2} maxLength={100} defaultValue={cuenta.nombre}/></label>
      <label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={cuenta.email}/></label>
      <button className="boton primario" disabled={accion.ocupado}>{accion.ocupado ? 'Guardando…' : 'Guardar cambios'}</button>
    </form>
    <a className="enlace-texto" href="#/recuperar">Cambiar contraseña</a>
    {cierre.error && <Aviso error>{cierre.error}</Aviso>}
    <button className="boton secundario-boton" disabled={cierre.ocupado} onClick={() => void cierre.ejecutar(async () => { await api.logout(); alSalir() })}>{cierre.ocupado ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>
  </section>
}
