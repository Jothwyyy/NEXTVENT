import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import type { PantallaProps } from './App';
import { api } from './api';
import { Privado, usePrivado } from './privado';
import { useSesion } from './sesion';
import Icono from './Iconos';
import { color, estilo, fecha } from './tema';
import { Boton, Campo, confirmar, EncabezadoSeccion, EstadoAccion, Insignia, Mensaje, Paginador, Pantalla, Resultado, useAccion } from './ui';

const cargarEvento = (t: string, id: string, _: number, s: AbortSignal) => api.propio(t, id, s);
const formatoPase = /^[A-Za-z0-9_-]{43}$/;

export function Inscritos(props: PantallaProps<'Inscritos'>) {
  return <Privado rol="organizador" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><ListaInscritos id={props.route.params.id} /></Privado>;
}

function ListaInscritos({ id }: { id: string }) {
  const [pagina, setPagina] = useState(1);
  const consulta = usePrivado(api.inscritos, id, pagina);
  const evento = usePrivado(cargarEvento, id, 0);
  const { privada } = useSesion();
  const accion = useAccion();
  return <Pantalla recargar={() => { consulta.recargar(); evento.recargar(); }} cargando={consulta.cargando || evento.cargando}>
    <EncabezadoSeccion etiqueta="CONTROL DE ACCESO" titulo="Personas inscritas" descripcion={evento.datos?.titulo} />
    <Text style={estilo.secundario}>La asistencia manual está disponible durante el evento para inscripciones confirmadas.</Text>
    <EstadoAccion {...accion} />
    <Resultado consulta={consulta}>{items => <>
      {!items.length && <Mensaje titulo="No hay inscritos en esta página" />}
      {items.map(i => <View key={i._id} style={estilo.tarjeta}>
        <View style={s.personaCabecera}><View style={s.avatar}><Text style={s.avatarTexto}>{(i.usuario?.nombre ?? '?').slice(0, 1).toUpperCase()}</Text></View>
          <View style={s.personaNombre}><Text accessibilityRole="header" style={estilo.subtitulo}>{i.usuario?.nombre ?? 'Cuenta no disponible'}</Text>
            {i.usuario && <Text style={estilo.secundario}>{i.usuario.email}</Text>}</View>
        </View>
        <View style={estilo.fila}><Insignia texto={i.estado === 'confirmada' ? 'Inscripción confirmada' : 'Inscripción cancelada'} />
          <Insignia texto={i.asistencia.estado === 'registrada' ? 'Asistencia registrada' : 'Sin asistencia registrada'} /></View>
        {i.asistencia.fechaAsistencia && <Text style={estilo.secundario}>{fecha(i.asistencia.fechaAsistencia)}</Text>}
        {evento.datos?.fase === 'en_curso' && i.estado === 'confirmada' && i.asistencia.estado === 'pendiente' &&
          <Boton texto="Registrar asistencia manual" icono="checkmark-circle-outline" disabled={accion.ocupado} onPress={() => confirmar('Registrar asistencia', `Confirma la entrada de ${i.usuario?.nombre ?? 'esta persona'}. Si tiene un pase, dejará de ser válido.`, 'Registrar', () => void accion.ejecutar(async () => {
            const r = await privada(t => api.manual(t, id, i._id));
            consulta.recargar();
            return `Asistencia registrada: ${fecha(r.fechaAsistencia)}.`;
          }))} />}
      </View>)}
      <Paginador pagina={pagina} cantidad={items.length} cambiar={setPagina} />
    </>}</Resultado>
  </Pantalla>;
}

export function Escaner(props: PantallaProps<'Escaner'>) {
  return <Privado rol="organizador" abrirCuenta={() => props.navigation.navigate('MiCuenta')}><ControlAcceso {...props} /></Privado>;
}

function ControlAcceso({ route, navigation }: PantallaProps<'Escaner'>) {
  const { id } = route.params;
  const consulta = usePrivado(cargarEvento, id, 0);
  const { privada } = useSesion();
  const accion = useAccion();
  const [permiso, solicitar] = useCameraPermissions();
  const [camara, setCamara] = useState(false);
  const [appActiva, setAppActiva] = useState(AppState.currentState === 'active');
  const [codigo, setCodigo] = useState('');
  const leyendo = useRef(false);
  const enfocada = useIsFocused();

  useEffect(() => {
    const listener = AppState.addEventListener('change', estado => {
      setAppActiva(estado === 'active');
      if (estado !== 'active') { leyendo.current = false; setCamara(false); }
    });
    return () => listener.remove();
  }, []);
  useEffect(() => { if (!enfocada) { leyendo.current = false; setCamara(false); } }, [enfocada]);

  async function enviar(texto: string) {
    if (!formatoPase.test(texto)) throw new Error('El código no tiene el formato de un pase NEXTVENT.');
    const r = await privada(t => api.validar(t, id, texto));
    setCodigo('');
    return `Asistencia registrada: ${fecha(r.fechaAsistencia)}.`;
  }

  function detener() { leyendo.current = false; setCamara(false); }

  return <Pantalla recargar={consulta.recargar} cargando={consulta.cargando}>
    <Resultado consulta={consulta}>{evento => <>
      <EncabezadoSeccion etiqueta="PUERTA DE ENTRADA" titulo="Escáner de pases" descripcion={evento.titulo} />
      <EstadoAccion {...accion} />
      {evento.fase !== 'en_curso' ? <View style={estilo.tarjeta}>
        <Insignia texto={evento.fase === 'proximo' ? 'Próximamente' : evento.fase === 'finalizado' ? 'Evento finalizado' : 'Acceso cerrado'} />
        <Text style={estilo.secundario}>El control de acceso solo está disponible durante el evento. Actualiza esta pantalla cuando comience.</Text>
      </View> : <>
        <View style={s.scanner}>
          <View style={s.scannerEncabezado}><Icono name="scan-outline" size={21} color={color.coral}/><Text style={s.scannerTitulo}>LECTOR NEXTVENT</Text></View>
          <Text style={s.instruccion}>Centra el código QR dentro del marco para validar la entrada.</Text>
          <View style={s.visorWrap}>
            {camara && enfocada && appActiva && permiso?.granted && <CameraView style={s.visor} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onMountError={() => { detener(); void accion.ejecutar(async () => { throw new Error('No se pudo iniciar la cámara. Usa una imagen o escribe el código.'); }); }}
              onBarcodeScanned={({ data }) => {
                if (!leyendo.current || !enfocada || !appActiva) return;
                detener();
                void accion.ejecutar(() => enviar(data));
              }} />}
            {camara ? <View pointerEvents="none" style={s.marco} /> : <View style={s.espera}>
              <Icono name="qr-code-outline" size={48} color={color.coral}/><Text style={s.instruccion}>La cámara está apagada</Text>
            </View>}
          </View>
          <Boton texto={camara ? 'Apagar cámara' : 'Escanear con cámara'} primario icono={camara ? 'camera-outline' : 'scan-outline'} disabled={accion.ocupado} onPress={() => {
            if (camara) { detener(); return; }
            void accion.ejecutar(async () => {
              const resultado = permiso?.granted ? permiso : await solicitar();
              if (!resultado.granted) throw new Error('No se autorizó la cámara. Puedes cambiar los permisos, usar una imagen o escribir el código.');
              setAppActiva(AppState.currentState === 'active');
              leyendo.current = true;
              setCamara(true);
            });
          }} />
          {permiso && !permiso.granted && !permiso.canAskAgain && <Boton texto="Abrir ajustes del dispositivo" onPress={() => void accion.ejecutar(() => Linking.openSettings())} />}
        </View>
        <View style={estilo.tarjeta}>
          <Text accessibilityRole="header" style={estilo.subtitulo}>Otras formas de validar</Text>
          <Boton texto="Cargar imagen del pase" icono="image-outline" disabled={accion.ocupado} onPress={() => {
            detener();
            void accion.ejecutar(async () => {
              const resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false });
              if (resultado.canceled) return;
              const activo = resultado.assets[0];
              if (activo.fileSize && activo.fileSize > 8 * 1024 * 1024) throw new Error('Elige una imagen de 8 MB o menos.');
              const [qr] = await scanFromURLAsync(activo.uri, ['qr']);
              if (!qr) throw new Error('No se encontró un QR legible en la imagen.');
              return enviar(qr.data);
            });
          }} />
          <Campo etiqueta="Código leído del QR" value={codigo} onChangeText={setCodigo} autoCapitalize="none" autoCorrect={false} maxLength={60} editable={!accion.ocupado} />
          <Boton texto="Validar código" icono="checkmark-circle-outline" disabled={accion.ocupado || !codigo.trim()} onPress={() => { detener(); void accion.ejecutar(() => enviar(codigo.trim())); }} />
        </View>
      </>}
      <Boton texto="Ver inscritos y asistencia manual" icono="people-outline" onPress={() => navigation.navigate('Inscritos', { id })} />
    </>}</Resultado>
  </Pantalla>;
}

const s = StyleSheet.create({
  personaCabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  personaNombre: { flex: 1, gap: 3 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.coralSuave, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { color: color.tinta, fontFamily: 'Manrope_800ExtraBold', fontSize: 18 },
  scanner: { backgroundColor: color.noche, borderRadius: 14, padding: 18, gap: 12 },
  scannerEncabezado: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scannerTitulo: { color: color.papel, fontFamily: 'DMSans_700Bold', fontSize: 12, letterSpacing: 1.5 },
  instruccion: { color: color.contraste, fontFamily: 'DMSans_400Regular', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  visorWrap: { width: '100%', aspectRatio: 4 / 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#233852', borderRadius: 10, overflow: 'hidden' },
  visor: { ...StyleSheet.absoluteFill },
  marco: { width: '68%', aspectRatio: 1, borderWidth: 2, borderColor: color.coral, borderRadius: 13 },
  espera: { alignItems: 'center', gap: 10 },
});
