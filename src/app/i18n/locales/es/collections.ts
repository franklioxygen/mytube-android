import type { Translation } from '../../types';
import type en from '../en/collections';

const collections: Translation<typeof en> = {
  loading: 'Cargando colecciones…',
  loadFailed: 'No se pudieron cargar las colecciones',
  videoCount_one: '{{count}} vídeo',
  videoCount_other: '{{count}} vídeos',

  add: '+ Añadir colección',
  addLabel: 'Añadir colección',
  newTitle: 'Nueva colección',
  namePlaceholder: 'Nombre de la colección',
  create: 'Crear',
  creating: 'Creando…',
  created: 'Colección creada',
  createFailed: 'No se pudo crear la colección',

  edit: 'Editar',
  rename: 'Cambiar nombre de la colección',
  saving: 'Guardando…',
  renamed: 'Nombre de la colección cambiado',
  renameFailed: 'No se pudo cambiar el nombre de la colección',

  delete: 'Eliminar colección',
  deleteMessage: '¿Eliminar esta colección? Los vídeos que contiene no se eliminan.',
  deleting: 'Eliminando…',
  deleted: 'Colección eliminada',
  deleteFailed: 'No se pudo eliminar la colección',

  notFound: 'No se encontró la colección.',
  emptyVideos: 'No hay vídeos en esta colección.',
  loadVideosFailed: 'No se pudieron cargar los vídeos',
  remove: 'Quitar',
  removeFromCollection: 'Quitar de la colección',
  removeMessage: '¿Quitar «{{title}}» de esta colección? El vídeo no se elimina.',
  removed: 'Se quitó de la colección.',
  removeFailed: 'No se pudo quitar de la colección',
};

export default collections;
