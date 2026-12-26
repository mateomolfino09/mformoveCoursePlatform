import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

// Rutas que no requieren autenticación
const freeCheckSources = [
    '/iniciar-sesion',
    '/registro',
    '/verificar-correo',
    '/restablecer',
    '/restablecer-correo',
    '/olvide-contrasena',
    '/nosotros',
    '/pago/exito',
    '/pago/error',
    '/',
];

function isPostPaymentPath(pathname: string): boolean {
    return (
        pathname === '/pago/exito' ||
        pathname.startsWith('/pago/exito/') ||
        pathname === '/pago/error' ||
        pathname.startsWith('/pago/error/')
    );
}
// Rutas de onboarding que requieren autenticación pero no deben ser bloqueadas por el middleware
const onboardingPaths = ['/incorporacion'];

const CURSO_CUERPO_AUTONOMO_PATH = '/cuerpo-autonomo';

function isLibraryPath(pathname: string): boolean {
    return (
        pathname === '/library' ||
        pathname.startsWith('/library/') ||
        pathname === '/biblioteca' ||
        pathname.startsWith('/biblioteca/')
    );
}

export async function middleware(request: NextRequest) {
    const pathname = request.nextUrl.pathname;

    if (pathname === '/move-crew' || pathname.startsWith('/move-crew/')) {
        const url = request.nextUrl.clone();
        url.pathname = '/cuerpo-autonomo';
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/inicio' || pathname.startsWith('/cuerpo-autonomo/inicio/')) {
        const url = request.nextUrl.clone();
        url.pathname = '/escuela/inicio';
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/contenido' || pathname.startsWith('/cuerpo-autonomo/contenido/')) {
        const url = request.nextUrl.clone();
        url.pathname = pathname.replace('/cuerpo-autonomo/contenido', '/escuela/aprender/cuerpo-autonomo');
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/progreso' || pathname.startsWith('/cuerpo-autonomo/progreso/')) {
        const url = request.nextUrl.clone();
        url.pathname = '/escuela/progreso';
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/comunidad' || pathname.startsWith('/cuerpo-autonomo/comunidad/')) {
        const url = request.nextUrl.clone();
        url.pathname = '/escuela/encuentros';
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/evaluacion' || pathname.startsWith('/cuerpo-autonomo/evaluacion/')) {
        const url = request.nextUrl.clone();
        url.pathname = '/escuela/evaluacion';
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/entrenamiento' || pathname.startsWith('/cuerpo-autonomo/entrenamiento/')) {
        const url = request.nextUrl.clone();
        url.pathname = pathname.replace('/cuerpo-autonomo/entrenamiento', '/escuela/entrenar');
        return NextResponse.redirect(url);
    }

    if (pathname === '/cuerpo-autonomo/mi-cuerpo' || pathname.startsWith('/cuerpo-autonomo/mi-cuerpo/')) {
        const url = request.nextUrl.clone();
        url.pathname = '/escuela/entrenar';
        return NextResponse.redirect(url);
    }

    if (pathname === '/escuela-online' || pathname.startsWith('/escuela-online/')) {
        const url = request.nextUrl.clone();
        url.pathname = pathname.replace(/^\/escuela-online/, '/escuela');
        return NextResponse.redirect(url);
    }

    if (isLibraryPath(pathname)) {
        const url = request.nextUrl.clone();
        url.pathname = CURSO_CUERPO_AUTONOMO_PATH;
        return NextResponse.redirect(url);
    }

    const jwt = request.cookies.get('userToken')?.value;
    const response = NextResponse.next();
    
    // Permitir acceso a rutas de onboarding sin verificación adicional
    if (onboardingPaths.some(path => pathname.startsWith(path))) {
        return response;
    }

    // Permitir acceso a rutas públicas
    if (freeCheckSources.some(path => pathname === path || pathname.startsWith(path + '/'))) {
        return response;
    }

    // Landing y checkout públicos de la Escuela, igual que /cuerpo-autonomo.
    if (
        pathname === '/escuela' ||
        pathname === '/escuela/empezar' ||
        pathname.startsWith('/escuela/empezar/')
    ) {
        return response;
    }

    // Post-pago: el webhook ya otorga acceso; no exigir sesión (redirect desde Stripe/dLocal).
    if (isPostPaymentPath(pathname)) {
        return response;
    }
    
    try {
        // Verifica si el token JWT no existe y redirige a login
        if (jwt === undefined) {
            // Guardar la URL de destino en una cookie para redirigir después del login
            const redirectUrl = request.nextUrl.pathname + request.nextUrl.search;
            const response = NextResponse.redirect(new URL('/iniciar-sesion', request.url));
            
            // Solo guardar si no es una ruta de auth
            const authRoutes = ['/iniciar-sesion', '/registro', '/verificar-correo', '/restablecer', '/restablecer-correo', '/olvide-contrasena'];
            if (!authRoutes.some(route => redirectUrl.startsWith(route))) {
                response.cookies.set('redirectQueue', redirectUrl, {
                    maxAge: 60 * 60 * 24, // 1 día
                    sameSite: 'lax',
                    path: '/'
                });
            }
            
            return response;
        }

        // Redirecciones específicas según las rutas
        if (pathname === '/pago/atras') {
            return NextResponse.redirect(new URL('/mentoria', request.url));
        }

        // Verificar el JWT
        const { payload } = await jwtVerify(jwt, new TextEncoder().encode(process.env.NEXTAUTH_SECRET as string));

        return response;
    } catch (error) {
        if (isPostPaymentPath(pathname)) {
            return response;
        }
        return NextResponse.redirect(new URL('/iniciar-sesion', request.url));
    }
}

// Aplicar el middleware a rutas protegidas (excluyendo onboarding que se maneja arriba)
export const config = {
    matcher: [
        '/move-crew',
        '/move-crew/:path*',
        '/library',
        '/library/:path*',
        '/biblioteca',
        '/biblioteca/:path*',
        '/cuenta',
        '/cuenta/:path*', 
        '/admin/:path*', 
        '/productos/:path*', 
        '/pago/:path*',
        '/ruta-semanal/:path*',
        '/incorporacion/:path*', // Incluido para permitir acceso pero sin bloquear
        '/escuela/:path*',
        '/escuela-online',
        '/escuela-online/:path*',
        '/cuerpo-autonomo/inicio',
        '/cuerpo-autonomo/inicio/:path*',
        '/cuerpo-autonomo/contenido',
        '/cuerpo-autonomo/contenido/:path*',
        '/cuerpo-autonomo/entrenamiento',
        '/cuerpo-autonomo/entrenamiento/:path*',
        '/cuerpo-autonomo/mi-cuerpo',
        '/cuerpo-autonomo/mi-cuerpo/:path*',
        '/cuerpo-autonomo/progreso',
        '/cuerpo-autonomo/progreso/:path*',
        '/cuerpo-autonomo/comunidad',
        '/cuerpo-autonomo/comunidad/:path*',
        '/cuerpo-autonomo/evaluacion',
        '/cuerpo-autonomo/evaluacion/:path*'
    ]
};
