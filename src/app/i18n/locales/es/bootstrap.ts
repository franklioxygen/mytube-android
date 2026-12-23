import type { Translation } from '../../types';
import type en from '../en/bootstrap';

const bootstrap: Translation<typeof en> = {
  title: 'URL del servidor',
  subtitle: 'Introduce la URL de la API de tu servidor para continuar.',
  errorCleartext:
    'Usa https:// para esta dirección. http:// solo funciona en tu red local, por ejemplo http://192.168.1.50:5551.',
  errorInvalidUrl:
    'Introduce una URL válida, como `http://host:5551/api` o `https://host/api`.',
  test: 'Probar',
  saveAndContinue: 'Guardar y continuar',
  testOk: '¡Servidor accesible!',
  testHttpError: 'El servidor devolvió HTTP {{status}}',
  testNotMyTube: 'Esta dirección respondió, pero no como un servidor MyTube.',
  testUnreachable: 'No se puede conectar con el servidor: {{reason}}',
  testTimedOut: 'Tiempo de espera agotado: comprueba la URL y el servidor.',
  unencryptedTitle: 'Conexión sin cifrar',
  unencryptedMessage:
    'Esta dirección usa http://, por lo que tu contraseña y tu sesión se envían sin cifrar. Otras personas de la red podrían leerlas. Continúa solo si confías en la red entre este dispositivo y el servidor, o usa https:// en su lugar.',
  saveAnyway: 'Guardar de todos modos',
};

export default bootstrap;
