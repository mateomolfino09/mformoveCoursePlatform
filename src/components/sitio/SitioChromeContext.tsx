'use client';

import { createContext, useContext } from 'react';

/** true cuando la página vive bajo el route group (sitio). */
export const SitioChromeContext = createContext(false);

export function useSitioChrome() {
  return useContext(SitioChromeContext);
}
