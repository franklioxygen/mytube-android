import type { Translation } from '../../types';
import type en from '../en/common';

const common: Translation<typeof en> = {
  appName: 'MyTube',
  home: 'Vídeos',
  downloads: 'Descargas',
  subscriptions: 'Suscripciones',
  collections: 'Colecciones',
  settings: 'Ajustes',
  video: 'Vídeo',
  collection: 'Colección',
  author: 'Autor',
  manage: 'Gestionar',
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
  modalDeleteCollectionTitle: '¿Eliminar colección?',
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
};

export default common;
