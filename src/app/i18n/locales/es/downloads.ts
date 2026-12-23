import type { Translation } from '../../types';
import type en from '../en/downloads';

const downloads: Translation<typeof en> = {
  untitled: 'Descarga {{id}}',
  queueSummary: 'Activas: {{active}} | En cola: {{queued}}',
  showing: 'Mostrando {{shown}} de {{total}}…',
  status: 'Estado: {{status}}',
  progress: 'Progreso: {{progress}}',
  speed: 'Velocidad: {{speed}}',
  finished: 'Finalizada: {{time}}',

  statusActive: 'activa',
  statusQueued: 'en cola',
  statusSuccess: 'completada',
  statusFailed: 'fallida',
  statusPartial: 'incompleta',
  statusSkipped: 'omitida',
  statusDeleted: 'eliminada',
  statusPendingRetry: 'pendiente de reintento',
  statusUnknown: 'desconocido',
};

export default downloads;
