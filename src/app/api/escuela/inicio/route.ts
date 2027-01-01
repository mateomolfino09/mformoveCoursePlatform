import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Product from '../../../../models/productModel';
import Users from '../../../../models/userModel';
import { buildCursoHomePayload } from '../../../../lib/accountPrograms';
import { userBelongsToEscuela } from '../../../../lib/escuelaAccess';
import {
  escuelaTrainingSlug,
  listEscuelaInicioProductos,
  loadEscuelaDocument,
} from '../../../../lib/escuelaInicio';
import { escuelaOnlinePath } from '../../../../lib/escuelaPaths';
import { cursoEvaluacionPath } from '../../../../lib/cursoPaths';
import { loadStudentState } from '../../../../lib/physicalAssessment/store.mjs';
import { resolveCohorte, vistaAlumno } from '../../../../lib/escuelaTraining.mjs';
import {
  ensureEscuelaTrainingProgram,
  serializePrograma,
} from '../../../../lib/escuelaTrainingStore';

export const dynamic = 'force-dynamic';

async function getSessionUser() {
  const token = cookies().get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return null;
    return Users.findById(userId)
      .select('_id name email rol cursosAdquiridos escuelasAdquiridas mentorship assessmentPhotoConsents')
      .lean();
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    await connectDB();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado', reason: 'no_auth' }, { status: 401 });
    }

    const school = await loadEscuelaDocument();
    if (!school) {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    const belongs = await userBelongsToEscuela(user);
    if (!belongs) {
      return NextResponse.json(
        { error: 'La Escuela está disponible para sus alumnos.', reason: 'no_membership' },
        { status: 403 }
      );
    }

    const productos = await listEscuelaInicioProductos(school, user);
    const trainingSlug = escuelaTrainingSlug(school);
    const trainingProduct = await Product.findOne({
      tipo: 'curso',
      'cursoConfig.slug': trainingSlug,
    })
      .select('nombre tipo cursoConfig')
      .lean();

    const payload = trainingProduct
      ? await buildCursoHomePayload(user, trainingProduct, trainingSlug, { hasCourseAccess: true })
      : {
          programName: school.nombre,
          hasCourseAccess: true,
          continueClass: null,
          invite: null,
          pending: [],
          nextGroupLabel: null,
          fechaPublicacion: null,
          activityStats: null,
          quests: null,
        };

    let entrenamiento = {
      clasesCerradas: false,
      mensajeCierre: '',
    };
    try {
      const stored = await ensureEscuelaTrainingProgram(String(school._id));
      const programa = serializePrograma(stored);
      const entries = ((user as { escuelasAdquiridas?: Array<{ escuelaId?: unknown; cohorte?: string; status?: string }> }).escuelasAdquiridas || []).filter(
        (entry) => String(entry?.escuelaId || '') === String(school._id) && (entry?.status || 'active') === 'active'
      );
      const latest = entries[entries.length - 1];
      const vista = vistaAlumno({
        programa,
        cohorte: resolveCohorte(programa, latest?.cohorte || ''),
      });
      entrenamiento = {
        clasesCerradas: Boolean(vista.clasesCerradas),
        mensajeCierre: vista.mensajeCierre || '',
      };
    } catch (trainingError) {
      console.error('[escuela inicio entrenamiento]', trainingError);
    }

    let notice = null;
    try {
      const assessmentProduct = await Product.findOne({
        tipo: 'curso',
        'cursoConfig.slug': trainingSlug,
      })
        .select('_id nombre cursoConfig')
        .lean();
      const state = assessmentProduct ? await loadStudentState(user, assessmentProduct) : null;
      if (state?.notice) {
        notice = {
          ...state.notice,
          href: cursoEvaluacionPath(trainingSlug, state.notice.moment, state.notice.sequence || 0),
        };
      }
    } catch (noticeError) {
      console.error('[escuela inicio evaluacion]', noticeError);
    }

    return NextResponse.json(
      {
        ...payload,
        evaluacion: { notice },
        programName: school.nombre,
        hasCourseAccess: true,
        escuela: {
          slug: school.slug,
          nombre: school.nombre,
          trainingProductSlug: trainingSlug,
        },
        productos,
        trainingSlug,
        entrenamiento,
        landingHref: escuelaOnlinePath(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[escuela inicio]', error);
    return NextResponse.json({ error: 'No se pudo cargar el inicio' }, { status: 500 });
  }
}
