import type { Translation } from '../../types';
import type en from '../en/instruction';

const instruction: Translation<typeof en> = {
  title: 'Ayuda',
  intro:
    'MyTube Android te permite explorar y reproducir tu biblioteca de vídeos. Usa la barra de búsqueda de la parte superior para encontrar vídeos por título, autor, descripción o etiquetas.',
  homeHeading: 'Inicio',
  homeBody:
    'Usa las pestañas de la parte superior de la pantalla de inicio para cambiar entre:\n• Todos los vídeos: tu biblioteca completa.\n• Colecciones: tus colecciones guardadas.\n• Historial: los vídeos que has visto.',
  menuBody:
    'Abre el menú desde la barra superior para ir a Descargas, Suscripciones, Ajustes, Colecciones, Autores y esta pantalla de Instrucción. En Ajustes también puedes cerrar sesión.',
  versionHeading: 'Versión',
  versionBody: 'La información de la versión está disponible en Ajustes.',
  serverVersion: 'Servidor: {{version}}',
};

export default instruction;
