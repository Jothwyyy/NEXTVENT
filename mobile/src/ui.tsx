import { useRef, useState } from 'react';
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icono from './Iconos';
import type { IconoNombre } from './Iconos';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { Rutas } from './App';
import { useSesion } from './sesion';
import { limite } from './api';
import { color, estadoVisual, estilo } from './tema';

export function Boton({ texto, onPress, activo, primario = false, peligro = false, disabled = false, icono, compacto = false }: {
  texto: string; onPress: () => void; activo?: boolean; primario?: boolean; peligro?: boolean; disabled?: boolean;
  icono?: IconoNombre; compacto?: boolean;
}) {
  return <Pressable
    accessibilityRole={activo === undefined ? 'button' : 'togglebutton'}
    accessibilityState={{ checked: activo, disabled }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [s.boton, primario && s.primario, peligro && s.peligro, activo && s.activo, compacto && s.compacto, disabled && s.deshabilitado, pressed && !disabled && s.presionado]}
  >
    {icono && <Icono name={icono} size={18} color={primario || peligro ? color.papel : color.tinta} />}
    <Text style={[s.botonTexto, (primario || peligro) && s.textoPrimario]}>{texto}</Text>
  </Pressable>;
}

export function Cargando({ texto = 'Cargando eventos…' }: { texto?: string } = {}) {
  return <View style={[estilo.tarjeta, estilo.fila]} accessibilityLiveRegion="polite">
    <ActivityIndicator color={color.accion} />
    <Text style={estilo.secundario}>{texto}</Text>
  </View>;
}

export function Mensaje({ titulo, texto, accion }: {
  titulo: string; texto?: string; accion?: { texto: string; ejecutar: () => void };
}) {
  return <View style={estilo.tarjeta}>
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={estilo.subtitulo}>{titulo}</Text>
    {texto ? <Text style={estilo.secundario}>{texto}</Text> : null}
    {accion && <Boton texto={accion.texto} onPress={accion.ejecutar} />}
  </View>;
}

export function Insignia({ texto }: { texto: string }) {
  const tono = estadoVisual(texto);
  return <View style={[s.insignia, { backgroundColor: tono.fondo }]}><Text style={[s.insigniaTexto, { color: tono.texto }]}>{texto}</Text></View>;
}

export function Etiqueta({ children, oscura = false }: PropsWithChildren<{ oscura?: boolean }>) {
  return <Text style={[estilo.etiqueta, oscura && { color: color.coral }]}>{children}</Text>;
}

export function EncabezadoSeccion({ etiqueta, titulo, descripcion }: { etiqueta: string; titulo: string; descripcion?: string }) {
  return <View style={s.encabezado}>
    <Etiqueta>{etiqueta}</Etiqueta>
    <Text accessibilityRole="header" style={estilo.titulo}>{titulo}</Text>
    {descripcion && <Text style={estilo.secundario}>{descripcion}</Text>}
  </View>;
}

export function Marca({ oscura = false }: { oscura?: boolean }) {
  return <View style={s.marca} accessible accessibilityLabel="NEXTVENT">
    <View style={s.simbolo}><View style={s.paloCoral} /><View style={s.paloCrema} /></View>
    <Text style={[s.marcaTexto, oscura && { color: color.papel }]}>NEXTVENT<Text style={s.punto}>.</Text></Text>
  </View>;
}

export function SimboloMarca() {
  return <View style={s.simbolo}><View style={s.paloCoral} /><View style={s.paloCrema} /></View>;
}

export function FranjaFecha({ texto, variante = 0 }: { texto: string; variante?: number }) {
  const fondo = [color.azulSuave, color.coralSuave, color.verdeSuave][variante % 3];
  return <View style={[s.franjaFecha, { backgroundColor: fondo }]}>
    <Icono name="ticket-outline" size={20} color={color.tinta} />
    <Text style={s.franjaTexto}>{texto}</Text>
    <Icono name="open-outline" size={19} color={color.tinta} />
  </View>;
}

export function BarraNavegacion({ navigation, ruta }: { navigation: NativeStackNavigationProp<Rutas>; ruta: keyof Rutas }) {
  const { cuenta } = useSesion();
  const items: { destino: keyof Rutas; etiqueta: string; icono: IconoNombre }[] = [
    { destino: 'Catalogo', etiqueta: 'Explorar', icono: 'compass-outline' },
    ...(cuenta?.rol === 'organizador'
      ? [{ destino: 'Organizador' as const, etiqueta: 'Mis eventos', icono: 'calendar-outline' as const }]
      : cuenta?.rol === 'participante'
        ? [
            { destino: 'Inscripciones' as const, etiqueta: 'Mis pases', icono: 'ticket-outline' as const },
            { destino: 'Invitaciones' as const, etiqueta: 'Invitaciones', icono: 'mail-outline' as const },
          ] : []),
    ...(cuenta ? [{ destino: 'Notificaciones' as const, etiqueta: 'Avisos', icono: 'notifications-outline' as const }] : []),
    { destino: 'MiCuenta', etiqueta: 'Cuenta', icono: cuenta ? 'person-circle-outline' : 'person-outline' },
  ];
  return <SafeAreaView edges={['bottom']} style={s.navFondo}>
    <View style={s.nav} accessibilityRole="tablist">
      {items.map(item => {
        const seleccionado = ruta === item.destino;
        return <Pressable key={item.destino} accessibilityRole="tab" accessibilityLabel={item.etiqueta}
          accessibilityState={{ selected: seleccionado }} hitSlop={4} onPress={() => navigation.navigate(item.destino as never)}
          style={({ pressed }) => [s.navItem, pressed && s.navPresionado]}>
          <Icono name={item.icono} size={22} color={seleccionado ? color.accion : color.secundario} />
          <Text numberOfLines={1} style={[s.navTexto, seleccionado && s.navSeleccionado]}>{item.etiqueta}</Text>
        </Pressable>;
      })}
    </View>
  </SafeAreaView>;
}

export function Pantalla({ children, recargar, cargando = false }: PropsWithChildren<{ recargar?: () => void; cargando?: boolean }>) {
  return <SafeAreaView edges={['left', 'right']} style={s.flex}>
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={estilo.pagina} keyboardShouldPersistTaps="handled"
        refreshControl={recargar && <RefreshControl refreshing={cargando} onRefresh={recargar} tintColor={color.accion} colors={[color.accion]} />}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Campo({ etiqueta, multiline, ...props }: ComponentProps<typeof TextInput> & { etiqueta: string }) {
  return <View style={s.campo}>
    <Text style={estilo.texto}>{etiqueta}</Text>
    <TextInput {...props} multiline={multiline} accessibilityLabel={etiqueta} placeholderTextColor={color.secundario}
      style={[s.entrada, multiline && s.multilinea, props.style]} />
  </View>;
}

export function EstadoAccion({ error, exito }: { error?: string; exito?: string }) {
  if (!error && !exito) return null;
  return <Text accessibilityRole={error ? 'alert' : 'text'} accessibilityLiveRegion="polite" style={[estilo.texto, error && s.error]}>{error || exito}</Text>;
}

export function useAccion() {
  const bloqueo = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  return { ocupado, error, exito, ejecutar: async (operacion: () => Promise<void | string>) => {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true);
    setError('');
    setExito('');
    try { setExito(await operacion() || ''); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la operación.'); }
    finally { bloqueo.current = false; setOcupado(false); }
  } };
}

export function confirmar(titulo: string, texto: string, etiqueta: string, ejecutar: () => void) {
  Alert.alert(titulo, texto, [{ text: 'Volver', style: 'cancel' }, { text: etiqueta, style: 'destructive', onPress: ejecutar }]);
}

export function Resultado<T>({ consulta, children }: { consulta: { datos?: T; error?: Error; cargando: boolean; recargar: () => void }; children: (datos: T) => ReactNode }) {
  if (consulta.datos !== undefined) return children(consulta.datos);
  if (consulta.cargando) return <Cargando texto="Cargando…" />;
  return <Mensaje titulo="No se pudo cargar" texto={consulta.error?.message} accion={{ texto: 'Reintentar', ejecutar: consulta.recargar }} />;
}

export function Paginador({ pagina, cantidad, cambiar }: { pagina: number; cantidad: number; cambiar: (pagina: number) => void }) {
  if (pagina === 1 && cantidad < limite) return null;
  return <View style={estilo.fila}>
    {pagina > 1 && <Boton texto="Anterior" onPress={() => cambiar(pagina - 1)} />}
    <Text style={estilo.secundario}>Página {pagina}</Text>
    {cantidad === limite && <Boton texto="Siguiente" onPress={() => cambiar(pagina + 1)} />}
  </View>;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  encabezado: { gap: 7, marginBottom: 4 },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  simbolo: { width: 30, height: 30, borderRadius: 8, backgroundColor: color.tinta, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3 },
  paloCoral: { width: 5, height: 15, backgroundColor: color.coral, transform: [{ skewX: '-22deg' }] },
  paloCrema: { width: 5, height: 15, backgroundColor: color.crema, transform: [{ skewX: '-22deg' }] },
  marcaTexto: { fontFamily: 'Manrope_800ExtraBold', color: color.tinta, fontSize: 20, letterSpacing: -1.2 },
  punto: { color: color.accion },
  franjaFecha: { height: 45, borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -18, marginTop: -18, marginBottom: 4 },
  franjaTexto: { color: color.tinta, fontFamily: 'Manrope_700Bold', fontSize: 13, letterSpacing: 0.9, textTransform: 'uppercase' },
  navFondo: { backgroundColor: color.papel, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.borde },
  nav: { minHeight: 58, maxWidth: 680, width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'stretch', justifyContent: 'space-around', paddingHorizontal: 5 },
  navItem: { minWidth: 54, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 6 },
  navTexto: { color: color.secundario, fontFamily: 'DMSans_500Medium', fontSize: 11 },
  navSeleccionado: { color: color.accion, fontFamily: 'DMSans_700Bold' },
  navPresionado: { backgroundColor: color.cremaProfunda, borderRadius: 10 },
  campo: { gap: 4 },
  entrada: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: color.papel, borderWidth: 1, borderColor: color.borde, borderRadius: 8, fontFamily: 'DMSans_400Regular', fontSize: 16, color: color.tinta },
  multilinea: { minHeight: 104, textAlignVertical: 'top' },
  error: { color: color.accion },
  boton: { minHeight: Platform.select({ ios: 48, android: 48 }), paddingHorizontal: 16, paddingVertical: 10, borderRadius: 9, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 8, borderWidth: 1, borderColor: color.borde, backgroundColor: color.papel },
  primario: { backgroundColor: color.accion, borderColor: color.accion },
  peligro: { backgroundColor: color.error, borderColor: color.error },
  activo: { backgroundColor: color.coralSuave, borderColor: color.accion },
  compacto: { minHeight: 40, paddingVertical: 7, paddingHorizontal: 12 },
  deshabilitado: { opacity: 0.56 },
  presionado: { opacity: 0.78 },
  botonTexto: { fontFamily: 'DMSans_700Bold', fontSize: 15, color: color.tinta, textAlign: 'center', lineHeight: 20 },
  textoPrimario: { color: color.papel },
  insignia: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, alignSelf: 'flex-start', maxWidth: '100%' },
  insigniaTexto: { fontFamily: 'DMSans_700Bold', fontSize: 12, lineHeight: 16 },
});
