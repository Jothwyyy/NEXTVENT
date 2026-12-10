import { useCallback, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Rutas } from './App';
import { api, EventoNoDisponible } from './api';
import type { Evento } from './api';
import Icono from './Iconos';
import { useSesion } from './sesion';
import { color, disponibilidad, estilo, fecha } from './tema';
import { Boton, Cargando, EncabezadoSeccion, EstadoAccion, Insignia, Mensaje, useAccion } from './ui';
import { useConsulta } from './useConsulta';

export function Detalle({ route, navigation }: NativeStackScreenProps<Rutas, 'Detalle'>) {
  const { eventoInicial } = route.params;
  const activa = useIsFocused();
  const id = eventoInicial._id;
  const pedir = useCallback((signal: AbortSignal) => api.evento(id, signal), [id]);
  const { datos, cargando, error, recargar } = useConsulta(pedir);
  const retirado = error instanceof EventoNoDisponible;
  const evento = datos ?? (retirado ? undefined : eventoInicial);

  return <SafeAreaView style={s.pantalla} edges={['left', 'right']}>
    <ScrollView
      contentContainerStyle={estilo.pagina}
      refreshControl={<RefreshControl refreshing={cargando && !!evento} onRefresh={recargar} tintColor={color.accion} colors={[color.accion]} />}
    >
      {evento ? <>
        <Ficha evento={evento} />
        {!datos && (cargando ? <Cargando /> : <Mensaje titulo="No se pudo actualizar el detalle" texto="Estás viendo la información del catálogo." accion={{ texto: 'Reintentar', ejecutar: recargar }} />)}
        {datos && activa && <Reserva evento={datos} abrirCuenta={() => navigation.navigate('MiCuenta')} abrirInscripciones={() => navigation.navigate('Inscripciones')} recargar={recargar} />}
      </> : cargando ? <Cargando /> : <Mensaje titulo="Evento no disponible" texto={error?.message} />}
    </ScrollView>
  </SafeAreaView>;
}

export function Ficha({ evento }: { evento: Evento }) {
  return <>
    <View style={s.intro}>
      <Text style={s.introEyebrow}>{evento.categorias.join(' / ') || 'AGENDA NEXTVENT'}</Text>
      <Text accessibilityRole="header" style={s.titulo}>{evento.titulo}</Text>
      <Insignia texto={disponibilidad(evento)} />
    </View>
    <View style={estilo.tarjeta}>
      <Text accessibilityRole="header" style={estilo.subtitulo}>Lugar y horario</Text>
      <View style={s.dato}><Icono name="calendar-outline" size={20} color={color.accion}/><View style={s.datoTexto}>
        <Text style={estilo.texto}>{fecha(evento.fechaInicio)}</Text>
        <Text style={estilo.secundario}>Finaliza: {fecha(evento.fechaFin)}</Text>
      </View></View>
      <View style={estilo.separador}/>
      <View style={s.dato}><Icono name="location-outline" size={20} color={color.accion}/><View style={s.datoTexto}>
        {evento.ubicacion.nombre ? <Text style={estilo.texto}>{evento.ubicacion.nombre}</Text> : null}
        <Text style={estilo.texto}>{evento.ubicacion.direccion}</Text>
        <Text style={estilo.secundario}>{evento.ubicacion.ciudad}</Text>
      </View></View>
      <Text style={estilo.secundario}>Horarios en la zona de tu dispositivo.</Text>
    </View>
    <View style={estilo.tarjeta}>
      <EncabezadoSeccion etiqueta="LA EXPERIENCIA" titulo="Acerca del evento" />
      <Text style={estilo.texto}>{evento.descripcion}</Text>
    </View>
  </>;
}

export function Reserva({ evento, abrirCuenta, abrirInscripciones, recargar }: {
  evento: Evento; abrirCuenta: () => void; abrirInscripciones: () => void; recargar: () => void;
}) {
  const { cuenta, privada, cargando } = useSesion();
  const accion = useAccion();
  const [confirmado, setConfirmado] = useState(false);
  if (cargando) return null;
  const puedeReservar = evento.inscripcionesAbiertas && evento.cuposDisponibles > 0;
  if (cuenta?.rol === 'organizador') return <View style={s.reserva}>
    <Icono name="ticket-outline" size={26} color={color.coral}/>
    <Text accessibilityRole="header" style={s.reservaTitulo}>Reserva tu lugar</Text>
    <Text style={s.reservaTexto}>Las reservas están disponibles para cuentas de participante.</Text>
  </View>;
  if (!cuenta && !puedeReservar) return null;
  return <View style={s.reserva}>
    <Icono name="ticket-outline" size={27} color={color.coral}/>
    <Text accessibilityRole="header" style={s.reservaTitulo}>Reserva tu lugar</Text>
    <Insignia texto={disponibilidad(evento)} />
    <EstadoAccion error={accion.error} exito={confirmado ? 'Inscripción confirmada.' : undefined} />
    {puedeReservar && !confirmado && (cuenta ? <Boton texto={accion.ocupado ? 'Reservando…' : 'Inscribirme'} primario disabled={accion.ocupado} onPress={() => void accion.ejecutar(async () => {
      await privada(token => api.reservar(token, evento._id));
      setConfirmado(true);
      recargar();
    })} /> : <Boton texto="Iniciar sesión para inscribirme" primario onPress={abrirCuenta} />)}
    {cuenta && <Boton texto="Mis inscripciones" icono="ticket-outline" onPress={abrirInscripciones} />}
  </View>;
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  intro: { backgroundColor: color.noche, borderRadius: 18, padding: 24, gap: 14 },
  introEyebrow: { color: color.coral, fontFamily: 'DMSans_700Bold', fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
  titulo: { color: color.papel, fontFamily: 'Manrope_800ExtraBold', fontSize: 34, lineHeight: 39, letterSpacing: -1.1 },
  dato: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  datoTexto: { flex: 1, gap: 3 },
  reserva: { backgroundColor: color.noche, borderRadius: 14, padding: 20, gap: 12 },
  reservaTitulo: { color: color.papel, fontFamily: 'Manrope_700Bold', fontSize: 22 },
  reservaTexto: { color: color.contraste, fontFamily: 'DMSans_400Regular', fontSize: 15, lineHeight: 22 },
});
