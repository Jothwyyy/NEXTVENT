import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ErrorApi } from './api'
import type { Cuenta } from './api'
import { Catalogo, Detalle, MisInscripciones, Pase } from './participante'
import { Administrar, Editor, MisEventos } from './organizador'
import { Escaner } from './escaner'
import { BandejaInvitaciones } from './invitaciones'
import { ActualizarPerfil, BandejaNotificaciones, RecuperarContrasena, RestablecerContrasena } from './cuenta'
import { Aviso, Cabecera, enviar, EstadoVacio, Icon, ir, Marca, mensaje, useAccion } from './ui'

const rutas = {
  detalle: /^\/eventos\/([a-f\d]{24})$/i,
  invitacion: /^\/invitaciones\/([a-f\d]{24})$/i,
  pase: /^\/pases\/([a-f\d]{24})$/i,
  gestionar: /^\/organizador\/eventos\/([a-f\d]{24})(?:\/(editar|escanear))?$/i,
}
const leerRuta = () => window.location.hash.slice(1) || '/'

export default function App() {
  const [ubicacion, setUbicacion] = useState(leerRuta)
  const [ruta, parametros] = ubicacion.split('?')
  const [cuenta, setCuenta] = useState<Cuenta | null>()
  const [errorSesion, setErrorSesion] = useState('')
  const [verificacion, setVerificacion] = useState(0)
  const main = useRef<HTMLElement>(null)
  const anterior = useRef(ubicacion)
  useEffect(() => {
    const cambiar = () => setUbicacion(leerRuta())
    const salir = () => setCuenta(null)
    window.addEventListener('hashchange', cambiar)
    window.addEventListener('nextvent:sin-sesion', salir)
    return () => {
      window.removeEventListener('hashchange', cambiar)
      window.removeEventListener('nextvent:sin-sesion', salir)
    }
  }, [])
  useEffect(() => {
    const control = new AbortController()
    api.cuenta(control.signal).then(
      datos => { if (!control.signal.aborted) setCuenta(datos) },
      error => {
        if (control.signal.aborted) return
        if (!(error instanceof ErrorApi && error.estado === 401)) setErrorSesion(mensaje(error))
        setCuenta(null)
      },
    )
    return () => control.abort()
  }, [verificacion])
  useEffect(() => {
    if (anterior.current === ubicacion) return
    anterior.current = ubicacion
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [ubicacion])

  const detalle = rutas.detalle.exec(ruta)?.[1]
  const invitacion = rutas.invitacion.exec(ruta)?.[1]
  const pase = rutas.pase.exec(ruta)?.[1]
  const gestion = rutas.gestionar.exec(ruta)
  const rutaOrganizador = ruta.startsWith('/organizador/')
  const registrado = ruta === '/inscripciones' || !!pase
  const bandeja = ruta === '/invitaciones' || !!invitacion
  const privada = registrado || bandeja || ruta === '/notificaciones' || rutaOrganizador
  const esOrganizador = cuenta?.rol === 'organizador'
  const cuentaActiva = ['/cuenta', '/acceso', '/registro', '/recuperar', '/restablecer'].includes(ruta)
  const tokenRestablecer = new URLSearchParams(parametros).get('token') ?? ''
  const entrar = (datos: Cuenta) => { setCuenta(datos); setErrorSesion('') }
  let pantalla: ReactNode
  if ((privada || cuentaActiva) && cuenta === undefined) pantalla = <p className="cargando" role="status">Comprobando la sesión…</p>
  else if (privada && !cuenta) pantalla = <Acceso key={ruta} alEntrar={entrar} privada/>
  else if (rutaOrganizador && !esOrganizador) pantalla = <EstadoVacio titulo="Esta área es para organizadores"><a className="boton secundario-boton" href="#/">Volver al catálogo</a></EstadoVacio>
  else if (ruta === '/') pantalla = <Catalogo/>
  else if (detalle) pantalla = <Detalle key={detalle} id={detalle} cuenta={cuenta}/>
  else if (invitacion) pantalla = <Detalle key={`invitacion-${invitacion}`} id={invitacion} cuenta={cuenta} invitado/>
  else if (ruta === '/invitaciones') pantalla = <BandejaInvitaciones/>
  else if (ruta === '/inscripciones') pantalla = <MisInscripciones/>
  else if (pase) pantalla = <Pase key={pase} id={pase}/>
  else if (ruta === '/organizador/eventos') pantalla = <MisEventos/>
  else if (ruta === '/organizador/eventos/nuevo') pantalla = <Editor/>
  else if (gestion?.[2] === 'editar') pantalla = <Editor key={gestion[1]} id={gestion[1]}/>
  else if (gestion?.[2] === 'escanear') pantalla = <Escaner key={gestion[1]} id={gestion[1]}/>
  else if (gestion) pantalla = <Administrar key={gestion[1]} id={gestion[1]}/>
  else if (ruta === '/recuperar') pantalla = <RecuperarContrasena/>
  else if (ruta === '/restablecer') pantalla = tokenRestablecer ? <RestablecerContrasena token={tokenRestablecer}/> : <EstadoVacio titulo="El enlace de recuperación no es válido"><a className="boton secundario-boton" href="#/recuperar">Solicitar otro enlace</a></EstadoVacio>
  else if (ruta === '/notificaciones') pantalla = <BandejaNotificaciones/>
  else if (cuentaActiva && cuenta) pantalla = <ActualizarPerfil cuenta={cuenta} alActualizar={setCuenta} alSalir={() => { setCuenta(null); ir('/') }}/>
  else if (cuentaActiva) pantalla = <Acceso key={ruta} registro={ruta === '/registro'} alEntrar={datos => {
    entrar(datos)
    const destino = new URLSearchParams(parametros).get('volver')
    ir(destino && rutas.detalle.test(destino) ? destino : datos.rol === 'organizador' ? '/organizador/eventos' : '/')
  }}/>
  else pantalla = <EstadoVacio titulo="No encontramos esta página"><a className="boton secundario-boton" href="#/">Ir al catálogo</a></EstadoVacio>

  return <>
    <a className="salto" href="#contenido" onClick={event => { event.preventDefault(); main.current?.focus() }}>Saltar al contenido</a>
    <header className="topbar"><div className="contenedor topbar-interior">
      <a href="#/" className="enlace-marca" aria-label="NEXTVENT, inicio"><Marca/></a>
      <nav aria-label="Navegación principal" className="nav-principal">
        <a href="#/" aria-current={ruta === '/' || detalle ? 'page' : undefined}><Icon name="calendar" size={17}/> Explorar</a>
        {esOrganizador
          ? <a href="#/organizador/eventos" aria-current={rutaOrganizador ? 'page' : undefined}><Icon name="calendar" size={17}/> Mis eventos</a>
          : <a href="#/inscripciones" aria-current={registrado ? 'page' : undefined}><Icon name="ticket" size={17}/> Mis inscripciones</a>}
        <a href="#/invitaciones" aria-current={bandeja ? 'page' : undefined}><Icon name="mail" size={17}/> Invitaciones</a>
        {cuenta && <a href="#/notificaciones" aria-current={ruta === '/notificaciones' ? 'page' : undefined}><Icon name="bell" size={17}/> Notificaciones</a>}
      </nav>
      <a className="boton cuenta-link" href={cuenta ? '#/cuenta' : '#/acceso'} aria-current={cuentaActiva ? 'page' : undefined}>{cuenta && <span className="avatar" aria-hidden="true">{cuenta.nombre.slice(0, 1).toUpperCase()}</span>}{cuenta ? 'Mi cuenta' : 'Iniciar sesión'}</a>
    </div></header>
    <main id="contenido" ref={main} tabIndex={-1} className="contenedor contenido">
      {errorSesion && <div className="bloque"><Aviso error>{errorSesion}</Aviso><button className="boton secundario-boton" onClick={() => { setErrorSesion(''); setCuenta(undefined); setVerificacion(n => n + 1) }}>Volver a comprobar la sesión</button></div>}
      {pantalla}
    </main>
    <footer className="pie"><div className="contenedor"><a href="#/" className="enlace-marca"><Marca/></a><span>Encuentra tu próximo evento.</span></div></footer>
  </>
}

function Acceso({ registro = false, alEntrar, privada }: { registro?: boolean; alEntrar: (cuenta: Cuenta) => void; privada?: boolean }) {
  const [crear, setCrear] = useState(registro)
  const [rolCreado, setRolCreado] = useState<Cuenta['rol'] | null>(null)
  const accion = useAccion()
  return <section className="acceso tarjeta">
    <div className="acceso-visual"><p className="etiqueta">TU CUENTA · NEXTVENT</p><p>Lo mejor<br/>pasa <em>en vivo.</em></p><Icon name="ticket" size={80}/></div>
    <div className="acceso-formulario">
      <Cabecera etiqueta={crear ? 'Empieza aquí' : 'Te damos la bienvenida'} titulo={crear ? 'Crear una cuenta' : 'Iniciar sesión'} descripcion={privada ? 'Inicia sesión para acceder a esta sección.' : undefined}/>
      {rolCreado && <Aviso>Tu cuenta de {rolCreado} está lista. Ya puedes iniciar sesión.</Aviso>}
      {accion.error && <Aviso error>{accion.error}</Aviso>}
      <form className="formulario" onSubmit={event => {
        const campos = enviar(event)
        const email = String(campos.get('email'))
        const password = String(campos.get('password'))
        void accion.ejecutar(async () => {
          if (crear) {
            const rol = campos.get('rol')
            if (rol !== 'participante' && rol !== 'organizador') throw new Error('Elige un tipo de cuenta.')
            const cuenta = await api.registro(String(campos.get('nombre')), email, password, rol)
            setRolCreado(cuenta.rol)
            setCrear(false)
            return
          }
          alEntrar(await api.login(email, password))
        })
      }}>
        {crear && <label key="nombre">Nombre completo<input name="nombre" autoComplete="name" required minLength={2} maxLength={100}/></label>}
        <label key="email">Correo electrónico<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
        <label>Contraseña<input key={String(crear)} name="password" type="password" autoComplete={crear ? 'new-password' : 'current-password'} required minLength={crear ? 8 : undefined}/></label>
        {crear && <fieldset className="roles-registro">
          <legend>Tipo de cuenta</legend>
          <label><input type="radio" name="rol" value="participante" defaultChecked required/><span>Participante<small>Inscríbete a eventos y obtén tu pase QR.</small></span></label>
          <label><input type="radio" name="rol" value="organizador"/><span>Organizador<small>Publica tus eventos y gestiona la asistencia.</small></span></label>
        </fieldset>}
        <button className="boton primario" disabled={accion.ocupado}>{accion.ocupado ? 'Enviando…' : crear ? 'Crear cuenta' : 'Entrar'}<Icon name="arrow" size={17}/></button>
      </form>
      <button className="enlace-texto" type="button" disabled={accion.ocupado} onClick={() => { setCrear(!crear); setRolCreado(null); accion.limpiarError() }}>{crear ? 'Ya tengo una cuenta' : 'Crear una cuenta'}</button>
      {!crear && <a className="enlace-texto" href="#/recuperar">¿Olvidaste tu contraseña?</a>}
    </div>
  </section>
}
