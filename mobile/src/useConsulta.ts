import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';

type Resultado<T> = { datos: T; error?: never } | { datos?: never; error: Error };

export function useConsulta<T>(pedir: (signal: AbortSignal) => Promise<T>) {
  const [intento, repetir] = useState(0);
  const activo = useIsFocused();
  const [respuesta, setRespuesta] = useState<{ pedir: typeof pedir; intento: number; resultado: Resultado<T> }>();
  useEffect(() => {
    if (!activo) return;
    const control = new AbortController();
    void pedir(control.signal).then(
      datos => { if (!control.signal.aborted) setRespuesta({ pedir, intento, resultado: { datos } }); },
      error => {
        if (!control.signal.aborted) {
          setRespuesta({ pedir, intento, resultado: { error: error instanceof Error ? error : new Error('Inténtalo de nuevo.') } });
        }
      },
    );
    return () => control.abort();
  }, [activo, pedir, intento]);
  const resultado = respuesta?.pedir === pedir ? respuesta.resultado : undefined;
  return {
    datos: resultado?.datos,
    error: resultado?.error,
    cargando: !resultado || respuesta?.intento !== intento,
    recargar: useCallback(() => repetir(n => n + 1), []),
  };
}
