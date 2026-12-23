import type { Translation } from '../../types';
import type en from '../en/common';

const common: Translation<typeof en> = {
  home: 'Vídeos',
  downloads: 'Descargas',
  subscriptions: 'Suscripciones',
  collections: 'Colecciones',
  settings: 'Ajustes',
  video: 'Vídeo',
  collection: 'Colección',
  author: 'Autor',
  authors: 'Autores',
  noThumbnail: 'Sin miniatura',
  search: 'Buscar',
  instruction: 'Instrucción',
  account: 'Cuenta',
  about: 'Acerca de',
  logOut: 'Cerrar sesión',
  loading: 'Cargando…',
  language: 'Idioma',
  languageEn: 'English',
  languageEs: 'Español',
  languageZh: '中文',

  tabAllVideos: 'TODOS LOS VÍDEOS',
  tabCollections: 'COLECCIONES',
  tabHistory: 'HISTORIAL',

  emptyCollections: 'Aún no hay colecciones.',
  emptyHistory: 'Aún no hay historial.',
  emptyDownloadQueue: 'No hay descargas activas ni en cola.',
  emptyDownloadHistory: 'Aún no hay historial de descargas.',
  emptyVideos: 'No se encontraron vídeos.',

  modalAddToCollection: 'Añadir a colección',
  modalPlaybackSpeed: 'Velocidad de reproducción',
  modalDeleteVideoTitle: '¿Eliminar vídeo?',
  modalTagsTitle: 'Editar etiquetas',

  actionSave: 'Guardar',
  actionCancel: 'Cancelar',
  actionDelete: 'Eliminar',
  actionRetry: 'Reintentar',
  actionBack: 'Atrás',
  clear: 'Borrar',

  sectionQueue: 'Cola',
  sectionHistory: 'Historial',
  loadingDownloads: 'Cargando descargas…',
  refreshFailed: 'No se pudo actualizar: {{message}}',
  downloadIncomplete: 'Guardado con contenido faltante ({{count}} fragmentos omitidos).',
  searchVideosPlaceholder: 'Buscar vídeos',
  menu: 'Menú',
  goToHome: 'Ir al inicio',

  startupSlow:
    'El inicio está tardando más de lo esperado. Verifica la URL del servidor y reintenta.',
  startupFailed:
    'No se pudo conectar con el servidor. Comprueba que esté en marcha y reintenta.',
  retryStartup: 'Reintentar inicio',
  changeBackendUrl: 'Cambiar URL del servidor',

  errorTimeout: 'Se agotó el tiempo de espera de la solicitud',
  errorNetwork: 'Error de red',
  errorRequestFailed: 'La solicitud falló ({{status}})',
  errorInvalidResponse: 'Respuesta inesperada del servidor ({{source}})',
  errorCleartextBlocked: 'Se bloqueó una solicitud http:// sin cifrar',
  errorBackendChanged: 'Se cambió de servidor antes de enviar la solicitud',
  errorLoginFailed: 'No se pudo iniciar sesión',
  errorPasskeyLoginFailed: 'No se pudo iniciar sesión con la clave de acceso',
  errorPasskeyFailed: 'Falló la autenticación con clave de acceso.',
  errorPasskeyInvalidOptions:
    'El servidor envió una solicitud de clave de acceso no válida.',
  errorPasskeyInvalidResponse:
    'La respuesta de la clave de acceso está incompleta ({{field}}).',
};

export default common;
