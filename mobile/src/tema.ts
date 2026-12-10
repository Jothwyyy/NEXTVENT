import { StyleSheet } from 'react-native';
import type { Evento } from './api';

export const color = {
  tinta: '#172234', noche: '#142236', coral: '#ff8e75', accion: '#a93526', accionHover: '#84291d',
  crema: '#f7f4ed', papel: '#fffefa', secundario: '#535964', borde: '#ddd6c8',
  contraste: '#e6e1db', foco: '#3157a1', coralSuave: '#f5d9cc', verdeSuave: '#e4ebd9', azulSuave: '#e6ecf2',
  verde: '#24533a', naranja: '#6a3025', error: '#852a22', errorSuave: '#fce7e0',
  fondoSuave: '#f3efe7', aviso: '#e4efe4', cremaProfunda: '#eee7db',
};

export const estilo = StyleSheet.create({
  pagina: { flexGrow: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 26, gap: 18 },
  tarjeta: { backgroundColor: color.papel, borderColor: color.borde, borderWidth: 1, borderRadius: 14, padding: 18, gap: 10 },
  titulo: { color: color.tinta, fontFamily: 'Manrope_800ExtraBold', fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
  subtitulo: { color: color.tinta, fontFamily: 'Manrope_700Bold', fontSize: 21, lineHeight: 27, letterSpacing: -0.35 },
  texto: { color: color.tinta, fontFamily: 'DMSans_400Regular', fontSize: 16, lineHeight: 24 },
  secundario: { color: color.secundario, fontFamily: 'DMSans_400Regular', fontSize: 15, lineHeight: 22 },
  etiqueta: { color: color.accion, fontFamily: 'DMSans_700Bold', fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  bloque: { gap: 12 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: color.borde },
});

const formatoFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
const formatoFechaCorta = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' });
export const fecha = (iso: string) => formatoFecha.format(new Date(iso));
export const fechaCorta = (iso: string) => formatoFechaCorta.format(new Date(iso));

export function disponibilidad(evento: Evento) {
  if (evento.fase === 'borrador') return 'Borrador';
  if (evento.fase === 'cancelado') return 'Cancelado';
  if (evento.fase === 'en_curso') return 'En curso';
  if (evento.fase === 'finalizado') return 'Finalizado';
  if (!evento.inscripcionesAbiertas) return 'Inscripciones cerradas';
  if (!evento.cuposDisponibles) return 'Sin cupos';
  return evento.cuposDisponibles === 1 ? '1 cupo disponible' : `${evento.cuposDisponibles} cupos disponibles`;
}

export function estadoVisual(estado: string) {
  const valor = estado.toLocaleLowerCase('es');
  if (['publicado', 'proximo', 'confirmada', 'registrada', 'disponible'].some(estado => valor.includes(estado))) return { fondo: color.verdeSuave, texto: color.verde };
  if (['borrador', 'pendiente', 'cerrad', 'agotad', 'sin cupo'].some(estado => valor.includes(estado))) return { fondo: color.cremaProfunda, texto: '#514943' };
  if (['cancelado', 'cancelada'].some(estado => valor.includes(estado))) return { fondo: color.errorSuave, texto: color.error };
  if (valor.includes('curso')) return { fondo: color.coralSuave, texto: color.naranja };
  if (valor.includes('invitaci') || valor.includes('público') || valor.includes('publico') || valor.includes('leída')) return { fondo: color.azulSuave, texto: '#2b4c73' };
  return { fondo: color.azulSuave, texto: '#2b4c73' };
}
