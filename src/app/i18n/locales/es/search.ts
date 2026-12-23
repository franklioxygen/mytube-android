import type { Translation } from '../../types';
import type en from '../en/search';

const search: Translation<typeof en> = {
  loading: 'Cargando vídeos…',
  loadFailed: 'No se pudieron cargar los vídeos',
  resultCount_one: '{{count}} resultado',
  resultCount_other: '{{count}} resultados',
  noMatches: 'No se encontraron coincidencias.',
  noVideos: 'No hay vídeos disponibles.',
};

export default search;
