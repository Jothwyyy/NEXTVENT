import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from './api';
import type { Cuenta } from './api';
import { useSesion } from './sesion';
import Icono from './Iconos';
import { color, estilo } from './tema';
import { Boton, Campo, Cargando, EncabezadoSeccion, Etiqueta, Insignia, Marca, Mensaje, EstadoAccion, useAccion } from './ui';

export function MiCuenta() {
  const { cuenta, cargando, error: errorSesion, reintentar, entrar, salir } = useSesion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [modo, setModo] = useState<'login' | 'registro' | 'recuperar'>('login');
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState<Cuenta['rol']>('participante');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const enCurso = useRef(false);
  const campoClave = useRef<ComponentRef<typeof TextInput>>(null);

  async function ejecutar() {
    if (enCurso.current) return;
    if (!cuenta && (!email.trim() || (modo !== 'recuperar' && !password))) {
      setError(modo === 'recuperar' ? 'Escribe tu correo.' : 'Escribe tu correo y tu contraseña.');
      return;
    }
    enCurso.current = true;
    setOcupado(true);
    setError('');
    setAviso('');
    Keyboard.dismiss();
    try {
      if (cuenta) await salir();
      else if (modo === 'registro') {
        await api.registro(nombre.trim(), email.trim(), password, rol);
        setModo('login');
        setAviso('Cuenta creada. Ya puedes iniciar sesión.');
      } else if (modo === 'recuperar') {
        const { mensaje } = await api.recuperar(email.trim());
        setAviso(`${mensaje} Abre el enlace del correo para continuar.`);
      } else await entrar(email.trim(), password);
      setPassword('');
      setVisible(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la solicitud.');
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  function cambiarModo(valor: typeof modo) {
    setModo(valor);
    setError('');
    setAviso('');
    setPassword('');
    setVisible(false);
  }

  return <SafeAreaView style={s.pantalla} edges={['left', 'right']}>
    <KeyboardAvoidingView style={s.pantalla} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={estilo.pagina} keyboardShouldPersistTaps="handled">
        {cargando ? <Cargando texto="Comprobando tu sesión…" /> : errorSesion ? <Mensaje titulo="No se pudo recuperar la sesión" texto={errorSesion} accion={{ texto: 'Reintentar', ejecutar: reintentar }} /> : cuenta ? <>
          <View style={s.perfilHero}>
            <View style={s.avatar}><Text style={s.avatarTexto}>{cuenta.nombre.slice(0, 1).toUpperCase()}</Text></View>
            <Etiqueta oscura>MI ESPACIO NEXTVENT</Etiqueta>
            <Text accessibilityRole="header" style={s.perfilNombre}>{cuenta.nombre}</Text>
            <Text style={s.perfilEmail}>{cuenta.email}</Text>
            <Insignia texto={cuenta.rol === 'organizador' ? 'Organizador' : 'Participante'} />
          </View>
          <View style={estilo.tarjeta}>
            <EncabezadoSeccion etiqueta="TU CUENTA" titulo="Datos personales" descripcion="Actualiza los datos asociados a tu acceso." />
            <EditarPerfil key={cuenta._id} cuenta={cuenta} disabled={ocupado} />
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            <Boton texto={ocupado ? 'Cerrando sesión…' : 'Cerrar sesión'} icono="log-out-outline" disabled={ocupado} onPress={() => void ejecutar()} />
          </View>
        </> : <>
          <View style={s.accesoVisual}>
            <View style={s.accesoSuperior}><Marca oscura/><Icono name="ticket-outline" size={27} color={color.coral}/></View>
            <Etiqueta oscura>TU CUENTA · NEXTVENT</Etiqueta>
            <Text style={s.accesoTitulo}>Lo mejor pasa <Text style={s.acento}>en vivo.</Text></Text>
            <Text style={s.accesoTexto}>Entra a tu espacio para reservar, descubrir y organizar experiencias.</Text>
          </View>
          <View style={estilo.tarjeta}>
          <Text accessibilityRole="header" style={estilo.titulo}>{modo === 'registro' ? 'Crear cuenta' : modo === 'recuperar' ? 'Recuperar contraseña' : 'Iniciar sesión'}</Text>
          <Text style={estilo.secundario}>{modo === 'recuperar' ? 'Recibirás un enlace para elegir una nueva contraseña.' : 'Tu cuenta funciona en la app y en la web de NEXTVENT.'}</Text>
          {modo === 'registro' && <Campo etiqueta="Nombre completo" value={nombre} onChangeText={setNombre} autoComplete="name" maxLength={100} editable={!ocupado} />}
          <Text style={estilo.texto}>Correo electrónico</Text>
          <TextInput accessibilityLabel="Correo electrónico" style={s.entrada} value={email} onChangeText={setEmail} editable={!ocupado}
            autoComplete="username" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={254}
            returnKeyType={modo === 'recuperar' ? 'go' : 'next'} onSubmitEditing={() => modo === 'recuperar' ? void ejecutar() : campoClave.current?.focus()} />
          {modo !== 'recuperar' && <><Text style={estilo.texto}>Contraseña{modo === 'registro' ? ' (mínimo 8 caracteres)' : ''}</Text>
          <TextInput ref={campoClave} accessibilityLabel="Contraseña" style={s.entrada} value={password} onChangeText={setPassword} editable={!ocupado}
            autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
            returnKeyType="go" onSubmitEditing={() => void ejecutar()} />
          <Boton texto={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} disabled={ocupado} onPress={() => setVisible(v => !v)} /></>}
          {modo === 'registro' && <><Text style={estilo.texto}>Tipo de cuenta</Text><View style={estilo.fila}>
            <View style={s.rol}><Boton texto="Participante" icono="person-outline" activo={rol === 'participante'} disabled={ocupado} onPress={() => setRol('participante')} /><Text style={estilo.secundario}>Reserva y lleva tus pases contigo.</Text></View>
            <View style={s.rol}><Boton texto="Organizador" icono="calendar-outline" activo={rol === 'organizador'} disabled={ocupado} onPress={() => setRol('organizador')} /><Text style={estilo.secundario}>Publica eventos y controla accesos.</Text></View>
          </View></>}
          <EstadoAccion error={error} exito={aviso} />
          <Boton texto={ocupado ? 'Enviando…' : modo === 'registro' ? 'Registrarme' : modo === 'recuperar' ? 'Enviar enlace' : 'Entrar'} primario disabled={ocupado} onPress={() => void ejecutar()} />
          {modo === 'login' ? <View style={estilo.fila}>
            <Boton texto="Crear cuenta" disabled={ocupado} onPress={() => cambiarModo('registro')} />
            <Boton texto="Olvidé mi contraseña" disabled={ocupado} onPress={() => cambiarModo('recuperar')} />
          </View> : <Boton texto="Volver al inicio de sesión" disabled={ocupado} onPress={() => cambiarModo('login')} />}
          </View>
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function EditarPerfil({ cuenta, disabled }: { cuenta: Cuenta; disabled: boolean }) {
  const { actualizar } = useSesion();
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [email, setEmail] = useState(cuenta.email);
  const accion = useAccion();
  return <>
    <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} maxLength={100} editable={!disabled && !accion.ocupado} />
    <Campo etiqueta="Correo electrónico" value={email} onChangeText={setEmail} maxLength={254} autoCapitalize="none" keyboardType="email-address" editable={!disabled && !accion.ocupado} />
    <EstadoAccion {...accion} />
    <Boton texto="Guardar perfil" primario disabled={disabled || accion.ocupado || (nombre.trim() === cuenta.nombre && email.trim() === cuenta.email)} onPress={() => void accion.ejecutar(async () => {
      await actualizar(nombre.trim(), email.trim());
      return 'Perfil actualizado.';
    })} />
  </>;
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  entrada: { minHeight: 48, borderWidth: 1, borderColor: color.borde, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: 'DMSans_400Regular', fontSize: 16, color: color.tinta, backgroundColor: color.papel },
  error: { color: color.accion, fontFamily: 'DMSans_400Regular', fontSize: 15 },
  accesoVisual: { backgroundColor: color.noche, borderRadius: 18, padding: 24, gap: 12 },
  accesoSuperior: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  accesoTitulo: { color: color.papel, fontFamily: 'Manrope_800ExtraBold', fontSize: 34, lineHeight: 39, letterSpacing: -1.5 },
  acento: { color: color.coral },
  accesoTexto: { color: color.contraste, fontFamily: 'DMSans_400Regular', fontSize: 16, lineHeight: 24 },
  rol: { flex: 1, minWidth: '45%', gap: 6 },
  perfilHero: { backgroundColor: color.noche, borderRadius: 18, padding: 24, gap: 10 },
  avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#ffcfbf', alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  avatarTexto: { color: color.tinta, fontFamily: 'Manrope_800ExtraBold', fontSize: 26 },
  perfilNombre: { color: color.papel, fontFamily: 'Manrope_800ExtraBold', fontSize: 28, lineHeight: 34 },
  perfilEmail: { color: color.contraste, fontFamily: 'DMSans_400Regular', fontSize: 16 },
});
