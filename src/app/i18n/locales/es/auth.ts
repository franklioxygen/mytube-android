import type { Translation } from '../../types';
import type en from '../en/auth';

const auth: Translation<typeof en> = {
  signIn: 'Iniciar sesión',
  tabAdmin: 'ADMINISTRADOR',
  tabVisitor: 'VISITANTE',
  passwordPlaceholder: 'Contraseña *',
  showPassword: 'Mostrar contraseña',
  hidePassword: 'Ocultar contraseña',
  retryIn: 'Reintenta en {{seconds}} s',
  passwordLoginDisabled:
    'El inicio de sesión con contraseña está desactivado en este servidor.',
  signInImpossible:
    'No puedes iniciar sesión en este servidor desde la aplicación. El inicio de sesión con contraseña está desactivado en el servidor y esta aplicación no admite claves de acceso. Para usarla, inicia sesión desde un navegador web y vuelve a activar el inicio de sesión con contraseña en Ajustes.',
  or: 'O',
  passkeyLogin: 'Iniciar sesión con clave de acceso',
  passkeysUnsupportedHint:
    'Las claves de acceso están activadas en este servidor, pero esta aplicación o su entorno no las admite.',
  passkeyTitle: 'Inicio de sesión con clave de acceso',
  passkeyNotSupported: 'Esta aplicación o su entorno no admite claves de acceso.',
  passkeyCancelled: 'Se canceló la solicitud de clave de acceso.',
  passkeyFailedTitle: 'No se pudo iniciar sesión con la clave de acceso',
  passkeyFailedMessage: 'Inténtalo de nuevo.',
  passkeyErrorTitle: 'Error de clave de acceso',
  passkeyErrorFallback: 'No se pudo completar el inicio de sesión con clave de acceso',
  changeBackendTitle: '¿Cambiar URL del servidor?',
  changeBackendMessage:
    'Se cerrará tu sesión y se eliminará de este dispositivo la dirección del servidor guardada.',
  changeBackendConfirm: 'Cambiar',
};

export default auth;
