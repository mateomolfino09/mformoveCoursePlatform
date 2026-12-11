import { routes } from '../constants/routes';
import { resolveAppNavSlug } from '../lib/cursoAppNav';
import { cursoInicioPath } from '../lib/cursoPaths';
import state from '../valtio';
import { executePlanIntent } from './executePlanIntent';
import { getAndClearRedirectUrl, getCourseCheckoutIntent } from './redirectQueue';

type RouterLike = {
  push: (href: string) => void;
  replace: (href: string) => void;
};

type PlatformUser = {
  _id?: string;
  email?: string;
  rol?: string;
  isVip?: boolean;
  subscription?: { active?: boolean };
  cursosAdquiridos?: unknown[];
};

function onAuthScreen() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname;
  return path.startsWith('/iniciar-sesion') || path.startsWith('/registro') || path.startsWith('/register');
}

function safeCallbackPath(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    if (!decoded.startsWith('/') || decoded.startsWith('//')) return null;
    return decoded;
  } catch {
    return null;
  }
}

function defaultAlumnoInicio(user: PlatformUser | null | undefined) {
  return cursoInicioPath(resolveAppNavSlug(user));
}

/** Después de dejar la cookie de plataforma, sigue la misma salida que el login con contraseña. */
export async function finishPlatformLogin(user: PlatformUser | null | undefined, router: RouterLike) {
  state.loginForm = false;
  state.authModalForced = false;

  if (user?.rol === 'Admin') {
    router.replace('/admin');
    return;
  }

  const email = user?.email;
  const userId = user?._id;
  if (email && userId) {
    const planIntentExecuted = await executePlanIntent(email, userId, router);
    if (planIntentExecuted) return;
  }

  if (getCourseCheckoutIntent()) {
    const checkoutRedirect = getAndClearRedirectUrl();
    if (checkoutRedirect) {
      router.push(checkoutRedirect);
      return;
    }
  }

  const redirectUrl = getAndClearRedirectUrl();
  if (redirectUrl) {
    router.push(redirectUrl);
    return;
  }

  if (!onAuthScreen()) return;

  const callback =
    typeof window !== 'undefined'
      ? safeCallbackPath(new URLSearchParams(window.location.search).get('callbackUrl'))
      : null;

  try {
    const onboardingRes = await fetch('/api/onboarding/status', { credentials: 'include' });
    if (onboardingRes.ok) {
      const onboardingData = await onboardingRes.json();
      if (onboardingData.sinSuscripcion) {
        router.push(callback || defaultAlumnoInicio(user));
        return;
      }
      if (onboardingData.necesitaOnboarding && !onboardingData.contratoAceptado) {
        router.push(routes.navegation.onboarding.bienvenida);
        return;
      }
    }
  } catch (error) {
    console.error('Error verificando onboarding:', error);
  }

  router.push(callback || defaultAlumnoInicio(user));
}
