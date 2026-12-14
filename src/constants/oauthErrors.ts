const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  EmailNoVerificado: 'El proveedor no confirmó tu correo. Usá una cuenta con el email verificado.',
  RelayEnUso:
    'Ese correo oculto de Apple ya está en otra cuenta. No lo vinculamos por email: entrá con Apple o usá "Olvidé mi contraseña".',
  SinEmail:
    'Apple no compartió el email. En Ajustes de Apple ID, quitá esta app de “Iniciar sesión con Apple” y volvé a entrar aceptando compartir el correo.',
  EmailCorto: 'El email de esa cuenta es demasiado corto para registrarse.',
  OAuthAccountNotLinked: 'Ese email ya está asociado a otro método de ingreso.',
  AccessDenied: 'Cancelaste el ingreso o el proveedor lo rechazó.',
  Configuration: 'El ingreso con ese proveedor no está configurado.',
  OAuthCallback: 'No pudimos completar el ingreso. Probá de nuevo.',
  Callback: 'No pudimos completar el ingreso. Probá de nuevo.',
  OAuthSignin: 'No pudimos empezar el ingreso. Probá de nuevo.',
};

export function oauthErrorMessage(code: string | null | undefined) {
  if (!code) return 'No pudimos completar el ingreso. Probá de nuevo.';
  return OAUTH_ERROR_MESSAGES[code] || 'No pudimos completar el ingreso. Probá de nuevo.';
}
