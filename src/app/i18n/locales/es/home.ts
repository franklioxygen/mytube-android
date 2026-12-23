import type { Translation } from '../../types';
import type en from '../en/home';

const home: Translation<typeof en> = {
  sort: 'Ordenar',
  closeSortMenu: 'Cerrar menú de orden',
  sortDateAddedNewest: 'Fecha de adición (más reciente)',
  sortDateAddedOldest: 'Fecha de adición (más antigua)',
  sortViewsHighToLow: 'Visualizaciones (de mayor a menor)',
  sortViewsLowToHigh: 'Visualizaciones (de menor a mayor)',
  sortNameAz: 'Nombre (A-Z)',
  sortCreateDateNewest: 'Fecha de creación del vídeo (más reciente)',
  sortCreateDateOldest: 'Fecha de creación del vídeo (más antigua)',
  sortRandom: 'Orden aleatorio',

  justNow: 'Ahora mismo',
  hoursAgo_one: 'Hace {{count}} hora',
  hoursAgo_other: 'Hace {{count}} horas',
  today: 'Hoy',
  thisWeek: 'Esta semana',
  weeksAgo_one: 'Hace {{count}} semana',
  weeksAgo_other: 'Hace {{count}} semanas',
  views_one: '{{formattedCount}} visualización',
  views_other: '{{formattedCount}} visualizaciones',
  videoCount_one: '{{count}} vídeo',
  videoCount_other: '{{count}} vídeos',

  loadingVideos: 'Cargando vídeos…',
  loadVideosFailed: 'No se pudieron cargar los vídeos',
  loadCollectionsFailed: 'No se pudieron cargar las colecciones',
  loadHistoryFailed: 'No se pudo cargar el historial',

  filterTag: 'Etiqueta: {{name}}',
  filterAuthor: 'Autor: {{name}}',
  clearFilter: 'Borrar filtro',

  toggleSidebar: 'Mostrar u ocultar la barra lateral',
  closeSidebar: 'Cerrar la barra lateral',
  sidebarTags: 'Etiquetas',
  sidebarNoCollections: 'Sin colecciones',
  sidebarNoTags: 'Sin etiquetas',
  sidebarNoAuthors: 'Sin autores',
  sidebarLoadFailed: 'No se pudo cargar. Toca para reintentar.',
};

export default home;
