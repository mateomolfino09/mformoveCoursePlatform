'use client';

import { createContext, useContext } from 'react';

/** true cuando la página vive bajo el route group (plataforma). */
export const PlataformaChromeContext = createContext(false);

export function usePlataformaChrome() {
  return useContext(PlataformaChromeContext);
}
