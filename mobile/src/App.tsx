import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import type { ComponentProps } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import type { Evento } from './api';
import { Catalogo } from './Catalogo';
import { Detalle } from './Detalle';
import { MiCuenta } from './MiCuenta';
import { EventoInvitado, Inscripciones, Invitaciones, Notificaciones, Pase } from './Participante';
import { Enviadas, Gestion, Organizador } from './Organizador';
import { Editor } from './Editor';
import { Escaner, Inscritos } from './AccesoEvento';
import { ProveedorSesion } from './sesion';
import { BarraNavegacion, Marca } from './ui';
import { color } from './tema';

export type Rutas = {
  Catalogo: undefined;
  Detalle: { eventoInicial: Evento };
  MiCuenta: undefined;
  Inscripciones: undefined;
  Pase: { id: string; titulo: string };
  Invitaciones: undefined;
  EventoInvitado: { id: string };
  Notificaciones: undefined;
  Organizador: undefined;
  Gestion: { id: string };
  Editor: { id?: string };
  Enviadas: { id: string };
  Inscritos: { id: string };
  Escaner: { id: string };
};
export type PantallaProps<R extends keyof Rutas> = NativeStackScreenProps<Rutas, R>;
const Stack = createNativeStackNavigator<Rutas>();
const tema = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: color.accion, background: color.crema, card: color.crema, text: color.tinta, border: color.borde },
};

export default function App() {
  const [fuentes] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold });
  const conNavegacion: NonNullable<ComponentProps<typeof Stack.Navigator>['screenLayout']> = ({ children, route, navigation }) => {
    const sinBarra = ['Detalle', 'Pase', 'EventoInvitado', 'Gestion', 'Editor', 'Enviadas', 'Inscritos', 'Escaner'];
    return <View style={{ flex: 1 }}>{children}{!sinBarra.includes(route.name) &&
      <BarraNavegacion ruta={route.name as keyof Rutas} navigation={navigation as NativeStackNavigationProp<Rutas>} />}</View>;
  };
  if (!fuentes) return null;
  return <SafeAreaProvider>
    <StatusBar style="dark" />
    <ProveedorSesion><NavigationContainer theme={tema}>
      <Stack.Navigator screenLayout={conNavegacion} screenOptions={{
        headerTintColor: color.tinta, headerTitle: () => <Marca/>, headerTitleAlign: 'left',
        headerStyle: { backgroundColor: color.crema }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal',
      }}>
        <Stack.Screen name="Catalogo" component={Catalogo} options={{ title: 'NEXTVENT' }} />
        <Stack.Screen name="Detalle" component={Detalle} options={{ title: 'Detalle del evento' }} />
        <Stack.Screen name="MiCuenta" component={MiCuenta} options={{ title: 'Mi cuenta' }} />
        <Stack.Screen name="Inscripciones" component={Inscripciones} options={{ title: 'Mis inscripciones' }} />
        <Stack.Screen name="Pase" component={Pase} options={{ title: 'Pase QR' }} />
        <Stack.Screen name="Invitaciones" component={Invitaciones} options={{ title: 'Mis invitaciones' }} />
        <Stack.Screen name="EventoInvitado" component={EventoInvitado} options={{ title: 'Evento por invitación' }} />
        <Stack.Screen name="Notificaciones" component={Notificaciones} options={{ title: 'Notificaciones' }} />
        <Stack.Screen name="Organizador" component={Organizador} options={{ title: 'Mis eventos' }} />
        <Stack.Screen name="Gestion" component={Gestion} options={{ title: 'Gestionar evento' }} />
        <Stack.Screen name="Editor" component={Editor} options={{ title: 'Editor de eventos' }} />
        <Stack.Screen name="Enviadas" component={Enviadas} options={{ title: 'Invitaciones enviadas' }} />
        <Stack.Screen name="Inscritos" component={Inscritos} options={{ title: 'Personas inscritas' }} />
        <Stack.Screen name="Escaner" component={Escaner} options={{ title: 'Control de acceso' }} />
      </Stack.Navigator>
    </NavigationContainer></ProveedorSesion>
  </SafeAreaProvider>;
}
