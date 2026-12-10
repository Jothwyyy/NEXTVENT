import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import type { Evento } from './api'
import { Aviso, Cabecera, enviar, Estado, fecha, Icon, mensaje, Resultado, useConsulta } from './ui'

const formato = /^[A-Za-z0-9_-]{43}$/

export function Escaner({ id }: { id: string }) {
  const consulta = useConsulta(signal => api.propio(id, signal))
  const gestion = `#/organizador/eventos/${id}`
  return <><a className="volver" href={gestion}><Icon name="back" size={17}/> Volver al evento</a><Resultado consulta={consulta}>{evento => <ControlAcceso evento={evento}/>}</Resultado></>
}

function ControlAcceso({ evento }: { evento: Evento }) {
  const [camara, setCamara] = useState(false)
  const [errorCamara, setErrorCamara] = useState('')
  const [resultado, setResultado] = useState<{ error?: string; hora?: string }>({})
  const [idInscripcion, setIdInscripcion] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [codigo, setCodigo] = useState('')
  const ocupadoRef = useRef(false)
  const video = useRef<HTMLVideoElement>(null)
  const leer = useRef<(codigo: string) => Promise<void>>(async () => {})
  const presente = useRef(false)

  async function validar(texto: string) {
    if (ocupadoRef.current) return
    if (!formato.test(texto)) { setResultado({ error: 'El código no tiene el formato de un pase NEXTVENT.' }); return }
    ocupadoRef.current = true
    setOcupado(true)
    setResultado({})
    try {
      const asistencia = await api.validar(evento._id, texto)
      if (!presente.current) return
      setResultado({ hora: asistencia.fechaAsistencia })
      setCodigo('')
    } catch (error) {
      if (presente.current) setResultado({ error: mensaje(error) })
    } finally {
      ocupadoRef.current = false
      if (presente.current) setOcupado(false)
    }
  }
  useEffect(() => { leer.current = validar })
  useEffect(() => { presente.current = true; return () => { presente.current = false } }, [])
  useEffect(() => {
    if (!camara) return
    let cancelado = false
    let flujo: MediaStream | undefined
    let ciclo = 0
    let ultimo = 0
    const visor = video.current
    const detener = () => {
      cancelado = true
      cancelAnimationFrame(ciclo)
      flujo?.getTracks().forEach(track => track.stop())
      if (visor) visor.srcObject = null
    }
    async function iniciar() {
      try {
        if (!navigator.mediaDevices?.getUserMedia || !visor) throw new Error('La cámara necesita HTTPS o localhost. Puedes ingresar el código o cargar una imagen.')
        const { default: decodificar } = await import('jsqr')
        if (cancelado) return
        flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } })
        if (cancelado) { flujo.getTracks().forEach(track => track.stop()); return }
        visor.srcObject = flujo
        await visor.play()
        if (cancelado) return
        const canvas = document.createElement('canvas')
        const contexto = canvas.getContext('2d', { willReadFrequently: true })
        if (!contexto) throw new Error('No se pudo procesar la imagen de la cámara.')
        const buscar = (tiempo: number) => {
          if (cancelado) return
          if (tiempo - ultimo >= 160 && visor.videoWidth && visor.readyState >= 2) {
            ultimo = tiempo
            canvas.width = Math.min(640, visor.videoWidth)
            canvas.height = Math.max(1, Math.round(visor.videoHeight * canvas.width / visor.videoWidth))
            contexto.drawImage(visor, 0, 0, canvas.width, canvas.height)
            const cuadro = contexto.getImageData(0, 0, canvas.width, canvas.height)
            const encontrado = decodificar(cuadro.data, cuadro.width, cuadro.height, { inversionAttempts: 'dontInvert' })
            if (encontrado) { setCamara(false); void leer.current(encontrado.data); return }
          }
          ciclo = requestAnimationFrame(buscar)
        }
        ciclo = requestAnimationFrame(buscar)
      } catch (error) {
        if (cancelado) return
        detener()
        setErrorCamara(error instanceof DOMException ? 'No se pudo acceder a la cámara. Revisa los permisos o usa el código o la imagen del pase.' : mensaje(error))
        setCamara(false)
      }
    }
    void iniciar()
    return detener
  }, [camara])

  async function desdeImagen(archivo: File) {
    if (archivo.size > 8 * 1024 * 1024) throw new Error('Elige una imagen de 8 MB o menos.')
    const { default: decodificar } = await import('jsqr')
    const imagen = await createImageBitmap(archivo)
    try {
      const canvas = document.createElement('canvas')
      const escala = Math.min(1, 1200 / Math.max(imagen.width, imagen.height))
      canvas.width = Math.max(1, Math.round(imagen.width * escala))
      canvas.height = Math.max(1, Math.round(imagen.height * escala))
      const contexto = canvas.getContext('2d')
      if (!contexto) throw new Error('No se pudo procesar esta imagen.')
      contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height)
      const cuadro = contexto.getImageData(0, 0, canvas.width, canvas.height)
      const qr = decodificar(cuadro.data, cuadro.width, cuadro.height)
      if (!qr) throw new Error('No se encontró un QR legible en la imagen.')
      if (presente.current) await validar(qr.data)
    } finally { imagen.close() }
  }

  return <><Cabecera etiqueta="Control de acceso" titulo="Escanear pase" descripcion={evento.titulo}/><div className="scanner-grid">
    <section className="scanner panel bloque"><div className="acciones"><Estado estado={evento.estado}/><span>Acceso de asistentes</span></div>
      <div className="visor">{camara ? <video ref={video} muted playsInline aria-label="Vista previa de la cámara"/> : <div className="visor-espera"><Icon name="scan" size={68}/><span>{ocupado ? 'Validando pase…' : 'Escáner listo'}</span></div>}<span className="marco-visor" aria-hidden="true"/></div>
      {errorCamara && <Aviso error>{errorCamara}</Aviso>}
      <div className="acciones"><button className="boton portada-boton" disabled={ocupado} onClick={() => { setErrorCamara(''); setCamara(!camara) }}><Icon name="scan" size={18}/> {camara ? 'Apagar cámara' : 'Activar cámara'}</button></div>
    </section>
    <aside className="tarjeta panel bloque">
      <h2>Validar una entrada</h2>
      {resultado.error && <Aviso error>{resultado.error}</Aviso>}{resultado.hora && <Aviso>Asistencia confirmada · {fecha(resultado.hora)}</Aviso>}
      <form className="formulario" onSubmit={event => { enviar(event); setCamara(false); void validar(codigo.trim()) }}>
        <label>Código leído del QR<input name="codigo" value={codigo} onChange={e => setCodigo(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={60}/></label>
        <button className="boton primario" disabled={ocupado}>{ocupado ? 'Validando…' : 'Validar código'}</button>
      </form>
      <details className="asistencia-manual"><summary>La persona no puede mostrar su pase</summary><p className="secundario">Busca el ID de su inscripción y registra la asistencia manualmente.</p><form className="formulario" onSubmit={event => {
        enviar(event)
        if (ocupadoRef.current) return
        ocupadoRef.current = true
        setOcupado(true)
        setResultado({})
        void api.marcarAsistenciaManual(evento._id, idInscripcion.trim()).then(
          resultado => { if (presente.current) { setResultado({ hora: resultado.fechaAsistencia }); setIdInscripcion('') } },
          error => { if (presente.current) setResultado({ error: mensaje(error) }) },
        ).finally(() => { ocupadoRef.current = false; if (presente.current) setOcupado(false) })
      }}>
        <label>ID de la inscripción<input value={idInscripcion} onChange={event => setIdInscripcion(event.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={24} minLength={24} required/></label>
        <button className="boton secundario-boton" disabled={ocupado}>{ocupado ? 'Registrando…' : 'Registrar asistencia manual'}</button>
      </form></details>
      <label className="cargar-qr">O carga una imagen del pase<input aria-label="Imagen del pase QR" type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} onChange={event => {
        const archivo = event.target.files?.[0]
        event.target.value = ''
        if (archivo) { setCamara(false); void desdeImagen(archivo).catch(error => { if (presente.current) setResultado({ error: mensaje(error) }) }) }
      }}/></label>
    </aside>
  </div></>
}
