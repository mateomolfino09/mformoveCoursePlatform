let handoff = false;

/** Mientras el puente de Google/Apple arma la cookie, las pantallas de auth no redirigen solas. */
export function beginOAuthHandoff() {
  handoff = true;
}

export function isOAuthHandoff() {
  return handoff;
}
