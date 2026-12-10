import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { api, base, ErrorApi } from './api';
import type { Cuenta } from './api';

type Sesion = { token: string; cuenta: Cuenta };
type ContextoSesion = {
  cuenta: Cuenta | undefined;
  cargando: boolean;
  error: string;
  reintentar: () => void;
  entrar: (email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
  privada: <T>(operacion: (token: string) => Promise<T>) => Promise<T>;
  actualizar: (nombre: string, email: string) => Promise<void>;
};

const contexto = createContext<ContextoSesion | null>(null);
const clave = 'nextvent.sesion';
const opciones = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export function ProveedorSesion({ children }: PropsWithChildren) {
  const [sesion, setSesion] = useState<Sesion>();
  const [intento, setIntento] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const tokenActivo = useRef<string | undefined>(undefined);

  useEffect(() => {
    const control = new AbortController();
    async function restaurar() {
      try {
        const valor = await SecureStore.getItemAsync(clave, opciones);
        if (!valor || control.signal.aborted) return;
        const guardada = JSON.parse(valor);
        if (guardada?.base !== base || typeof guardada?.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(guardada.token)) return;
        const cuenta = await api.cuenta(guardada.token, control.signal);
        if (!control.signal.aborted) {
          tokenActivo.current = guardada.token;
          setSesion({ token: guardada.token, cuenta });
        }
      } catch (e) {
        if (control.signal.aborted) return;
        if (e instanceof ErrorApi && e.estado === 401) {
          await SecureStore.deleteItemAsync(clave, opciones).catch(() => {});
        } else {
          setError('No se pudo comprobar tu sesión. Revisa la conexión y reintenta.');
        }
      } finally {
        if (!control.signal.aborted) setCargando(false);
      }
    }
    void restaurar();
    return () => control.abort();
  }, [intento]);

  async function entrar(email: string, password: string) {
    const nueva = await api.login(email, password);
    try {
      await SecureStore.setItemAsync(clave, JSON.stringify({ base, token: nueva.token }), opciones);
    } catch {
      await api.logout(nueva.token).catch(() => {});
      throw new Error('No se pudo guardar la sesión de forma segura en este dispositivo.');
    }
    tokenActivo.current = nueva.token;
    setSesion(nueva);
  }

  async function salir() {
    if (!sesion) return;
    await api.logout(sesion.token);
    try {
      await SecureStore.deleteItemAsync(clave, opciones);
    } finally {
      tokenActivo.current = undefined;
      setSesion(undefined);
    }
  }

  const token = sesion?.token;
  const privada = useCallback(async <T,>(operacion: (token: string) => Promise<T>): Promise<T> => {
    if (!token || tokenActivo.current !== token) throw new ErrorApi(401, 'Inicia sesión para continuar.');
    try {
      return await operacion(token);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401 && tokenActivo.current === token) {
        tokenActivo.current = undefined;
        setSesion(undefined);
        await SecureStore.deleteItemAsync(clave, opciones).catch(() => {});
      }
      throw e;
    }
  }, [token]);

  async function actualizar(nombre: string, email: string) {
    const cuenta = await privada(t => api.actualizarCuenta(t, nombre, email));
    setSesion(anterior => anterior?.token === token && anterior ? { ...anterior, cuenta } : anterior);
  }

  return <contexto.Provider value={{ cuenta: sesion?.cuenta, cargando, error, entrar, salir, privada, actualizar, reintentar: () => {
    setError('');
    setCargando(true);
    setIntento(n => n + 1);
  } }}>{children}</contexto.Provider>;
}

export function useSesion() {
  const sesion = useContext(contexto);
  if (!sesion) throw new Error('Falta el proveedor de sesión.');
  return sesion;
}
