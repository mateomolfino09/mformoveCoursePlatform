'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import state from '../../../valtio';
import {
  CursoLandingConfig,
  createDefaultCursoLandingConfig,
  normalizeCursoLandingConfig,
} from '../../../types/cursoLanding';
import { formatTitleCaseWords } from '../../../lib/formatDisplayTitle';
import { cursoEmpezarPath, cursoLandingPath } from '../../../lib/cursoPaths';
import { escuelaOnlineEmpezarPath, escuelaOnlinePath } from '../../../lib/escuelaPaths';
import {
  formatEscuelaOferta,
  type EscuelaOfertaStored,
  type EscuelaOfertaView,
} from '../../../constants/escuelaLandingCopy';

type CursoLandingContextValue = {
  cursoConfig: CursoLandingConfig;
  productName: string;
  slug: string;
  landingPath: string;
  checkoutStartPath: string;
  plansSectionId: string;
  faqSectionId: string;
  esSuscripcion: boolean;
  escuelaOferta: EscuelaOfertaView | null;
  scrollToPlans: () => void;
  scrollToSection: (sectionId: string) => void;
};

const CursoLandingContext = createContext<CursoLandingContextValue | null>(null);

type ProviderProps = {
  children: ReactNode;
  cursoConfig: CursoLandingConfig;
  productName: string;
  slug: string;
  esSuscripcion?: boolean;
  escuelaOferta?: EscuelaOfertaStored | null;
};

export function CursoLandingProvider({
  children,
  cursoConfig,
  productName,
  slug,
  esSuscripcion = false,
  escuelaOferta = null,
}: ProviderProps) {
  const displayProductName = useMemo(
    () => formatTitleCaseWords(productName),
    [productName]
  );

  const resolvedConfig = useMemo(() => {
    const normalized = normalizeCursoLandingConfig(cursoConfig, productName);
    return {
      ...normalized,
      introHighlights: {
        ...normalized.introHighlights,
        titulo: formatTitleCaseWords(normalized.introHighlights.titulo),
      },
    };
  }, [cursoConfig, productName]);
  const plansSectionId = resolvedConfig.planes?.anclaId || 'membership-plans';
  const faqSectionId = resolvedConfig.faq?.anclaId || 'membership-faq';
  const landingPath = slug === 'escuela-online' ? escuelaOnlinePath() : cursoLandingPath(slug);
  const checkoutStartPath =
    slug === 'escuela-online' ? escuelaOnlineEmpezarPath() : cursoEmpezarPath(slug);
  const resolvedEscuelaOferta =
    slug === 'escuela-online' ? formatEscuelaOferta(escuelaOferta) : null;

  const scrollToSection = useCallback((sectionId: string) => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const scrollToPlans = useCallback(() => {
    scrollToSection(plansSectionId);
  }, [plansSectionId, scrollToSection]);

  useEffect(() => {
    state.cursoHeaderTitle = displayProductName;
    return () => {
      state.cursoHeaderTitle = null;
    };
  }, [displayProductName]);

  const value = useMemo(
    () => ({
      cursoConfig: resolvedConfig,
      productName: displayProductName,
      slug,
      landingPath,
      checkoutStartPath,
      plansSectionId,
      faqSectionId,
      esSuscripcion,
      escuelaOferta: resolvedEscuelaOferta,
      scrollToPlans,
      scrollToSection,
    }),
    [resolvedConfig, checkoutStartPath, displayProductName, esSuscripcion, faqSectionId, landingPath, plansSectionId, resolvedEscuelaOferta, scrollToPlans, scrollToSection, slug]
  );

  return (
    <CursoLandingContext.Provider value={value}>{children}</CursoLandingContext.Provider>
  );
}

export function useCursoLanding() {
  const context = useContext(CursoLandingContext);
  const fallback = createDefaultCursoLandingConfig();

  if (!context) {
    const plansSectionId = fallback.planes.anclaId || 'membership-plans';
    const faqSectionId = fallback.faq.anclaId || 'membership-faq';

    return {
      cursoConfig: fallback,
      productName: fallback.introHighlights.titulo,
      slug: fallback.slug,
      landingPath: cursoLandingPath(fallback.slug),
      checkoutStartPath: cursoEmpezarPath(fallback.slug),
      plansSectionId,
      faqSectionId,
      esSuscripcion: false,
      escuelaOferta: null,
      scrollToPlans: () => {
        document.getElementById(plansSectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
      scrollToSection: (sectionId: string) => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    };
  }

  return context;
}
