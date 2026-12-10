import { useCallback } from 'react';
import type { PropsWithChildren } from 'react';
import type { Cuenta } from './api';
import { useSesion } from './sesion';
import { Cargando, Mensaje, Pantalla } from './ui';
import { useConsulta } from './useConsulta';

export function Privado({ children, abrirCuenta, rol }: PropsWithChildren<{ abrirCuenta: () => void; rol?: Cuenta['rol'] }>) {
  const { cuenta, cargando, error, reintentar } = useSesion();
  if (cargando) return <Pantalla><Cargando texto="Comprobando sesión…" /></Pantalla>;
  if (error) return <Pantalla><Mensaje titulo="No se pudo recuperar la sesión" texto={error} accion={{ texto: 'Reintentar', ejecutar: reintentar }} /></Pantalla>;
  if (!cuenta) return <Pantalla><Mensaje titulo="Inicia sesión para continuar" accion={{ texto: 'Mi cuenta', ejecutar: abrirCuenta }} /></Pantalla>;
  if (rol && cuenta.rol !== rol) return <Pantalla><Mensaje titulo="Esta sección requiere otro tipo de cuenta" /></Pantalla>;
  return children;
}

export function usePrivado<T, A extends string | number, B extends string | number>(
  cargar: (token: string, a: A, b: B, signal: AbortSignal) => Promise<T>, a: A, b: B,
) {
  const { privada } = useSesion();
  return useConsulta(useCallback((signal: AbortSignal) => privada(token => cargar(token, a, b, signal)), [privada, cargar, a, b]));
}
