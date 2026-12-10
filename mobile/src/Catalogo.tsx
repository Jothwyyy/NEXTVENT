import { useCallback, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FlatList, ImageBackground, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Rutas } from './App';
import { api, limite } from './api';
import type { Evento } from './api';
import Icono from './Iconos';
import { color, disponibilidad, estilo, fecha, fechaCorta } from './tema';
import { Boton, Campo, Cargando, EncabezadoSeccion, FranjaFecha, Insignia, Mensaje } from './ui';
import { useConsulta } from './useConsulta';

export function Catalogo({ navigation }: NativeStackScreenProps<Rutas, 'Catalogo'>) {
  const [entrada, setEntrada] = useState('');
  const [texto, setTexto] = useState('');
  const [disponible, setDisponible] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [enFoco, setEnFoco] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [categoria, setCategoria] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [filtros, aplicarFiltros] = useState({ categoria: '', desde: '', hasta: '' });
  const lista = useRef<FlatList<Evento>>(null);
  const pedir = useCallback((signal: AbortSignal) => api.catalogo(pagina, texto, disponible, signal, filtros), [pagina, texto, disponible, filtros]);
  const { datos, cargando, error, recargar } = useConsulta(pedir);

  function buscar() {
    Keyboard.dismiss();
    lista.current?.scrollToOffset({ offset: 0, animated: false });
    setTexto(entrada.trim());
    aplicarFiltros({ categoria: categoria.trim(), desde: desde.trim(), hasta: hasta.trim() });
    setPagina(1);
  }

  function cambiarPagina(n: number) {
    lista.current?.scrollToOffset({ offset: 0, animated: false });
    setPagina(n);
  }

  return <SafeAreaView style={s.pantalla} edges={['left', 'right']}>
    <FlatList
      ref={lista}
      data={datos}
      keyExtractor={evento => evento._id}
      contentContainerStyle={estilo.pagina}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onRefresh={recargar}
      refreshing={cargando && datos !== undefined}
      ListHeaderComponent={<View style={s.cabecera}>
        <ImageBackground source={{ uri: 'https://nextvent.vercel.app/evento-nextfest.png' }} resizeMode="cover" imageStyle={s.fotoPortada} style={s.portada}>
          <View style={s.velo} />
          <View style={s.portadaTexto}>
            <View style={s.portadaEtiquetaFila}><Text style={s.portadaEtiqueta}>AGENDA ABIERTA</Text><View style={s.linea} /></View>
            <Text accessibilityRole="header" style={s.portadaTitulo}>Lo mejor{'\n'}pasa <Text style={s.acento}>en vivo.</Text></Text>
            <Text style={s.portadaBajada}>Descubre eventos que te mueven, reserva tu lugar y lleva tu pase contigo.</Text>
            <Boton texto="Explorar eventos" icono="arrow-down" onPress={() => lista.current?.scrollToOffset({ offset: 360, animated: true })} />
          </View>
          <View style={s.portadaIcono}><Icono name="ticket-outline" size={26} color={color.tinta} /></View>
          <View style={s.portadaPie}><Text style={s.portadaPieTexto}>LA EXPERIENCIA ES EN VIVO</Text><Icono name="open-outline" size={21} color={color.papel}/></View>
        </ImageBackground>
        <EncabezadoSeccion etiqueta="ELIGE TU PRÓXIMA EXPERIENCIA" titulo="Explora la agenda" descripcion="Eventos publicados, cerca de ti." />
        <View style={s.filtros}>
          <View style={[s.busqueda, enFoco && s.foco]}>
            <Icono name="search-outline" size={20} color={color.secundario} />
            <TextInput
              accessibilityLabel="Buscar por título o descripción"
              value={entrada}
              onChangeText={setEntrada}
              onFocus={() => setEnFoco(true)}
              onBlur={() => setEnFoco(false)}
              onSubmitEditing={buscar}
              placeholder="Buscar en nombre o descripción"
              placeholderTextColor={color.secundario}
              returnKeyType="search"
              maxLength={100}
              style={s.entrada}
            />
          </View>
          {mostrarFiltros && <>
            <Campo etiqueta="Categoría" value={categoria} onChangeText={setCategoria} maxLength={60} />
            <Campo etiqueta="Desde (AAAA-MM-DD)" value={desde} onChangeText={setDesde} maxLength={10} placeholder="2027-04-10" autoCorrect={false} />
            <Campo etiqueta="Hasta (AAAA-MM-DD)" value={hasta} onChangeText={setHasta} maxLength={10} placeholder="2027-04-30" autoCorrect={false} />
            <Boton texto="Quitar filtros de categoría y fechas" onPress={() => { setCategoria(''); setDesde(''); setHasta(''); aplicarFiltros({ categoria: '', desde: '', hasta: '' }); setPagina(1); }} />
          </>}
          <View style={estilo.fila}>
            <Boton texto="Aplicar filtros" primario icono="options-outline" onPress={buscar} />
            <Boton texto="Con lugares" activo={disponible} compacto onPress={() => { setDisponible(valor => !valor); setPagina(1); }} />
            <Boton texto={mostrarFiltros ? 'Menos filtros' : 'Más filtros'} activo={mostrarFiltros} compacto onPress={() => setMostrarFiltros(v => !v)} />
          </View>
          {texto ? <Text style={estilo.secundario} accessibilityLiveRegion="polite">Resultados para «{texto}»</Text> : null}
        </View>
      </View>}
      ListEmptyComponent={cargando && !datos ? <Cargando /> : error ? <Mensaje
        titulo="No se pudo cargar el catálogo" texto={error.message} accion={{ texto: 'Reintentar', ejecutar: recargar }}
      /> : <Mensaje titulo="No encontramos eventos" texto={pagina > 1 ? 'No hay más resultados en esta página.' : 'Prueba otra búsqueda o cambia el filtro de cupo.'} />}
      renderItem={({ item, index }) => <Pressable
        accessibilityRole="button"
        accessibilityHint="Abre el detalle del evento"
        style={({ pressed }) => [estilo.tarjeta, pressed && s.tarjetaPresionada]}
        onPress={() => navigation.navigate('Detalle', { eventoInicial: item })}
      >
        <FranjaFecha texto={fechaCorta(item.fechaInicio)} variante={index} />
        <Text style={s.categoria}>{item.categorias.slice(0, 2).join(' / ') || 'EVENTO'}</Text>
        <Text style={estilo.subtitulo}>{item.titulo}</Text>
        <View style={s.metadatos}><Icono name="location-outline" size={17} color={color.secundario}/><Text style={estilo.secundario}>{item.ubicacion.nombre ? `${item.ubicacion.nombre} · ` : ''}{item.ubicacion.ciudad}</Text></View>
        <View style={estilo.fila}><Insignia texto={disponibilidad(item)} /><Text style={s.detalle}>Ver evento <Icono name="arrow-forward" size={16} color={color.accion}/></Text></View>
      </Pressable>}
      ListFooterComponent={pagina > 1 || datos?.length === limite ? <View style={estilo.fila}>
        {pagina > 1 && <Boton texto="Anterior" onPress={() => cambiarPagina(pagina - 1)} />}
        <Text style={estilo.secundario}>Página {pagina}</Text>
        {datos?.length === limite && <Boton texto="Siguiente" onPress={() => cambiarPagina(pagina + 1)} />}
      </View> : undefined}
    />
  </SafeAreaView>;
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  cabecera: { gap: 16 },
  portada: { minHeight: 390, overflow: 'hidden', borderRadius: 18, backgroundColor: color.noche, justifyContent: 'center' },
  fotoPortada: { borderRadius: 18 },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: '#091323b8' },
  portadaTexto: { padding: 24, gap: 14, alignItems: 'flex-start' },
  portadaEtiquetaFila: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  portadaEtiqueta: { color: '#ffb5a2', fontFamily: 'DMSans_700Bold', fontSize: 12, letterSpacing: 1.6 },
  linea: { width: 28, height: 1, backgroundColor: '#a36d67' },
  portadaTitulo: { color: color.papel, fontFamily: 'Manrope_800ExtraBold', fontSize: 40, lineHeight: 42, letterSpacing: -2 },
  acento: { color: color.coral },
  portadaBajada: { color: color.contraste, fontFamily: 'DMSans_400Regular', fontSize: 16, lineHeight: 24, maxWidth: 310 },
  portadaIcono: { position: 'absolute', right: 20, top: 20, width: 48, height: 48, borderRadius: 11, backgroundColor: color.coral, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '8deg' }] },
  portadaPie: { position: 'absolute', right: 18, bottom: 15, left: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  portadaPieTexto: { color: color.papel, fontFamily: 'DMSans_700Bold', fontSize: 10, letterSpacing: 1.4 },
  filtros: { gap: 10 },
  busqueda: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, borderRadius: 9, borderWidth: 1, borderColor: color.borde, backgroundColor: color.papel },
  entrada: { flex: 1, minHeight: 48, color: color.tinta, backgroundColor: 'transparent', paddingHorizontal: 2, paddingVertical: 10, fontFamily: 'DMSans_400Regular', fontSize: 16 },
  foco: { borderColor: color.foco, borderWidth: 2 },
  tarjetaPresionada: { backgroundColor: color.azulSuave },
  detalle: { marginLeft: 'auto', color: color.accion, fontFamily: 'DMSans_700Bold', fontSize: 14 },
  categoria: { color: color.accion, fontFamily: 'DMSans_700Bold', fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase' },
  metadatos: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
