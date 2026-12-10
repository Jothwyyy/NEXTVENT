import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PantallaProps } from './App';
import { api } from './api';
import { Ficha } from './Detalle';
import Icono from './Iconos';
import type { IconoNombre } from './Iconos';
import { Privado, usePrivado } from './privado';
import { useSesion } from './sesion';
import { color, disponibilidad, estilo, fecha, fechaCorta } from './tema';
import { Boton, Campo, confirmar, EncabezadoSeccion, EstadoAccion, FranjaFecha, Insignia, Mensaje, Paginador, Pantalla, Resultado, useAccion } from './ui';

const cargarResumen = (t: string, _: number, __: number, s: AbortSignal) => api.resumen(t, s);
const cargarEventos = (t: string, p: number, _: number, s: AbortSignal) => api.organizados(t, p, s);
const cargarEvento = (t: string, id: string, _: number, s: AbortSignal) => api.propio(t, id, s);
const cargarEstadisticas = (t: string, id: string, _: number, s: AbortSignal) => api.estadisticas(t, id, s);

export function Organizador(props: PantallaProps<'Organizador'>) {
  return <Privado rol="organizador" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><Panel {...props} /></Privado>;
}

function Panel({ navigation }: PantallaProps<'Organizador'>) {
  const [pagina, setPagina] = useState(1);
  const resumen = usePrivado(cargarResumen, 0, 0);
  const eventos = usePrivado(cargarEventos, pagina, 0);
  return <Pantalla recargar={() => { resumen.recargar(); eventos.recargar(); }} cargando={resumen.cargando || eventos.cargando}>
    <EncabezadoSeccion etiqueta="ESPACIO DEL ORGANIZADOR" titulo="Mis eventos" descripcion="Gestiona tus publicaciones, inscripciones y accesos." />
    <Boton texto="Crear evento" primario icono="add" onPress={() => navigation.navigate('Editor', {})} />
    <Resultado consulta={resumen}>{r => <View style={s.metricas}>
      <Metrica etiqueta="EVENTOS" valor={r.eventos} icono="calendar-outline" />
      <Metrica etiqueta="PUBLICADOS" valor={r.eventosPublicados} icono="globe-outline" />
      <Metrica etiqueta="INSCRIPCIONES" valor={r.inscripcionesConfirmadas} icono="ticket-outline" />
      <Metrica etiqueta="ASISTENCIAS" valor={r.asistenciasRegistradas} icono="checkmark-circle-outline" />
    </View>}</Resultado>
    <EncabezadoSeccion etiqueta="TU AGENDA" titulo="Publicaciones" />
    <Resultado consulta={eventos}>{items => <>
      {!items.length && <Mensaje titulo="No hay eventos en esta página" />}
      {items.map((e, index) => <View key={e._id} style={estilo.tarjeta}>
        <FranjaFecha texto={fechaCorta(e.fechaInicio)} variante={index} />
        <View style={estilo.fila}><Insignia texto={disponibilidad(e)} /><Insignia texto={e.visibilidad === 'publico' ? 'Público' : 'Por invitación'} /></View>
        <Text accessibilityRole="header" style={estilo.subtitulo}>{e.titulo}</Text>
        <Text style={estilo.secundario}>{fecha(e.fechaInicio)}</Text>
        <Boton texto="Gestionar evento" icono="arrow-forward" onPress={() => navigation.navigate('Gestion', { id: e._id })} />
      </View>)}
      <Paginador pagina={pagina} cantidad={items.length} cambiar={setPagina} />
    </>}</Resultado>
  </Pantalla>;
}

export function Gestion(props: PantallaProps<'Gestion'>) {
  return <Privado rol="organizador" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><GestionEvento {...props} /></Privado>;
}

function GestionEvento({ navigation, route }: PantallaProps<'Gestion'>) {
  const { id } = route.params;
  const consulta = usePrivado(cargarEvento, id, 0);
  const estadisticas = usePrivado(cargarEstadisticas, id, 0);
  const { privada } = useSesion();
  const accion = useAccion();
  const cambiar = (operacion: 'publicar' | 'cancelar' | 'finalizar', mensaje: string) => void accion.ejecutar(async () => {
    await privada(t => api.cambiarEstado(t, id, operacion));
    consulta.recargar();
    estadisticas.recargar();
    return mensaje;
  });
  return <Pantalla recargar={() => { consulta.recargar(); estadisticas.recargar(); }} cargando={consulta.cargando || estadisticas.cargando}>
    <Resultado consulta={consulta}>{evento => {
      const antes = Date.parse(evento.fechaInicio) > Date.now();
      const editable = evento.estado === 'borrador' || (evento.estado === 'publicado' && antes);
      return <>
        <Ficha evento={evento} />
        <View style={estilo.tarjeta}>
          <Text accessibilityRole="header" style={estilo.subtitulo}>Control del evento</Text>
          <Text style={estilo.secundario}>{evento.visibilidad === 'publico' ? 'Evento público' : 'Evento por invitación'} · Capacidad: {evento.capacidad}</Text>
          <EstadoAccion {...accion} />
          {editable && <Boton texto="Editar evento" icono="create-outline" onPress={() => navigation.navigate('Editor', { id })} />}
          {evento.estado === 'borrador' && antes && <Boton texto="Publicar evento" primario icono="paper-plane-outline" disabled={accion.ocupado} onPress={() => cambiar('publicar', 'Evento publicado.')} />}
          {editable && <Boton texto="Cancelar evento" peligro icono="close-circle-outline" disabled={accion.ocupado} onPress={() => confirmar('Cancelar evento', 'Se revocarán los pases y se liberarán los cupos. Esta acción no se puede deshacer.', 'Cancelar evento', () => cambiar('cancelar', 'Evento cancelado.'))} />}
          {evento.estado === 'publicado' && evento.fase === 'finalizado' && <Boton texto="Finalizar evento" disabled={accion.ocupado} onPress={() => confirmar('Finalizar evento', 'El historial de asistencia se conservará.', 'Finalizar evento', () => cambiar('finalizar', 'Evento finalizado.'))} />}
          <Boton texto="Ver inscritos" icono="people-outline" onPress={() => navigation.navigate('Inscritos', { id })} />
          {evento.estado === 'publicado' && evento.fase !== 'finalizado' && <Boton texto="Control de acceso" primario icono="scan-outline" onPress={() => navigation.navigate('Escaner', { id })} />}
          {evento.visibilidad === 'invitacion' && <Boton texto="Gestionar invitaciones" icono="mail-outline" onPress={() => navigation.navigate('Enviadas', { id })} />}
        </View>
        <Resultado consulta={estadisticas}>{e => <View style={estilo.tarjeta}>
          <Text accessibilityRole="header" style={estilo.subtitulo}>Estadísticas</Text>
          <Text style={estilo.texto}>{e.inscritosConfirmados} confirmados · {e.asistentes} asistentes</Text>
          <Text style={estilo.texto}>{e.lugaresDisponibles} lugares disponibles</Text>
          <Text style={estilo.texto}>Ocupación: {e.porcentajeOcupacion}% · Asistencia: {e.porcentajeAsistencia}%</Text>
          <Boton texto="Compartir lista CSV" icono="share-outline" disabled={accion.ocupado} onPress={() => void accion.ejecutar(async () => {
            if (!await Sharing.isAvailableAsync()) throw new Error('No se pueden compartir archivos en este dispositivo.');
            const csv = await privada(t => api.csv(t, id));
            const archivo = new File(Paths.cache, `nextvent-inscripciones-${id}.csv`);
            archivo.create({ overwrite: true });
            try {
              archivo.write(csv.startsWith('\uFEFF') ? csv : `\uFEFF${csv}`);
              await Sharing.shareAsync(archivo.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Compartir lista de inscritos' });
            } finally {
              if (archivo.exists) archivo.delete();
            }
          })} />
        </View>}</Resultado>
      </>;
    }}</Resultado>
  </Pantalla>;
}

export function Enviadas(props: PantallaProps<'Enviadas'>) {
  return <Privado rol="organizador" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><Invitar id={props.route.params.id} /></Privado>;
}

function Invitar({ id }: { id: string }) {
  const [pagina, setPagina] = useState(1);
  const [email, setEmail] = useState('');
  const consulta = usePrivado(api.enviados, id, pagina);
  const evento = usePrivado(cargarEvento, id, 0);
  const { privada } = useSesion();
  const accion = useAccion();
  return <Pantalla recargar={() => { consulta.recargar(); evento.recargar(); }} cargando={consulta.cargando || evento.cargando}>
    <EncabezadoSeccion etiqueta="ACCESO ESPECIAL" titulo="Invitaciones" descripcion="Invita a las personas que podrán encontrar este evento." />
    <Resultado consulta={evento}>{e => <View style={estilo.tarjeta}>
      <Text accessibilityRole="header" style={estilo.subtitulo}>{e.titulo}</Text>
      <EstadoAccion {...accion} />
      {e.visibilidad === 'invitacion' && e.estado === 'publicado' && e.fase === 'proximo' ? <>
        <Text style={estilo.secundario}>La invitación aparecerá en la cuenta asociada al correo y no reserva un cupo.</Text>
        <Campo etiqueta="Correo de la persona invitada" value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoCapitalize="none" editable={!accion.ocupado} />
        <Boton texto="Enviar invitación" primario icono="mail-outline" disabled={!email.trim() || accion.ocupado} onPress={() => void accion.ejecutar(async () => {
          await privada(t => api.invitar(t, id, email.trim()));
          setEmail('');
          setPagina(1);
          consulta.recargar();
          return 'Invitación enviada.';
        })} />
      </> : <Text style={estilo.secundario}>Solo puedes invitar a un evento por invitación publicado que aún no empieza.</Text>}
    </View>}</Resultado>
    <Resultado consulta={consulta}>{items => <>
      {!items.length && <Mensaje titulo="No hay invitaciones en esta página" />}
      {items.map(i => <View style={estilo.tarjeta} key={i._id}><Text style={estilo.texto}>{i.email}</Text><Text style={estilo.secundario}>{fecha(i.createdAt)}</Text></View>)}
      <Paginador pagina={pagina} cantidad={items.length} cambiar={setPagina} />
    </>}</Resultado>
  </Pantalla>;
}

function Metrica({ etiqueta, valor, icono }: { etiqueta: string; valor: number; icono: IconoNombre }) {
  return <View style={s.metrica}>
    <Icono name={icono} size={20} color={color.accion}/>
    <Text style={s.valor}>{valor}</Text>
    <Text style={s.etiquetaMetrica}>{etiqueta}</Text>
  </View>;
}

const s = StyleSheet.create({
  metricas: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metrica: { flexBasis: '47%', flexGrow: 1, minHeight: 104, backgroundColor: color.papel, borderWidth: 1, borderColor: color.borde, borderRadius: 12, padding: 14, gap: 7 },
  valor: { color: color.tinta, fontFamily: 'Manrope_800ExtraBold', fontSize: 30, lineHeight: 34 },
  etiquetaMetrica: { color: color.secundario, fontFamily: 'DMSans_700Bold', fontSize: 11, letterSpacing: 0.75 },
});
