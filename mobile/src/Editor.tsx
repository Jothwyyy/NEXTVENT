import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PantallaProps } from './App';
import { api } from './api';
import type { Evento, Visibilidad } from './api';
import { fechaIso, fechaLocal } from './fechas';
import Icono from './Iconos';
import { Privado, usePrivado } from './privado';
import { useSesion } from './sesion';
import { color, estilo } from './tema';
import { Boton, Campo, EncabezadoSeccion, EstadoAccion, Etiqueta, Pantalla, Resultado, useAccion } from './ui';

type Props = PantallaProps<'Editor'>;
const cargar = (t: string, id: string, _: number, s: AbortSignal) => api.propio(t, id, s);

export function Editor(props: Props) {
  const id = props.route.params.id;
  return <Privado rol="organizador" abrirCuenta={() => props.navigation.navigate('MiCuenta')}>
    <Pantalla>{id ? <EditorExistente id={id} navigation={props.navigation} /> : <Formulario navigation={props.navigation} />}</Pantalla>
  </Privado>;
}

function EditorExistente({ id, navigation }: { id: string; navigation: Props['navigation'] }) {
  const consulta = usePrivado(cargar, id, 0);
  return <Resultado consulta={consulta}>{evento => <Formulario key={evento._id} evento={evento} navigation={navigation} />}</Resultado>;
}

function Formulario({ evento, navigation }: { evento?: Evento; navigation: Props['navigation'] }) {
  const { privada } = useSesion();
  const accion = useAccion();
  const [titulo, setTitulo] = useState(evento?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(evento?.descripcion ?? '');
  const [inicio, setInicio] = useState(evento ? fechaLocal(evento.fechaInicio) : '');
  const [fin, setFin] = useState(evento ? fechaLocal(evento.fechaFin) : '');
  const [nombre, setNombre] = useState(evento?.ubicacion.nombre ?? '');
  const [direccion, setDireccion] = useState(evento?.ubicacion.direccion ?? '');
  const [ciudad, setCiudad] = useState(evento?.ubicacion.ciudad ?? '');
  const [capacidad, setCapacidad] = useState(evento ? String(evento.capacidad) : '');
  const [categorias, setCategorias] = useState(evento?.categorias.join(', ') ?? '');
  const [visibilidad, setVisibilidad] = useState<Visibilidad>(evento?.visibilidad ?? 'publico');
  const puedeVisibilidad = !evento || evento.estado === 'borrador';
  const editable = !evento || evento.estado === 'borrador' || (evento.estado === 'publicado' && Date.parse(evento.fechaInicio) > Date.now());
  const habilitado = editable && !accion.ocupado;
  return <>
    <EncabezadoSeccion etiqueta="ESPACIO DEL ORGANIZADOR" titulo={evento ? 'Editar evento' : 'Crear un evento'} descripcion="Las fechas se muestran en la zona horaria de tu dispositivo." />
    <View style={s.banner}>
      <Icono name="calendar-outline" size={25} color={color.coral}/>
      <View style={s.bannerTexto}><Etiqueta oscura>{evento ? 'ACTUALIZAR PUBLICACIÓN' : 'NUEVA EXPERIENCIA'}</Etiqueta>
        <Text style={s.bannerTitulo}>{evento ? 'Dale forma a tu evento.' : 'Crea un borrador.'}</Text>
      </View>
    </View>
    {!editable && <View style={estilo.tarjeta}><Text style={estilo.secundario}>Este evento ya no se puede editar.</Text></View>}
    <View style={estilo.tarjeta}>
      <View style={s.tituloBloque}><Icono name="create-outline" size={20} color={color.accion}/><Text accessibilityRole="header" style={estilo.subtitulo}>Descripción del evento</Text></View>
      <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} maxLength={200} editable={habilitado} />
      <Campo etiqueta="Descripción" value={descripcion} onChangeText={setDescripcion} maxLength={5000} multiline editable={habilitado} />
    </View>
    <View style={estilo.tarjeta}>
      <View style={s.tituloBloque}><Icono name="time-outline" size={20} color={color.accion}/><Text accessibilityRole="header" style={estilo.subtitulo}>Fecha y hora</Text></View>
      <Text style={estilo.secundario}>Usa AAAA-MM-DD HH:mm, hora local de tu dispositivo.</Text>
      <Campo etiqueta="Inicio" value={inicio} onChangeText={setInicio} placeholder="2027-04-10 15:00" maxLength={16} autoCorrect={false} editable={habilitado} />
      <Campo etiqueta="Fin" value={fin} onChangeText={setFin} placeholder="2027-04-10 17:00" maxLength={16} autoCorrect={false} editable={habilitado} />
    </View>
    <View style={estilo.tarjeta}>
      <View style={s.tituloBloque}><Icono name="location-outline" size={20} color={color.accion}/><Text accessibilityRole="header" style={estilo.subtitulo}>Lugar</Text></View>
      <Campo etiqueta="Nombre del recinto (opcional)" value={nombre} onChangeText={setNombre} editable={habilitado} />
      <Campo etiqueta="Dirección" value={direccion} onChangeText={setDireccion} editable={habilitado} />
      <Campo etiqueta="Ciudad" value={ciudad} onChangeText={setCiudad} editable={habilitado} />
    </View>
    <View style={estilo.tarjeta}>
      <View style={s.tituloBloque}><Icono name="ticket-outline" size={20} color={color.accion}/><Text accessibilityRole="header" style={estilo.subtitulo}>Cupo y acceso</Text></View>
      <Campo etiqueta="Capacidad" value={capacidad} onChangeText={setCapacidad} keyboardType="number-pad" editable={habilitado} />
      <Campo etiqueta="Categorías (separadas por comas)" value={categorias} onChangeText={setCategorias} editable={habilitado} />
      <Text style={estilo.texto}>Tipo de acceso</Text>
      {puedeVisibilidad ? <View style={estilo.fila}>
        <Boton texto="Público" icono="globe-outline" activo={visibilidad === 'publico'} disabled={!habilitado} onPress={() => setVisibilidad('publico')} />
        <Boton texto="Por invitación" icono="mail-outline" activo={visibilidad === 'invitacion'} disabled={!habilitado} onPress={() => setVisibilidad('invitacion')} />
      </View> : <Text style={estilo.secundario}>{visibilidad === 'publico' ? 'Público' : 'Por invitación'}</Text>}
    </View>
    <EstadoAccion {...accion} />
    <Boton texto={accion.ocupado ? 'Guardando…' : evento ? 'Guardar cambios' : 'Crear borrador'} primario icono="checkmark" disabled={!habilitado} onPress={() => void accion.ejecutar(async () => {
      const fechaInicio = fechaIso(inicio, evento?.fechaInicio);
      const fechaFin = fechaIso(fin, evento?.fechaFin);
      const total = Number(capacidad.trim());
      if (!titulo.trim() || !descripcion.trim() || !direccion.trim() || !ciudad.trim()) throw new Error('Completa título, descripción, dirección y ciudad.');
      if (!fechaInicio || !fechaFin || Date.parse(fechaFin) <= Date.parse(fechaInicio)) throw new Error('Indica fechas válidas; el fin debe ser posterior al inicio.');
      if (!/^\d+$/.test(capacidad.trim()) || !Number.isSafeInteger(total) || total < 1) throw new Error('Indica una capacidad entera mayor que cero.');
      const guardado = await privada(t => api.guardar(t, {
        titulo: titulo.trim(), descripcion: descripcion.trim(), fechaInicio, fechaFin, capacidad: total,
        ubicacion: { nombre: nombre.trim(), direccion: direccion.trim(), ciudad: ciudad.trim() },
        categorias: [...new Set(categorias.split(',').map(c => c.trim().toLowerCase()).filter(Boolean))],
        ...(puedeVisibilidad && { visibilidad }),
      }, evento?._id));
      if (evento) navigation.goBack();
      else navigation.replace('Gestion', { id: guardado._id });
    })} />
  </>;
}

const s = StyleSheet.create({
  banner: { backgroundColor: color.noche, borderRadius: 14, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  bannerTexto: { flex: 1, gap: 5 },
  bannerTitulo: { color: color.papel, fontFamily: 'Manrope_800ExtraBold', fontSize: 20 },
  tituloBloque: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 3 },
});
