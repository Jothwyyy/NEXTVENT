export function fechaLocal(iso: string) {
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

export function fechaIso(texto: string, original?: string) {
  if (original && fechaLocal(original) === texto.trim()) return original;
  const partes = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(texto.trim());
  if (!partes) return undefined;
  const [, a, m, d, h, min] = partes;
  const fecha = new Date(Number(a), Number(m) - 1, Number(d), Number(h), Number(min));
  if (!Number.isFinite(fecha.getTime())) return undefined;
  const iso = fecha.toISOString();
  return fechaLocal(iso) === texto.trim() ? iso : undefined;
}
