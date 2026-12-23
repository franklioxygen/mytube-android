import type { Translation } from '../../types';
import type en from '../en/subscriptions';

const subscriptions: Translation<typeof en> = {
  loading: 'Cargando suscripciones…',
  tasks: 'Tareas',
  taskSummary:
    'activas {{active}} | pausadas {{paused}} | completadas {{completed}} | canceladas {{cancelled}} | desconocidas {{unknown}}',
  emptyTasks: 'No hay tareas de suscripción activas.',
  emptySubscriptions: 'No se encontraron suscripciones.',
  untitledTask: 'Tarea {{id}}',

  status: 'Estado: {{status}}',
  statusActive: 'activa',
  statusPaused: 'pausada',
  statusCompleted: 'completada',
  statusCancelled: 'cancelada',
  statusUnknown: 'desconocido',
  progress: 'Progreso: {{percent}} %',
  failed: 'Fallidos: {{failed}}',
  updated: 'Actualizada: {{time}}',

  pausedYes: 'Pausada: sí',
  pausedNo: 'Pausada: no',
  downloaded: 'Descargados: {{downloaded}}',
  lastCheck: 'Última comprobación: {{time}}',
};

export default subscriptions;
