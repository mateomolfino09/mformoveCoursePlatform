"use client"
import { User } from '../../typings';
import state from '../valtio';
import { AnimatePresence, motion as m, useAnimation } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next13-progressbar';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSnapshot } from 'valtio';
import { CiCircleChevLeft, CiCircleChevRight } from 'react-icons/ci';
import { AiOutlineBook } from 'react-icons/ai';
import { LuSettings } from 'react-icons/lu';
import { useAppSelector } from '../redux/hooks';
import { useAuth } from '../hooks/useAuth';
import { useLogout } from '../hooks/useLogout';
import { routes } from '../constants/routes';
import { hasActiveMentorship } from '../lib/mentorshipUser';
import { isCursoPublicPath, parseCursoPublicPath } from '../lib/cursoPaths';
import { isCursoAppSurface, isCursoClassPracticePath, resolveCursoAppTheme } from '../lib/cursoAppNav';
import {
  escuelaAprenderPath,
  escuelaEntrenarPath,
  isEscuelaClasePath,
  isEscuelaEntrenarClasePath,
  isEscuelaOnlinePath,
  isEscuelaPath,
  isEscuelaPlayerPath,
} from '../lib/escuelaPaths';
import { PiHouseLineThin } from 'react-icons/pi';
import { SiEditorconfig } from 'react-icons/si';
import { ArrowLeftEndOnRectangleIcon, ArrowLeftIcon, ChevronDownIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { BiLeftArrow } from 'react-icons/bi';
import { BsMenuButton } from 'react-icons/bs';
import { CrossIcon } from 'react-select/dist/declarations/src/components/indicators';
import { IoCloseOutline } from 'react-icons/io5';
import HeaderCoursesMenu from './HeaderCoursesMenu';
import UserAvatarBadge from './UserAvatarBadge';

interface Props {
	user: User | null;
	toggleNav: any;
	where: any;
	showNav: any;
	forceStandardHeader?: boolean; // evita el layout especial (ej. camino)
	onMenuClick?: () => void; // para sobreescribir el toggle en ciertos contextos (camino)
	sidebarOpen?: boolean; // estado externo de sidebar (camino)
	forceLightTheme?: boolean; // forzar logo/texto claros (ej. audio camino)
}

const HeaderUnified = ({ user, toggleNav, where, showNav, forceStandardHeader = false, onMenuClick, sidebarOpen, forceLightTheme = false }: Props) => {
	const router = useRouter();
	const path = usePathname();
	const headerAnimation = useAnimation();
	const [isScrolled, setIsScrolled] = useState(false);
	const [indexScrollY, setIndexScrollY] = useState(0); // Para cambio a blanco en index (desde 1px de scroll)
	const [loadingLink, setLoadingLink] = useState<string | null>(null);
	const auth = useAuth();
	const { performLogout } = useLogout('/');
	const linkRef = useRef<HTMLAnchorElement | null>(null);
	const linkMembRef = useRef<HTMLAnchorElement | null>(null);
	const [domLoaded, setDomLoaded] = useState(true);
	const [isMobile, setIsMobile] = useState(false);
	const [showMenuTooltip, setShowMenuTooltip] = useState(false);
	const [userLevel, setUserLevel] = useState<number | null>(null);
	const [levelProgress, setLevelProgress] = useState<number>(0);
	const [totalCoherenceUnits, setTotalCoherenceUnits] = useState<number | null>(null);
	const [profileMenuOpen, setProfileMenuOpen] = useState(false);
	const [eventsMentorshipOpen, setEventsMentorshipOpen] = useState(false);
	const profileMenuRefMobile = useRef<HTMLDivElement>(null);
	const profileMenuRefDesktop = useRef<HTMLDivElement>(null);
	const eventsMentorshipRef = useRef<HTMLDivElement>(null);
	const snap = useSnapshot(state);
	const pathShowsAppNav = Boolean(path) && isCursoAppSurface(path) && !isCursoClassPracticePath(path);
	const valtioAppNav = snap.cursoAppNavActive;
	const appNavActive = pathShowsAppNav || Boolean(valtioAppNav);
	const appNavTheme = valtioAppNav
		? snap.cursoAppNavTheme
		: pathShowsAppNav
			? resolveCursoAppTheme(path)
			: 'light';
	const headerScroll = useAppSelector(
		(state: any) => state.headerLibraryReducer.value.scrollHeader
	);

    const isMentorship = path === routes.navegation.mentorship;
    const isMentorshipCheckout =
      path.startsWith(`${routes.navegation.mentorship}/empezar`) ||
      path.startsWith(`${routes.navegation.mentorship}/exito`);
    const cursoPublicPath = parseCursoPublicPath(path);
    const isCursoLanding = isCursoPublicPath(path);
    const isEscuela = isEscuelaPath(path);
    const isEscuelaClasePage = isEscuelaPlayerPath(path);
    const playerBack = isEscuelaEntrenarClasePath(path)
      ? {
          href:
            typeof window !== 'undefined' &&
            new URLSearchParams(window.location.search).get('preview') === '1'
              ? `${escuelaEntrenarPath()}?preview=1`
              : escuelaEntrenarPath(),
          label: 'Volver a Entrenar',
        }
      : isEscuelaClasePath(path)
        ? { href: escuelaAprenderPath(), label: 'Volver a Formación' }
        : null;
    /** Hub de contenido del curso (fondo cream). */
    const isCursoContenidoHub = cursoPublicPath?.subpath === 'contenido';
    /** Evaluación / progreso: pantallas cream con header tinta. */
    const isCursoCreamApp =
      cursoPublicPath?.subpath === 'evaluacion' || cursoPublicPath?.subpath === 'progreso';
    const isCursoBiblioteca = cursoPublicPath?.subpath === 'biblioteca';
    /** Reproductor de clase del curso. */
    const isCursoClasePage = cursoPublicPath?.subpath === 'clase' || isEscuelaClasePage;
    /** Páginas de alumno de la Escuela, salvo el reproductor de clase. */
    const isEscuelaStudent = isEscuela && !isEscuelaClasePage;
    /** Clase de recurso adicional: mismo reproductor oscuro que una clase de módulo. */
    const isCursoRecursoPage =
      cursoPublicPath?.subpath === 'biblioteca' &&
      path.split('/').filter(Boolean).includes('recurso');
    /** Clases gratuitas secuenciales (/clases-gratis/...). */
    const isClasesGratisPage = path.startsWith('/clases-gratis');
    const isClasesGratisClasePage = /^\/clases-gratis\/[^/]+\/clase\//.test(path);
    const isDarkCoursePlayer = isCursoClasePage || isClasesGratisClasePage || isCursoRecursoPage;
    /** Landing comercial: mentoría, landing y checkout de curso (no contenido/clase/app cream). */
    const isEscuelaOnlineLanding = isEscuelaOnlinePath(path);
    const isCursoCommercialLanding =
      (isCursoLanding && !isCursoContenidoHub && !isCursoClasePage && !isCursoBiblioteca && !isCursoCreamApp) ||
      isEscuelaOnlineLanding;
	const isMembershipLanding = isMentorship || isMentorshipCheckout || isCursoCommercialLanding;
	/** Con rail del programa: no repetir Mentoría/Eventos (van en el sidebar). */
	const showHeaderSecondaryNav = !isCursoCommercialLanding && !appNavActive;
    const isPaymentSuccess = path === routes.navegation.paymentSuccess;
    const isAccount = path === routes.user.perfil || path.startsWith(routes.navegation.account);

	const isWeeklyPath = (path === routes.navegation.membership.weeklyPath || path.startsWith(routes.navegation.membership.weeklyPath));
	const isBienvenida = path === routes.navegation.onboarding.bienvenida || path.startsWith(routes.navegation.onboarding.bienvenida);
	const isMentorshipConsulta =
		path === routes.navegation.mentorshipConsulta ||
		path.startsWith(`${routes.navegation.mentorshipConsulta}/`);
	const isInfoLight =
		path === routes.navegation.preguntasFrecuentes ||
		path === routes.navegation.about ||
		path === routes.navegation.privacy ||
		path === routes.navegation.contact ||
		path === routes.navegation.terminos;
	const isEvents = path === routes.navegation.eventos || path.includes(routes.navegation.eventos);
	const isAuth = path === routes.user.login || path === routes.user.forget || path === routes.user.forgetEmail || path === routes.user.register;
	const isIndex = path === routes.navegation.index;
	const isClasses = path.startsWith(routes.navegation.classes);
	const isEmailVerify = path.startsWith(routes.navegation.email);
	const isLibraryArea =
		path.startsWith(routes.navegation.membership.library) || isCursoBiblioteca;
	/** Logo siempre al inicio (sin enlace a biblioteca desde el header por ahora). */
	const logoHref = routes.navegation.index;
	// Solo en página de módulo (/biblioteca/modulo/xxx): texto blanco arriba, al scroll fondo blanco y texto negro
	const isLibraryModulePage = path.startsWith(routes.navegation.membership.library + '/module');
	// Página de práctica (video): header opaco para que se vean logo y botones
	const isLibraryPracticePage = path.includes('/practice/');
	const menuTooltipText = 'Una semana completada = 1 U.C. Completá semanas del Camino y canjeá por programas o merch.';

	// Header transparente al inicio y sólido al scrollear (también en páginas informativas como /terminos).
	// Evita el comportamiento en login y home.
	const transparentUntilScroll = !isWeeklyPath && !isAuth && !isIndex;
	// Para la página de success, solo usar isScrolled local, no headerScroll del Redux
	const scrolled = isPaymentSuccess ? isScrolled : (isScrolled || headerScroll);

	// Usar useRef para evitar que el efecto se ejecute constantemente
	const isCursoCommercialLandingRef = useRef(isCursoCommercialLanding);
	const isMembershipLandingRef = useRef(isMembershipLanding);
	const pathRef = useRef(path);

	// Actualizar refs cuando cambian
	useEffect(() => {
		isCursoCommercialLandingRef.current = isCursoCommercialLanding;
		isMembershipLandingRef.current = isMembershipLanding;
		pathRef.current = path;
	}, [isCursoCommercialLanding, isMembershipLanding, path]);

	// Tracking de coherencia (Camino) para el avatar cuando hay sesión
	useEffect(() => {
		const hasAccess = auth && auth.user;
		if (!hasAccess || !auth?.user) {
			setUserLevel(null);
			setLevelProgress(0);
			setTotalCoherenceUnits(null);
			return;
		}
		let cancelled = false;
		fetch('/api/coherence/tracking', { credentials: 'include', cache: 'no-store' })
			.then((r) => (r.ok ? r.json() : null))
			.then((data) => {
				if (!cancelled && data?.success && data?.tracking) {
					setUserLevel(data.tracking.level != null ? data.tracking.level : null);
					setLevelProgress(typeof data.tracking.levelProgress === 'number' ? data.tracking.levelProgress : 0);
					setTotalCoherenceUnits(typeof data.tracking.totalUnits === 'number' ? data.tracking.totalUnits : null);
				} else if (!cancelled) {
					setUserLevel(null);
					setLevelProgress(0);
					setTotalCoherenceUnits(null);
				}
			})
			.catch(() => { if (!cancelled) { setUserLevel(null); setLevelProgress(0); setTotalCoherenceUnits(null); } });
		return () => { cancelled = true; };
	}, [auth?.user]);

	// Escuchar actualizaciones de coherencia (p. ej. al completar una semana en el Camino) para actualizar el número en el menú de perfil
	useEffect(() => {
		const handler = (e: CustomEvent<{ totalUnits?: number; level?: number; levelProgress?: number }>) => {
			const d = e.detail;
			if (typeof d.totalUnits === 'number') setTotalCoherenceUnits(d.totalUnits);
			if (typeof d.level === 'number') setUserLevel(d.level);
			if (typeof d.levelProgress === 'number') setLevelProgress(d.levelProgress);
		};
		window.addEventListener('coherence-tracking-updated', handler as any);
		return () => window.removeEventListener('coherence-tracking-updated', handler as any);
	}, []);

	// Cerrar menú de perfil y dropdown Eventos/Mentoría al hacer clic fuera
	useEffect(() => {
		if (!profileMenuOpen && !eventsMentorshipOpen) return;
		const handleClick = (e: MouseEvent) => {
			const target = e.target as Node;
			const insideProfile = (profileMenuRefMobile.current?.contains(target) || profileMenuRefDesktop.current?.contains(target));
			const insideEvents = eventsMentorshipRef.current?.contains(target);
			if (!insideProfile) setProfileMenuOpen(false);
			if (!insideEvents) setEventsMentorshipOpen(false);
		};
		document.addEventListener('click', handleClick);
		return () => document.removeEventListener('click', handleClick);
	}, [profileMenuOpen, eventsMentorshipOpen]);

	useEffect(() => {
		// Inicializar el estado de scroll al montar
		// Cuerpo autónomo y Mentoría landing: mismo criterio (scroll por contenedor / Redux / movecrew-scroll)
		if (!isMembershipLandingRef.current) {
			const scroll = window.scrollY;
			setIsScrolled(scroll > 0);
			if (path === routes.navegation.index) {
				setIndexScrollY(scroll);
			}
		} else {
			setIsScrolled(false);
		}
		setIsMobile(window.innerWidth < 1024);

		const handleResize = () => setIsMobile(window.innerWidth < 1024);

		// Throttle para el scroll de window
		let scrollTimeout: ReturnType<typeof setTimeout> | null = null;
		const handleWindowScroll = () => {
			// No usar scroll de ventana en landings tipo membership (mismo comportamiento que Cuerpo autónomo)
			if (!isMembershipLandingRef.current) {
				const scroll = window.scrollY;
				setIsScrolled(scroll > 0);
				if (pathRef.current === routes.navegation.index) {
					setIndexScrollY(scroll);
				}
				if (scrollTimeout) return;
				scrollTimeout = setTimeout(() => {
					scrollTimeout = null;
				}, 10);
			}
		};

		let landingScrollTimeout: ReturnType<typeof setTimeout> | null = null;

		const handleCourseScroll = (event: Event) => {
			// Solo landing comercial del curso (no hub /contenido ni clase)
			if (!isCursoCommercialLandingRef.current) return;
			const detail = (event as CustomEvent).detail;
			const scrollTop = detail?.scrollTop ?? 0;
			const isAtTop = scrollTop === 0;

			if (isAtTop) {
				if (landingScrollTimeout) {
					clearTimeout(landingScrollTimeout);
					landingScrollTimeout = null;
				}
				setIsScrolled(false);
				return;
			}

			if (landingScrollTimeout) return;
			landingScrollTimeout = setTimeout(() => {
				setIsScrolled(scrollTop > 0);
				landingScrollTimeout = null;
			}, 10);
		};

		window.addEventListener('scroll', handleWindowScroll, { passive: true });
		window.addEventListener('course-scroll', handleCourseScroll);
		window.addEventListener('resize', handleResize);
		
		return () => {
			if (scrollTimeout) clearTimeout(scrollTimeout);
			if (landingScrollTimeout) clearTimeout(landingScrollTimeout);
			window.removeEventListener('scroll', handleWindowScroll);
			window.removeEventListener('course-scroll', handleCourseScroll);
			window.removeEventListener('resize', handleResize);
		};
	}, []); // Solo ejecutar una vez al montar

	useEffect(() => {
		setDomLoaded(true);
		where === 'library'
			? headerAnimation.start({
				y: 100,
				transition: {
					damping: 5,
					stiffness: 40,
					restDelta: 0.001,
					duration: 1
				}
			})
			: headerAnimation.start({
				y: 0,
				transition: {
					damping: 5,
					stiffness: 40,
					restDelta: 0.001,
					duration: 1
				}
			});
		[];
	});

	const handleLinkClick = async (route: string, linkName: string) => {
		setLoadingLink(linkName);
		setTimeout(() => {
			router.push(route);
			setTimeout(() => {
				setLoadingLink(null);
			}, 500);
		}, 300);
	};

    const isIndexStage1 = isIndex && indexScrollY > 0 && !showNav; // Header blanco con scroll; al abrir hamburger vuelve al color original
    // Cuerpo autónomo y Mentoría: al abrir el menú (showNav), header transparente; mismo criterio que membership
    const isMembershipLandingNavOpen = isMembershipLanding && showNav;
    let headerBgClass = (isAuth)
        ? 'bg-transparent'
        : (isBienvenida
            ? (scrolled ? 'bg-white/90 backdrop-blur-sm' : 'bg-transparent')
            : (isMembershipLanding
                ? (isMembershipLandingNavOpen ? 'bg-transparent' : (scrolled ? 'bg-white/90 backdrop-blur-sm' : 'bg-transparent'))
                : (isIndex
                    ? (isIndexStage1 ? 'bg-[#FAF8F5]' : (scrolled ? 'bg-[#141414]' : 'bg-transparent'))
                    : (isLibraryArea
                        ? 'bg-transparent'
                        : (isEmailVerify || isPaymentSuccess || isClasses
                            ? 'bg-transparent'
                            : (isAccount || isWeeklyPath
                                ? (scrolled ? 'bg-white/50 backdrop-blur-sm' : 'bg-transparent')
                                : (transparentUntilScroll
                                    ? (scrolled ? 'bg-[#141414]/50 backdrop-blur-sm' : 'bg-transparent')
                                    : 'bg-white/90 backdrop-blur-sm')))))));

    // Cuando el menú principal o el menú Cuerpo autónomo están abiertos, todos los botones del header en blanco/claro
    const isAnyMenuOpen = showNav || snap.weeklyPathNavOpen;
    const forceLightByNav = !!isAnyMenuOpen;
    const forceLight = forceLightTheme || forceLightByNav;
    const isLightTextBase = (isIndexStage1)
        ? false
        : (isBienvenida
            ? false
            : ((isAuth || isIndex)
                ? true
                : (isLibraryArea
                    ? false
                    : (isEmailVerify || isPaymentSuccess
                        ? true
                        : ((isAccount || isWeeklyPath)
                            ? false
                            : (isMentorship || isMentorshipConsulta
                                ? true
                                : (isEscuelaStudent
                                    ? true
                                    : (isCursoLanding
                                        ? false
                                        : (transparentUntilScroll && !scrolled
                                            ? true
                                            : false)))))))));
    // Páginas informativas con fondo claro (ej. /terminos): aunque el header sea transparente,
    // el texto debe ser oscuro para mantener contraste.
    const isLightTextBaseEffective = isInfoLight ? false : isLightTextBase;
    // En weekly path y práctica (video): texto blanco. En módulo de biblioteca o hub de curso: sin scroll blanco, con scroll negro. Resto de library: texto negro. Con navegación abierta: texto claro.
    let isLightText = isWeeklyPath
        ? true
        : (isLibraryPracticePage
            ? true
            : (isLibraryModulePage
                ? !scrolled
                : (isDarkCoursePlayer
                    ? true
                    : (isCursoCreamApp
                        ? Boolean(forceLight)
                        : (isCursoContenidoHub
                            ? !scrolled
                            : (isLibraryArea
                                ? (forceLight ? true : false)
                                : (forceLight ? true : isLightTextBaseEffective)))))));

    // Si el texto es claro y hay scroll, aplicar fondo difuminado para contraste (no en etapa 1 index). Cuerpo autónomo no cambia.
    if (!isMembershipLanding && !isLibraryArea && scrolled && isLightText && !isIndexStage1) {
        headerBgClass = 'bg-black/40 backdrop-blur-md';
    }
    // Consulta mentoría: header claro al scrollear (sin pasar a texto oscuro ni fondo blanco).
    if (isMentorshipConsulta && scrolled) {
        headerBgClass = 'bg-palette-ink/45 backdrop-blur-md';
    }
    // Páginas informativas con fondo claro: al scrollear, fondo blanco (como cursos / Cuerpo autónomo).
    if (isInfoLight && scrolled) {
        headerBgClass = 'bg-white/90 backdrop-blur-sm';
    }
    // Eventos: el hero es oscuro (texto claro). Al scrollear, el fondo de la página es crema,
    // así que el header pasa a crema y el texto a tinta.
    if (isEvents && scrolled && !showNav && !snap.weeklyPathNavOpen) {
        headerBgClass = 'bg-palette-cream/95 backdrop-blur-sm';
    }
    // Solo en página de módulo (/biblioteca/modulo/xxx) o hub de curso (/slug/contenido), cuando hay scroll: fondo opaco y texto negro. En práctica (video) el header siempre transparente.
    if (isLibraryModulePage && !isLibraryPracticePage && scrolled) {
        headerBgClass = 'bg-white backdrop-blur-sm';
    }
    if (isCursoContenidoHub && scrolled) {
        headerBgClass = 'bg-palette-cream';
    }
    // Evaluación y progreso: fondo cream desde el primer scroll (y sutil al inicio).
    if (isCursoCreamApp && !(showNav || snap.weeklyPathNavOpen)) {
        headerBgClass = scrolled ? 'bg-palette-cream' : 'bg-palette-cream/90 backdrop-blur-sm';
    }
    if (isEscuelaStudent) {
        headerBgClass = 'bg-palette-ink';
    }
    // Resto de library (/biblioteca, /biblioteca/clases-individuales...) al hacer scroll: fondo crema
    if (isLibraryArea && !isLibraryModulePage && !isCursoRecursoPage && scrolled) {
        headerBgClass = 'bg-palette-cream/70 backdrop-blur-sm';
    }
    if (isCursoRecursoPage && scrolled && !sidebarOpen) {
        headerBgClass = 'bg-black/40 backdrop-blur-md';
    }
    // Clase de curso con sidebar de clases abierto (desktop): header sólido, mismo color que el sidebar
    // (bg-palette-ink) y sin blur/transparencia, para que ambos se vean como una sola superficie continua.
    if (isDarkCoursePlayer && sidebarOpen) {
        headerBgClass = 'bg-palette-ink';
    }
    // Clases gratis: fondo oscuro muy sutil para que logo/botones se lean sobre el video.
    if (isClasesGratisPage && !sidebarOpen && !(showNav || snap.weeklyPathNavOpen)) {
        headerBgClass = 'bg-black/20 backdrop-blur-[2px]';
    }
    // Con el menú normal o Cuerpo autónomo abierto, el header siempre transparente (blanco/negro queda transparente)
    if (showNav || snap.weeklyPathNavOpen) {
        headerBgClass = 'bg-transparent';
    }

	// Nav del programa: mismo color que el rail desde el primer paint (sin franja transparente).
	const appNavMenusOpen = showNav || snap.weeklyPathNavOpen;
	const appNavOpaque = appNavActive && !appNavMenusOpen;
	if (appNavOpaque) {
		const appNavDark = appNavTheme === 'dark';
		headerBgClass = appNavDark ? 'bg-palette-ink backdrop-blur-none' : 'bg-white backdrop-blur-none';
		isLightText = appNavDark;
	}

	const textColorMain = isIndexStage1 ? 'text-black' : (isLightText ? 'text-white' : (isAuth || isIndex ? 'text-gray-200' : 'text-gray-800'));
	const textColorMuted = isIndexStage1 ? 'text-gray-600 hover:text-black' : (isLightText ? 'text-white/60 hover:text-white' : (isAuth || isIndex ? 'text-gray-300 hover:text-gray-100' : 'text-gray-600 hover:text-gray-800'));
	const underlineFill = isWeeklyPath ? 'white' : (isLightText ? 'white' : 'black');

	// Color del título ESCUELA DE MOVIMIENTO / logo: en weekly path y práctica (video) siempre blanco; en módulo de biblioteca o hub de curso blanco sin scroll, negro con scroll; resto de library negro. Con navegación abierta: siempre claro.
	let headerTitleLight = (isWeeklyPath
		? true
		: (isLibraryPracticePage
		? true
		: (isLibraryModulePage
		? !scrolled
		: (isDarkCoursePlayer
		? true
		: (isCursoCreamApp
		? false
		: (isCursoContenidoHub
		? !scrolled
		: (isLibraryArea
			? false
				: (forceLightByNav
				? true
				: (isMembershipLanding
					? false
					: (isIndexStage1
						? false
							: (isAccount
							? forceLight
							: ((isAuth || isIndex) ? true : isLightText)))))))))))) || forceLightByNav;
	if (appNavActive && !appNavMenusOpen) {
		headerTitleLight = appNavTheme === 'dark';
	}

	// En página de práctica (video) los botones del header con fondo opaco para que se vean
	const headerButtonsOpaque = isLibraryPracticePage || isCursoClasePage || isCursoRecursoPage;

	const membershipLandingButtonClass =
		'text-palette-ink border border-palette-stone/50 hover:border-palette-ink hover:bg-palette-cream';

	const headerIconButtonClass = (light: boolean) =>
		light
			? isMembershipLanding
				? 'text-white border-white/40 hover:bg-white/15 hover:border-white/70'
				: 'text-white border-white/40 hover:bg-palette-sage/40 hover:border-palette-sage'
			: isMembershipLanding
				? 'text-palette-ink border-palette-stone/40 hover:bg-palette-cream hover:border-palette-stone/60'
				: 'text-palette-ink border-palette-stone/40 hover:bg-palette-sage/30 hover:border-palette-sage';

	// Logo en blanco en weekly path y cuando el menú o el navegador Cuerpo autónomo están abiertos
	const logoLight = headerTitleLight || showNav || snap.weeklyPathNavOpen || isWeeklyPath;

	const linkBase = `block text-base/6 cursor-pointer focus:outline-none transition-colors duration-200`;
	const linkMuted = `${textColorMuted}`;
	const linkActive = isLightText ? 'text-white' : 'text-[#234C8C]';
	const headerNavLinkClass = (active: boolean) =>
		`font-montserrat text-sm tracking-[0.1em] uppercase transition-all duration-200 ${
			headerTitleLight
				? active
					? 'text-white font-semibold'
					: 'text-white/80 hover:text-white font-light'
				: active
					? 'text-palette-ink font-semibold'
					: 'text-palette-stone hover:text-palette-ink font-light'
		}`;

	const menuOpenOnMobile = (snap.weeklyPathNavOpen || snap.bitacoraNavOpen) && isMobile;

	const cursoTitleInHeader = isCursoLanding && snap.cursoHeaderTitle;
	const logoTitleClass = `font-montserrat font-semibold uppercase tracking-[0.15em] md:tracking-[0.2em] cursor-pointer hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 ${logoLight ? 'text-white' : 'text-palette-ink'}`;
	const cursoTitleClass = `font-montserrat font-medium tracking-tight truncate max-w-[42vw] sm:max-w-[280px] md:max-w-[360px] ${logoLight ? 'text-white' : 'text-palette-ink'}`;

	const brandBlock = (logoSizeClass: string, hideLogoOnMobileSidebar?: boolean) => (
		<div
			className={`flex items-center gap-2 md:gap-3 min-w-0 ${
				appNavActive ? 'md:hidden' : ''
			}`}
		>
			<Link
				href={logoHref}
				className={`${logoTitleClass} ${logoSizeClass} ${hideLogoOnMobileSidebar && sidebarOpen && isMobile ? 'opacity-0' : 'opacity-100'}`}
				style={{ transition: 'opacity 200ms ease' }}
			>
				MMOVE
			</Link>
			{cursoTitleInHeader && !appNavActive ? (
				<>
					<span className={`hidden sm:inline shrink-0 ${logoLight ? 'text-white/50' : 'text-palette-stone/50'}`} aria-hidden>
						|
					</span>
					<span className={`${cursoTitleClass} hidden text-sm md:inline md:text-lg`} title={snap.cursoHeaderTitle}>
						{snap.cursoHeaderTitle}
					</span>
				</>
			) : null}
		</div>
	);

	// Con nav del programa: el header empalma con el rail (1px de solape evita el separador).
	const appNavHeaderLayout = appNavActive
		? 'left-0 w-full md:left-[calc(13.5rem-1px)] md:w-[calc(100%-13.5rem+1px)] md:pl-4 md:pr-8'
		: 'left-0 w-full md:px-8';
	const headerPy = appNavActive
		? 'py-3'
		: `${isDarkCoursePlayer && sidebarOpen ? 'md:py-4' : 'md:py-12'} py-3`;
	const appNavInnerPad = appNavActive
		? 'pl-2 pr-4 md:pl-3 md:pr-8'
		: 'pl-3 pr-4 md:pl-8 md:pr-8';

	const headerContent = domLoaded ? (
				<m.div
					initial={{ y: 0, opacity: 1 }}
					animate={{ y: 0, opacity: 1 }}
					style={appNavOpaque ? {
						backgroundColor: appNavTheme === 'dark' ? '#141411' : '#ffffff',
						opacity: 1,
						backdropFilter: 'none',
						WebkitBackdropFilter: 'none',
					} : undefined}
					className={`fixed h-16 min-h-14 px-4 ${headerPy} ${appNavHeaderLayout} transition-none ${(snap.weeklyPathNavOpen || snap.bitacoraNavOpen) ? 'z-[300]' : 'z-[250]'} ${headerBgClass}`}
				>
					{isWeeklyPath ? (
						// Distribución especial para camino: flex en 3 zonas; más espacio a la derecha del logo solo aquí
						<div className="flex items-center justify-between h-full w-full gap-4">
							{/* Logo | Eventos + Mentoría */}
							<div className='flex items-center gap-4 md:gap-6 min-w-0 shrink-0'>
								<div className="mr-4 md:mr-24">{brandBlock('text-sm md:text-xl', true)}</div>
								<div className="hidden md:flex items-center gap-6 shrink-0 flex-wrap">
								<span className={`hidden md:block shrink-0 ${isLightText ? 'text-white/60' : 'text-palette-stone/60'}`}>|</span>
									<Link href={routes.navegation.eventos} className={`${headerNavLinkClass(isEvents)} whitespace-nowrap`}>
										Eventos
									</Link>
									<Link href={routes.navegation.mentorship} className={`${headerNavLinkClass(isMentorship)} whitespace-nowrap`}>
										Mentoría
									</Link>
									{auth?.user ? (
										<HeaderCoursesMenu lightText={isLightText} isActive={isCursoLanding} />
									) : null}
								</div>
							</div>
							{/* Derecha: en móvil = dropdown + usuario + menú; en desktop = Menú + Admin + usuario */}
							<div className='flex items-center gap-2 shrink-0'>
								{/* Solo móvil: con acceso = menú navegación (como bitácora); sin acceso = popover Eventos/Mentoría + Iniciar sesión */}
								<div className="flex md:hidden items-center gap-2">
								{(() => {
									const hasNavAccess = auth && auth.user;
									if (hasNavAccess) {
										return (
											<button
												type="button"
												data-tutorial-membership-target
												onClick={(e) => {
													e.stopPropagation();
													const tutorialActive = document.body.classList.contains('tutorial-active');
													if (tutorialActive) return;
													state.weeklyPathNavOpen = !snap.weeklyPathNavOpen;
												}}
												className={`rounded-full p-2 border transition-colors ${headerIconButtonClass(isLightText)}`}
												aria-expanded={snap.weeklyPathNavOpen}
												aria-label="Menú"
											>
												<ChevronDownIcon className={`h-5 w-5 transition-transform ${snap.weeklyPathNavOpen ? 'rotate-180' : ''}`} />
											</button>
										);
									}
									return (
								<div className="relative shrink-0" ref={eventsMentorshipRef}>
									<button
										type="button"
										onClick={(e) => { e.stopPropagation(); setEventsMentorshipOpen((v) => !v); }}
										className={`rounded-full p-2 border transition-colors ${headerIconButtonClass(isLightText)}`}
										aria-expanded={eventsMentorshipOpen}
										aria-haspopup="true"
										aria-label="Mentoría y eventos"
									>
										<ChevronDownIcon className={`h-5 w-5 transition-transform ${eventsMentorshipOpen ? 'rotate-180' : ''}`} />
									</button>
									{eventsMentorshipOpen && (
										<div className="absolute right-0 top-full mt-2 min-w-[10rem] w-max max-w-[min(20rem,calc(100vw-2rem))] rounded-xl bg-palette-ink border border-palette-stone/20 shadow-xl py-2 z-[260]">
											<Link href={routes.navegation.eventos} className={`block px-4 py-2.5 text-sm font-montserrat transition-colors ${isEvents ? 'text-palette-cream font-semibold bg-palette-stone/20' : 'text-palette-cream hover:bg-palette-sage/25'}`} onClick={() => setEventsMentorshipOpen(false)}>Eventos</Link>
											<Link href={routes.navegation.mentorship} className={`block px-4 py-2.5 text-sm font-montserrat transition-colors ${isMentorship ? 'text-palette-cream font-semibold bg-palette-stone/20' : 'text-palette-cream hover:bg-white/10'}`} onClick={() => setEventsMentorshipOpen(false)}>Mentoría</Link>
											{!auth?.user && (
												<button type="button" className="block w-full text-left px-4 py-2.5 text-sm font-montserrat text-palette-cream hover:bg-palette-sage/25 transition-colors" onClick={() => { setEventsMentorshipOpen(false); state.authModalMode = 'login'; state.loginForm = true; }}>Iniciar sesión</button>
											)}
										</div>
									)}
								</div>
									);
								})()}
								{auth && auth.user && (() => {
									const hasSub = true;
									const size = 40;
									const r = 17;
									const circumference = 2 * Math.PI * r;
									const progressPct = hasSub ? (levelProgress / 8) * 100 : 0;
									const strokeDashoffset = circumference * (1 - progressPct / 100);
									return (
									<div className="relative shrink-0" ref={profileMenuRefMobile}>
										<button type="button" onClick={(e) => { e.stopPropagation(); setProfileMenuOpen((v) => !v); }} className="flex items-center shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-white/50" aria-expanded={profileMenuOpen} aria-haspopup="true" title="Abrir menú de perfil">
											<div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
												{isWeeklyPath && hasSub && (
													<svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full -rotate-90" style={{ width: size, height: size }}>
														<circle cx="20" cy="20" r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
														<circle cx="20" cy="20" r={r} fill="none" stroke="rgba(249,115,22,0.9)" strokeWidth="1.5" strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={strokeDashoffset} className="transition-all duration-500" />
													</svg>
												)}
												<UserAvatarBadge
													user={auth.user}
													size="sm"
													onDarkHeader={headerTitleLight}
													ringClassName={headerTitleLight ? 'ring-white/30' : 'ring-palette-stone/30'}
												/>
												{isWeeklyPath && hasSub && userLevel != null && (
													<span className="absolute -bottom-1 -right-1 min-w-[14px] h-3.5 rounded-full bg-palette-sage/90 text-palette-ink text-[10px] font-bold flex items-center justify-center px-1">{userLevel}</span>
												)}
											</div>
										</button>
										{profileMenuOpen && (
											<div className="absolute right-0 top-full mt-2 w-44 rounded-xl bg-palette-ink border border-palette-stone/20 shadow-xl py-2 z-[260]">
												<Link href={routes.user.perfil} className="block px-4 py-2.5 text-sm font-montserrat text-palette-cream hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi perfil</Link>
												{hasActiveMentorship(auth.user) ? (
													<Link href={`${routes.user.perfil}#mentoria`} className="block px-4 py-2.5 text-sm font-montserrat text-palette-sage hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi mentoría</Link>
												) : null}
												<button type="button" className="block w-full text-left px-4 py-2.5 text-sm font-montserrat text-red-500 hover:bg-palette-sage/25 transition-colors" onClick={() => { setProfileMenuOpen(false); performLogout('/'); }}>Cerrar sesión</button>
											</div>
										)}
									</div>
									);
								})()}
								</div>
								{/* Solo desktop: Menú + Admin + usuario */}
								<div className='hidden md:flex items-center gap-3'>
									{auth?.user && (
										<button
											type='button'
											data-tutorial-membership-target
											onClick={(e) => { 
												const tutorialActive = document.body.classList.contains('tutorial-active');
												if (tutorialActive) return;
												state.weeklyPathNavOpen = !snap.weeklyPathNavOpen; 
											}}
											className={`font-montserrat font-light text-xs tracking-[0.12em] uppercase rounded-full px-4 md:px-5 py-2 transition-all duration-200 shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer ${(snap.weeklyPathNavOpen || isWeeklyPath) ? 'text-white border border-white/80 hover:bg-palette-sage hover:text-palette-ink hover:border-palette-sage' : 'bg-black text-white border border-black hover:bg-palette-sage hover:border-palette-sage hover:text-palette-ink'}`}
											aria-label="Abrir menú"
										>
											{snap.weeklyPathNavOpen ? (
												<>
													<IoCloseOutline className="h-5 w-5" aria-hidden />
													<span>Cerrar</span>
												</>
											) : (
												<span>Menú</span>
											)}
										</button>
									)}
								{auth?.user?.rol === 'Admin' && (
										<button
											type='button'
											onClick={() => router.push('/admin')}
											className={`font-montserrat font-light text-xs tracking-[0.12em] uppercase rounded-full px-4 md:px-5 py-2 transition-all duration-200 shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer ${(isAnyMenuOpen || isWeeklyPath) ? 'text-white border border-white/80 hover:bg-palette-sage hover:text-palette-ink hover:border-palette-sage' : headerButtonsOpaque ? 'bg-palette-cream/95 text-palette-ink border border-palette-stone/30 hover:bg-palette-sage hover:border-palette-sage' : 'text-palette-ink border border-palette-stone/50 hover:border-palette-sage hover:bg-palette-sage/30'}`}
											aria-label='Ir al panel de administración'
										>
											<span>Admin</span>
										</button>
									)}
								{/* Ruta semanal: avatar + menú perfil */}
								{isWeeklyPath && auth?.user && (() => {
									const hasSub = true;
									const size = 40;
									const r = 18;
									const circumference = 2 * Math.PI * r;
									const progressPct = hasSub ? (levelProgress / 8) * 100 : 0;
									const strokeDashoffset = circumference * (1 - progressPct / 100);
									return (
									<div className="relative shrink-0" ref={profileMenuRefDesktop}>
										<button type="button" onClick={(e) => { e.stopPropagation(); setProfileMenuOpen((v) => !v); }} className="flex items-center shrink-0 rounded-full hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-white/50" aria-expanded={profileMenuOpen} aria-haspopup="true" title="Abrir menú de perfil">
											<div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
												{hasSub && (
													<svg viewBox="0 0 44 44" className="absolute inset-0 w-full h-full -rotate-90" style={{ width: size, height: size }}>
														<circle cx="22" cy="22" r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
														<circle cx="22" cy="22" r={r} fill="none" stroke="rgba(249,115,22,0.9)" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={strokeDashoffset} className="transition-all duration-500" />
													</svg>
												)}
												<UserAvatarBadge user={auth.user} size="md" onDarkHeader={headerTitleLight} ringClassName={headerTitleLight ? 'ring-white/30' : 'ring-palette-stone/30'} />
												{hasSub && userLevel != null && (
													<span className="absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-palette-sage text-palette-ink text-xs font-bold flex items-center justify-center">{userLevel}</span>
												)}
											</div>
										</button>
										{profileMenuOpen && (
											<div className="absolute right-0 top-full mt-2 w-48 rounded-xl bg-palette-ink border border-palette-stone/20 shadow-xl py-2 z-[260]">
												<Link href={routes.user.perfil} className="block px-4 py-2.5 text-sm font-montserrat text-palette-cream hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi perfil</Link>
												{hasActiveMentorship(auth.user) ? (
													<Link href={`${routes.user.perfil}#mentoria`} className="block px-4 py-2.5 text-sm font-montserrat text-palette-sage hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi mentoría</Link>
												) : null}
												<button type="button" className="block w-full text-left px-4 py-2.5 text-sm font-montserrat text-red-500 hover:bg-palette-sage/25 transition-colors" onClick={() => { setProfileMenuOpen(false); performLogout('/'); }}>Cerrar sesión</button>
											</div>
										)}
									</div>
									);
								})()}
								</div>
							</div>
						</div>
					) : (
						// Distribución normal
						<div className={`flex justify-between items-center lg:gap-x-8 h-full ${appNavInnerPad}`}>
					<div className="flex min-w-0 shrink-0 items-center justify-start">
						{brandBlock('text-sm md:text-2xl', false)}
						{playerBack ? (
							<Link
								href={playerBack.href}
								className={`ml-4 hidden items-center gap-1.5 font-montserrat text-[12px] font-medium tracking-wide transition-colors md:inline-flex ${
									headerTitleLight
										? 'text-white/75 hover:text-white'
										: 'text-palette-ink/70 hover:text-palette-ink'
								}`}
							>
								<ArrowLeftIcon className="h-3.5 w-3.5 shrink-0" />
								{playerBack.label}
							</Link>
						) : null}
					</div>
					{/* Centro: separador fijo + links (oculto en landing comercial del curso) */}
					{showHeaderSecondaryNav ? (
					<div className={`hidden md:flex flex-1 w-full justify-start items-center min-h-[2rem] ${appNavActive ? '' : 'relative right-4'}`}>
						<div className="flex items-center">
							{!appNavActive ? (
								<span
									className={`shrink-0 ${headerTitleLight ? 'text-white/60' : 'text-palette-stone/60'}`}
									aria-hidden
								>
									|
								</span>
							) : null}
							<div className={`flex items-center relative top-0.5 gap-6 ${appNavActive ? 'pl-0' : 'pl-6 -translate-x-16 lg:translate-x-0'}`}>
								<Link href={routes.navegation.mentorship} className={headerNavLinkClass(isMentorship)}>
									Mentoría
								</Link>
								<Link href={routes.navegation.eventos} className={headerNavLinkClass(isEvents)}>
									Eventos
								</Link>
								{auth?.user ? (
									<HeaderCoursesMenu lightText={headerTitleLight} isActive={isCursoLanding} />
								) : null}
							</div>
						</div>
					</div>
					) : (
						<div className="hidden md:block flex-1 min-w-0" aria-hidden />
					)}
					{/* Móvil (layout normal): con acceso = menú navegación (bitácora en index, weekly en resto); sin acceso = popover. Con app nav: el dock inferior alcanza. */}
					<div className="flex md:hidden items-center gap-2 shrink-0">
						{(() => {
							const hasNavAccess = auth && auth.user;
							if (hasNavAccess && appNavActive) {
								return null;
							}
							if (hasNavAccess) {
								const navOpen = isIndex ? snap.bitacoraNavOpen : snap.weeklyPathNavOpen;
								return (
									<button
										type="button"
										data-tutorial-membership-target
										onClick={(e) => {
											e.stopPropagation();
											const tutorialActive = document.body.classList.contains('tutorial-active');
											if (tutorialActive) return;
											if (isIndex) {
												state.bitacoraNavOpen = !snap.bitacoraNavOpen;
												state.weeklyPathNavOpen = !snap.weeklyPathNavOpen; // mismo overlay en layout
											} else {
												state.weeklyPathNavOpen = !snap.weeklyPathNavOpen;
											}
										}}
										className={`rounded-full p-2 border transition-colors ${headerIconButtonClass(headerTitleLight)}`}
										aria-expanded={navOpen}
										aria-label="Menú"
									>
										<ChevronDownIcon className={`h-5 w-5 transition-transform ${navOpen ? 'rotate-180' : ''}`} />
									</button>
								);
							}
							if (isCursoCommercialLanding) {
								const isPublicCourseLanding = cursoPublicPath?.subpath === 'landing';
								if (isPublicCourseLanding && !showNav) return null;
								return (
									<button
										type="button"
										onClick={() => { state.authModalMode = 'login'; state.loginForm = true; }}
										className={`rounded-full px-3 py-2 border transition-colors duration-200 font-montserrat font-light text-[0.68rem] tracking-[0.12em] uppercase shrink-0 ${
											headerTitleLight
												? 'text-white border-white/40 hover:bg-white/15 hover:border-white/70'
												: 'text-palette-ink border-palette-stone/40 hover:bg-palette-cream hover:border-palette-stone/60'
										}`}
									>
										Iniciar sesión
									</button>
								);
							}
							return (
						<div className="relative shrink-0" ref={eventsMentorshipRef}>
							<button
								type="button"
								onClick={(e) => { e.stopPropagation(); setEventsMentorshipOpen((v) => !v); }}
								className={`rounded-full p-2 border transition-colors ${headerIconButtonClass(headerTitleLight)}`}
								aria-expanded={eventsMentorshipOpen}
								aria-haspopup="true"
								aria-label="Mentoría y eventos"
							>
								<ChevronDownIcon className={`h-5 w-5 transition-transform ${eventsMentorshipOpen ? 'rotate-180' : ''}`} />
							</button>
							{eventsMentorshipOpen && (
								<div className="absolute right-0 top-full mt-2 min-w-[10rem] w-max max-w-[min(20rem,calc(100vw-2rem))] rounded-xl bg-palette-ink border border-palette-stone/20 shadow-xl py-2 z-[260]">
									<Link href={routes.navegation.mentorship} className={`block px-4 py-2.5 text-sm font-montserrat transition-colors ${isMentorship ? 'text-palette-cream font-semibold bg-palette-stone/20' : 'text-palette-cream hover:bg-white/10'}`} onClick={() => setEventsMentorshipOpen(false)}>Mentoría</Link>
									<Link href={routes.navegation.eventos} className={`block px-4 py-2.5 text-sm font-montserrat transition-colors ${isEvents ? 'text-palette-cream font-semibold bg-palette-stone/20' : 'text-palette-cream hover:bg-palette-sage/25'}`} onClick={() => setEventsMentorshipOpen(false)}>Eventos</Link>
									{!auth?.user && (
										<button type="button" className="block w-full text-left px-4 py-2.5 text-sm font-montserrat text-palette-cream hover:bg-palette-sage/25 transition-colors" onClick={() => { setEventsMentorshipOpen(false); state.authModalMode = 'login'; state.loginForm = true; }}>Iniciar sesión</button>
									)}
								</div>
							)}
						</div>
							);
						})()}
						{auth?.user ? (
							<div className="relative shrink-0" ref={profileMenuRefDesktop}>
								<button type="button" onClick={(e) => { e.stopPropagation(); setProfileMenuOpen((v) => !v); }} className="flex items-center shrink-0 rounded-full hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-palette-stone/50" aria-expanded={profileMenuOpen} aria-haspopup="true" title="Abrir menú de perfil">
									<div className="relative flex items-center justify-center w-9 h-9">
										<UserAvatarBadge user={auth.user} size="sm" onDarkHeader={headerTitleLight} ringClassName={headerTitleLight ? 'ring-white/30' : 'ring-palette-stone/30'} />
									</div>
								</button>
								{profileMenuOpen && (
									<div className="absolute right-0 top-full mt-2 w-48 rounded-xl bg-palette-ink border border-palette-stone/20 shadow-xl py-2 z-[260]">
										<Link href={routes.user.perfil} className="block px-4 py-2.5 text-sm font-montserrat text-palette-cream hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi perfil</Link>
										{hasActiveMentorship(auth.user) ? (
											<Link href={`${routes.user.perfil}#mentoria`} className="block px-4 py-2.5 text-sm font-montserrat text-palette-sage hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi mentoría</Link>
										) : null}
										<button type="button" className="block w-full text-left px-4 py-2.5 text-sm font-montserrat text-red-500 hover:bg-palette-sage/25 transition-colors" onClick={() => { setProfileMenuOpen(false); performLogout('/'); }}>Cerrar sesión</button>
									</div>
								)}
							</div>
						) : null}
					</div>
					{/* Desktop: Menú (oculto con app nav — el sidebar lo reemplaza), Admin, avatar */}
					<div className='hidden md:flex items-center gap-3 shrink-0'>
						<div className='flex items-center gap-3'>
								{auth && auth.user && (!isBienvenida) && !appNavActive && (
									<button
										type='button'
										data-tutorial-membership-target
										onClick={(e) => { 
											const tutorialActive = document.body.classList.contains('tutorial-active');
											if (tutorialActive) return;
											state.weeklyPathNavOpen = !snap.weeklyPathNavOpen; 
										}}
										className={`font-montserrat font-light text-xs tracking-[0.12em] uppercase rounded-full px-4 md:px-5 py-2 transition-all duration-200 shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer ${snap.weeklyPathNavOpen ? 'text-white border border-white/80 hover:bg-palette-cream hover:text-palette-ink hover:border-palette-cream' : isAnyMenuOpen ? 'text-white border border-white/80 hover:bg-palette-cream hover:text-palette-ink hover:border-palette-cream' : headerButtonsOpaque ? 'bg-palette-cream/95 text-palette-ink border border-palette-stone/30 hover:bg-palette-cream hover:border-palette-ink' : isMembershipLanding ? membershipLandingButtonClass : isLightText ? 'text-white border border-white/40 hover:bg-white/15 hover:border-white/70 hover:text-white' : membershipLandingButtonClass}`}
										aria-label="Abrir menú"
									>
										{snap.weeklyPathNavOpen ? (
											<>
												<IoCloseOutline className="h-5 w-5" aria-hidden />
												<span>Cerrar</span>
											</>
										) : (
											<span>Menú</span>
										)}
									</button>
								)}
								{auth?.user?.rol === 'Admin' && (
									<button
										type='button'
										onClick={() => router.push('/admin')}
										className={`font-montserrat font-light text-xs tracking-[0.12em] uppercase rounded-full px-4 md:px-5 py-2 transition-all duration-200 shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer ${isAnyMenuOpen ? 'text-white border border-white/80 hover:bg-palette-cream hover:text-palette-ink hover:border-palette-cream' : headerButtonsOpaque ? 'bg-palette-cream/95 text-palette-ink border border-palette-stone/30 hover:bg-palette-cream hover:border-palette-ink' : isMembershipLanding ? membershipLandingButtonClass : isLightText ? 'text-white border border-white/40 hover:bg-white/15 hover:border-white/70 hover:text-white' : membershipLandingButtonClass}`}
												aria-label='Ir al panel de administración'
									>
										<span>Admin</span>
									</button>
								)}
							</div>
							{/* Avatar o Iniciar Sesión (desktop: arriba a la derecha) */}
							{auth?.user ? (
								<div className="relative shrink-0" ref={profileMenuRefDesktop}>
									<button type="button" onClick={(e) => { e.stopPropagation(); setProfileMenuOpen((v) => !v); }} className="flex items-center shrink-0 rounded-full hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-palette-stone/50" aria-expanded={profileMenuOpen} aria-haspopup="true" title="Abrir menú de perfil">
										<div className="relative flex items-center justify-center w-10 h-10">
											<UserAvatarBadge user={auth.user} size="md" onDarkHeader={headerTitleLight} ringClassName={headerTitleLight ? 'ring-white/30' : 'ring-palette-stone/30'} />
										</div>
									</button>
									{profileMenuOpen && (
										<div className="absolute right-0 top-full mt-2 w-48 rounded-xl bg-palette-ink border border-palette-stone/20 shadow-xl py-2 z-[260]">
											<Link href={routes.user.perfil} className="block px-4 py-2.5 text-sm font-montserrat text-palette-cream hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi perfil</Link>
											{hasActiveMentorship(auth.user) ? (
												<Link href={`${routes.user.perfil}#mentoria`} className="block px-4 py-2.5 text-sm font-montserrat text-palette-sage hover:bg-palette-sage/25 transition-colors" onClick={() => setProfileMenuOpen(false)}>Mi mentoría</Link>
											) : null}
											<button type="button" className="block w-full text-left px-4 py-2.5 text-sm font-montserrat text-red-500 hover:bg-palette-sage/25 transition-colors" onClick={() => { setProfileMenuOpen(false); performLogout('/'); }}>Cerrar sesión</button>
										</div>
									)}
								</div>
							) : (
								<button
									type="button"
									onClick={() => { state.authModalMode = 'login'; state.loginForm = true; }}
									className={`rounded-full px-4 py-2 border transition-colors duration-200 font-montserrat font-light text-xs tracking-[0.12em] uppercase shrink-0 ${
										isClasesGratisPage
											? 'bg-transparent text-white border-white/80 hover:bg-white/10 hover:border-white'
											: headerButtonsOpaque
												? 'bg-palette-cream/95 text-palette-ink border border-palette-stone/30 hover:bg-palette-sage hover:border-palette-sage'
												: isMembershipLanding
													? 'text-palette-ink border border-palette-ink/60 hover:bg-palette-cream hover:border-palette-ink'
													: isLightText
														? 'text-white border border-white/40 hover:bg-palette-sage/40 hover:border-palette-sage hover:text-palette-cream'
														: 'text-palette-ink border border-palette-stone/40 hover:bg-palette-sage/30 hover:border-palette-sage'
									}`}
								>
									Iniciar sesión
								</button>
							)}
					</div>
						</div>
					)}
				</m.div>
	) : null;

	return (
		<>
			{menuOpenOnMobile ? (
				<div className="fixed w-full h-16 min-h-14 invisible" aria-hidden />
			) : (
				headerContent
			)}
			{menuOpenOnMobile && typeof document !== 'undefined' && createPortal(
				<div className="fixed inset-0 z-[301] pointer-events-none">
					<div className="pointer-events-auto w-full h-16 min-h-14">
						{headerContent}
					</div>
				</div>,
				document.body
			)}
		</>
	);
};

export default HeaderUnified;

