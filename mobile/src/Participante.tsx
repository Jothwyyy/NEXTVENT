import { useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { PantallaProps } from './App';
import { api } from './api';
import { Ficha, Reserva } from './Detalle';
import { Privado, usePrivado } from './privado';
import { useSesion } from './sesion';
import Icono from './Iconos';
import { color, estilo, fecha, fechaCorta } from './tema';
import { Boton, confirmar, EncabezadoSeccion, EstadoAccion, FranjaFecha, Insignia, Mensaje, Paginador, Pantalla, Resultado, useAccion } from './ui';

const cargarInscripciones = (t: string, p: number, _: number, s: AbortSignal) => api.inscripciones(t, p, s);
const cargarInvitaciones = (t: string, p: number, _: number, s: AbortSignal) => api.invitaciones(t, p, s);
const cargarEvento = (t: string, id: string, _: number, s: AbortSignal) => api.eventoInvitado(t, id, s);
const cargarPase = (t: string, id: string, _: number, s: AbortSignal) => api.pase(t, id, s);
const cargarAvisos = (t: string, p: number, _: number, s: AbortSignal) => api.notificaciones(t, p, s);

export function Inscripciones(props: PantallaProps<'Inscripciones'>) {
  return <Privado rol="participante" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><ListaInscripciones {...props} /></Privado>;
}

function ListaInscripciones({ navigation }: PantallaProps<'Inscripciones'>) {
  const [pagina, setPagina] = useState(1);
  const consulta = usePrivado(cargarInscripciones, pagina, 0);
  const { privada } = useSesion();
  const accion = useAccion();
  return <Pantalla recargar={consulta.recargar} cargando={consulta.cargando}>
    <EncabezadoSeccion etiqueta="TU AGENDA PERSONAL" titulo="Mis inscripciones" descripcion="Tus reservas y pases para entrar a cada evento." />
    <EstadoAccion {...accion} />
    <Resultado consulta={consulta}>{items => <>
      {!items.length && <Mensaje titulo="No hay inscripciones en esta página" />}
      {items.map(i => <View style={estilo.tarjeta} key={i._id}>
        {i.evento && <FranjaFecha texto={fechaCorta(i.evento.fechaInicio)} variante={pagina} />}
        <Text style={s.categoria}>{i.evento?.visibilidad === 'invitacion' ? 'EVENTO POR INVITACIÓN' : 'TU PASE NEXTVENT'}</Text>
        <Text accessibilityRole="header" style={estilo.subtitulo}>{i.evento?.titulo ?? 'Evento no disponible'}</Text>
        {i.evento && <Text style={estilo.secundario}>{fecha(i.evento.fechaInicio)} · {i.evento.ubicacion.ciudad}</Text>}
        <View style={estilo.fila}><Insignia texto={i.estado === 'confirmada' ? 'Inscripción confirmada' : 'Inscripción cancelada'} />
          <Insignia texto={i.asistencia.estado === 'registrada' ? 'Asistencia registrada' : 'Asistencia pendiente'} /></View>
        {i.asistencia.fechaAsistencia && <Text style={estilo.secundario}>{fecha(i.asistencia.fechaAsistencia)}</Text>}
        {i.evento?.estado === 'publicado' && i.estado === 'confirmada' && i.asistencia.estado === 'pendiente' && i.evento.fase !== 'finalizado' &&
          <Boton texto="Abrir pase QR" primario icono="qr-code-outline" onPress={() => navigation.navigate('Pase', { id: i._id, titulo: i.evento?.titulo ?? 'Evento' })} />}
        {i.evento && i.evento.estado === 'publicado' && i.evento.fase === 'proximo' && (i.estado === 'confirmada' ?
          <Boton texto="Cancelar inscripción" disabled={accion.ocupado} onPress={() => confirmar('Cancelar inscripción', 'Se liberará tu cupo y el pase dejará de funcionar.', 'Cancelar inscripción', () => void accion.ejecutar(async () => {
            await privada(t => api.cancelarInscripcion(t, i._id));
            consulta.recargar();
            return 'Inscripción cancelada.';
          }))} /> : <Boton texto="Reactivar inscripción" disabled={accion.ocupado} onPress={() => void accion.ejecutar(async () => {
            const id = i.evento!._id;
            await privada(t => api.reservar(t, id));
            consulta.recargar();
            return 'Inscripción reactivada. Ya puedes abrir tu nuevo pase.';
          })} />)}
      </View>)}
      <Paginador pagina={pagina} cantidad={items.length} cambiar={setPagina} />
    </>}</Resultado>
  </Pantalla>;
}

export function Pase(props: PantallaProps<'Pase'>) {
  return <Privado rol="participante" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><ImagenPase {...props.route.params} /></Privado>;
}

function ImagenPase({ id, titulo }: { id: string; titulo: string }) {
  const consulta = usePrivado(cargarPase, id, 0);
  return <Pantalla recargar={consulta.recargar} cargando={consulta.cargando}>
    <EncabezadoSeccion etiqueta="ENTRADA DIGITAL" titulo="Tu pase QR" descripcion="Presenta el código en el acceso. Cada pase es válido para una sola entrada." />
    <Resultado consulta={consulta}>{({ imagen }) => <View style={s.tarjetaPase}>
      <View style={s.cabeceraPase}><Icono name="ticket-outline" size={24} color={color.coral}/><Text style={s.textoCabeceraPase}>NEXTVENT / PASE DE ACCESO</Text></View>
      <Text accessibilityRole="header" style={estilo.subtitulo}>{titulo}</Text>
      <Image source={{ uri: imagen }} resizeMode="contain" style={s.pase} accessible accessibilityLabel={`Pase QR para ${titulo}`} />
      <Text style={estilo.secundario}>Abre el pase al llegar y sube el brillo de tu pantalla.</Text>
    </View>}</Resultado>
  </Pantalla>;
}

export function Invitaciones(props: PantallaProps<'Invitaciones'>) {
  return <Privado rol="participante" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><ListaInvitaciones {...props} /></Privado>;
}

function ListaInvitaciones({ navigation }: PantallaProps<'Invitaciones'>) {
  const [pagina, setPagina] = useState(1);
  const consulta = usePrivado(cargarInvitaciones, pagina, 0);
  return <Pantalla recargar={consulta.recargar} cargando={consulta.cargando}>
    <EncabezadoSeccion etiqueta="ACCESO ESPECIAL" titulo="Mis invitaciones" descripcion="Eventos que te han compartido organizadores." />
    <Resultado consulta={consulta}>{items => <>
      {!items.length && <Mensaje titulo="No hay invitaciones en esta página" />}
      {items.map(i => <View style={estilo.tarjeta} key={i._id}>
        <FranjaFecha texto={i.evento ? fechaCorta(i.evento.fechaInicio) : fechaCorta(i.createdAt)} variante={pagina+1} />
        <Text style={s.categoria}>INVITACIÓN PERSONAL</Text>
        <Text accessibilityRole="header" style={estilo.subtitulo}>{i.evento?.titulo ?? 'Evento no disponible'}</Text>
        <Text style={estilo.secundario}>Invitación recibida: {fecha(i.createdAt)}</Text>
        {i.inscrito && <Insignia texto="Inscripción confirmada" />}
        {i.evento?.estado === 'publicado' && <Boton texto="Ver evento" onPress={() => {
          if (i.evento) navigation.navigate('EventoInvitado', { id: i.evento._id });
        }} />}
      </View>)}
      <Paginador pagina={pagina} cantidad={items.length} cambiar={setPagina} />
    </>}</Resultado>
  </Pantalla>;
}

export function EventoInvitado(props: PantallaProps<'EventoInvitado'>) {
  return <Privado rol="participante" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><DetalleInvitado {...props} /></Privado>;
}

function DetalleInvitado({ navigation, route }: PantallaProps<'EventoInvitado'>) {
  const { id } = route.params;
  const activa = useIsFocused();
  const consulta = usePrivado(cargarEvento, id, 0);
  return <Pantalla recargar={consulta.recargar} cargando={consulta.cargando}>
    <Resultado consulta={consulta}>{evento => <><Ficha evento={evento} />{activa && <Reserva evento={evento} recargar={consulta.recargar}
      abrirCuenta={() => navigation.navigate('MiCuenta')} abrirInscripciones={() => navigation.navigate('Inscripciones')} />}</>}</Resultado>
  </Pantalla>;
}

export function Notificaciones(props: PantallaProps<'Notificaciones'>) {
  return <Privado abrirCuenta={() => props.navigation.navigate('MiCuenta')}><Bandeja /></Privado>;
}

function Bandeja() {
  const [pagina, setPagina] = useState(1);
  const consulta = usePrivado(cargarAvisos, pagina, 0);
  const { privada } = useSesion();
  const accion = useAccion();
  const marcar = (id?: string) => void accion.ejecutar(async () => {
    await privada(t => id ? api.leerNotificacion(t, id) : api.leerTodas(t));
    consulta.recargar();
  });
  return <Pantalla recargar={consulta.recargar} cargando={consulta.cargando}>
    <EncabezadoSeccion etiqueta="ACTUALIZACIONES" titulo="Notificaciones" descripcion="Mantente al tanto de tus eventos e inscripciones." />
    <EstadoAccion {...accion} />
    <Resultado consulta={consulta}>{({ items, noLeidas }) => <>
      <View style={s.resumenAvisos}><Icono name="notifications-outline" size={22} color={color.accion}/><Text style={estilo.texto}>{noLeidas} sin leer</Text>
        {noLeidas > 0 && <Boton texto="Marcar todas" compacto disabled={accion.ocupado} onPress={() => marcar()} />}</View>
      {!items.length && <Mensaje titulo="No hay notificaciones en esta página" />}
      {items.map(n => <View style={[estilo.tarjeta, !n.leidaEn && s.noLeida]} key={n._id}>
        <FranjaFecha texto={fechaCorta(n.createdAt)} variante={pagina} />
        <Insignia texto={n.leidaEn ? 'Leída' : 'Sin leer'} />
        <Text style={estilo.texto}>{n.mensaje}</Text>
        <Text style={estilo.secundario}>{fecha(n.createdAt)}</Text>
        {!n.leidaEn && <Boton texto="Marcar como leída" disabled={accion.ocupado} onPress={() => marcar(n._id)} />}
      </View>)}
      <Paginador pagina={pagina} cantidad={items.length} cambiar={setPagina} />
    </>}</Resultado>
  </Pantalla>;
}

const s = StyleSheet.create({
  categoria: { color: color.accion, fontFamily: 'DMSans_700Bold', fontSize: 12, letterSpacing: 1.1 },
  tarjetaPase: { backgroundColor: color.papel, borderRadius: 14, borderWidth: 1, borderColor: color.borde, overflow: 'hidden', padding: 18, alignItems: 'center', gap: 12 },
  cabeceraPase: { alignSelf: 'stretch', marginHorizontal: -18, marginTop: -18, marginBottom: 3, paddingHorizontal: 18, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: color.noche },
  textoCabeceraPase: { color: color.papel, fontFamily: 'Manrope_700Bold', fontSize: 13, letterSpacing: 1 },
  pase: { width: '100%', maxWidth: 360, aspectRatio: 1, backgroundColor: '#fff' },
  resumenAvisos: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noLeida: { borderLeftWidth: 4, borderLeftColor: color.accion },
});
