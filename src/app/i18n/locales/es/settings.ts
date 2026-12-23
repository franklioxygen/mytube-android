import type { Translation } from '../../types';
import type en from '../en/settings';

const settings: Translation<typeof en> = {
  loadFailed: 'No se pudieron cargar los ajustes',
  saved: 'Ajustes guardados.',
  saveFailed: 'No se pudieron guardar los ajustes',
  saveLabel: 'Guardar ajustes',
  saving: 'Guardando…',

  role: 'Rol: {{role}}',
  roleAdmin: 'administrador',
  roleVisitor: 'visitante',
  changeBackendTitle: '¿Cambiar la URL del servidor?',
  changeBackendMessage:
    'Se cerrará la sesión y se eliminará de este dispositivo la dirección del servidor guardada.',
  changeBackendConfirm: 'Cambiar',

  languageHint: 'Toca para cambiar',
  websiteName: 'Nombre del sitio web',
  autoPlay: 'Reproducir vídeos automáticamente',
  autoPlayToggle: 'Activar o desactivar la reproducción automática',
  on: 'Sí',
  off: 'No',
  theme: 'Tema',
  themeValue: 'Tema: {{theme}}',
  themeLight: 'claro',
  themeDark: 'oscuro',
  themeSystem: 'sistema',

  tunnelTitle: 'Túnel de Cloudflare',
  tunnelEnabled: 'Túnel activado',
  tunnelToggle: 'Activar o desactivar el túnel de cloudflared',
  enabled: 'Activado',
  disabled: 'Desactivado',
  tunnelToken: 'Token de cloudflared',

  currentVersion: 'Actual: {{version}}',
  latestVersion: 'Última: {{version}}',
  openRelease: 'Abrir la versión',
  openReleaseFailed: 'No se pudo abrir la página de la versión.',
};

export default settings;
