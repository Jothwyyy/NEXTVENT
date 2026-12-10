import Svg, { Path } from 'react-native-svg';

const trazos = {
  'ticket-outline': 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Zm6 0v10',
  'open-outline': 'M13 5h6v6m0-6-9 9M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  'arrow-forward': 'M4 12h15m-6-6 6 6-6 6',
  'arrow-down': 'M12 4v15m-6-6 6 6 6-6',
  'search-outline': 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.5 4.5 5 5',
  'location-outline': 'M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  'calendar-outline': 'M7 3v4m10-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  'create-outline': 'm14 5 5 5M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20ZM13 6 18 11',
  'time-outline': 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  'scan-outline': 'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4m3-4h10',
  'qr-code-outline': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-2zM14 18h2v2h-2z',
  'notifications-outline': 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
  'person-outline': 'M20 21a8 8 0 0 0-16 0m8-10a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
  'person-circle-outline': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 8a7 7 0 0 0-14 0m17-8a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  'globe-outline': 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-18 0h18M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18',
  'mail-outline': 'M4 6h16v12H4zm0 1 8 6 8-6',
  checkmark: 'm5 12 4 4L19 6',
  'checkmark-circle-outline': 'm8 12 3 3 5-6m5 3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  'close-circle-outline': 'm9 9 6 6m0-6-6 6m12-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  'people-outline': 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m11-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3a4 4 0 0 1 0 7m5 9v-2a4 4 0 0 0-3-4',
  'image-outline': 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4m-10-7h.01',
  'options-outline': 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-5 2v4',
  'camera-outline': 'M4 7h3l2-3h6l2 3h3v13H4V7Zm8 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  'log-out-outline': 'M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7',
  'share-outline': 'M12 16V4m-5 5 5-5 5 5M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6',
  add: 'M12 5v14M5 12h14',
  'compass-outline': 'm16.2 7.8-2.8 6.4-6.4 2.8 2.8-6.4 6.4-2.8ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  'paper-plane-outline': 'm22 2-7 20-4-9-9-4 20-7Zm-11 11 6-6',
} as const;

export type IconoNombre = keyof typeof trazos;

export default function Icono({ name, size = 20, color = '#172234' }: { name: IconoNombre; size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden>
    <Path d={trazos[name]} stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
