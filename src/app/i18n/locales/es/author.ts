import type { Translation } from '../../types';
import type en from '../en/author';

const author: Translation<typeof en> = {
  loadingAuthors: 'Cargando autores…',
  loadingVideos: 'Cargando vídeos…',
  loadFailed: 'No se pudieron cargar los vídeos',
  emptyAuthors: 'No se encontraron autores.',
  emptyVideos: 'No hay vídeos de este autor.',
};

export default author;
