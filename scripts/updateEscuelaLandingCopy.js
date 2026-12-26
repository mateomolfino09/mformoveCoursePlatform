/**
 * OBSOLETO: no usar. La landing de Cuerpo Autónomo no es la landing de la Escuela.
 * El copy comercial de la Escuela vive en scripts/seedEscuelaOnlineTest.js.
 *
 * Actualiza el copy de venta de la landing cuerpo-autonomo al enfoque Escuela.

 * No toca: publicado, opcionesPago, testimonios, clases, videos, payment links
 * ni contenidoModulos.
 *
 * Uso:
 *   node scripts/updateEscuelaLandingCopy.js                 # dry-run dev
 *   node scripts/updateEscuelaLandingCopy.js --confirm       # escribe dev
 */

require('dotenv').config();
const mongoose = require('mongoose');

const CONFIRM = process.argv.includes('--confirm');
const URI = process.env.MONGODB_URI;

if (!URI) {
  console.error('Falta MONGODB_URI en .env');
  process.exit(1);
}
if (!URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (dev). Abortando para no tocar otra base.');
  process.exit(1);
}

const FAQ = {
  anclaId: 'membership-faq',
  titulo: 'Preguntas frecuentes',
  intro: 'Respuestas concretas antes de sumarte.',
  items: [
    [
      '¿Necesito experiencia previa?',
      'No. Las prácticas tienen variantes para que puedas trabajar desde tus capacidades actuales, tanto si recién empezás como si ya entrenás.',
    ],
    [
      '¿Cuántas veces por semana tengo que entrenar?',
      'Vas a recibir una recomendación semanal según tu experiencia y objetivos. Como punto de partida, contamos con tres clases guiadas de 30 a 40 minutos, que podés organizar y repetir según tus necesidades.',
    ],
    [
      '¿Puedo combinarlo con el gimnasio u otro deporte?',
      'Sí. La idea es que puedas integrar las prácticas con lo que ya hacés, ajustando la frecuencia según tu actividad actual.',
    ],
    [
      '¿Qué pasa si no puedo asistir los sábados?',
      'Los encuentros por Zoom quedan grabados para que puedas realizarlos después.',
    ],
    [
      '¿Las clases son personalizadas?',
      'Las prácticas incluyen alternativas de dificultad y orientación según tu experiencia. El acompañamiento es grupal, no una mentoría individual.',
    ],
    [
      '¿Tengo que completar los módulos para entrenar?',
      'No. Cuerpo Autónomo es un recurso educativo incluido en Aprender. Podés comenzar a entrenar y consultar los módulos cuando lo necesites.',
    ],
    [
      '¿Qué pasa después de las 12 semanas?',
      'Podés completar tu recorrido inicial y, según las opciones de continuidad disponibles, seguir formando parte de la Escuela. Las condiciones de continuidad se informan por separado; no hay una renovación automática implícita en las cuatro cuotas.',
    ],
    [
      '¿Cómo funciona el pago en cuotas?',
      'El valor financiado total es USD 192, dividido en cuatro pagos mensuales de USD 48. Es un compromiso por el recorrido completo, no un pago mensual por pertenencia.',
    ],
    [
      '¿Puedo consultar antes de inscribirme?',
      'Sí. Podés escribirme y conversamos sobre tus objetivos, tu experiencia y si la propuesta es adecuada para vos.',
    ],
  ].map(([pregunta, respuesta], orden) => ({ pregunta, respuesta, orden })),
};

const BLOQUES = [
  {
    titulo: 'Conocemos tu punto de partida',
    cuerpo:
      'Al ingresar, realizás una evaluación inicial para reconocer tus capacidades y establecer qué querés desarrollar.\n\nNo importa si recién estás comenzando o si ya tenés experiencia entrenando.',
  },
  {
    titulo: 'Tenés un camino claro para entrenar',
    cuerpo:
      'Cada tres semanas recibís un nuevo bloque de clases guiadas de fuerza, movilidad y movimiento.\n\nSon prácticas de 30 a 40 minutos, con alternativas de dificultad para que puedas trabajar desde tus posibilidades.\n\nAdemás, te oriento semana a semana sobre qué practicar y con qué frecuencia, teniendo en cuenta tu experiencia y tus objetivos.',
  },
  {
    titulo: 'Nos encontramos todas las semanas',
    cuerpo:
      'Todos los sábados tenemos una clase grupal en vivo por Zoom.\n\nPracticamos juntos, exploramos nuevas herramientas, compartimos experiencias y resolvemos dudas.\n\nLos encuentros quedan grabados para que también puedas hacerlos en otro momento.',
  },
  {
    titulo: 'Reconocemos tus avances',
    cuerpo:
      'No se trata solamente de completar clases.\n\nA través de evaluaciones y revisiones periódicas vamos a observar cómo evolucionan tus capacidades y qué podemos seguir trabajando.\n\nLa idea es que puedas reconocer lo que estás construyendo.',
  },
];

const OUTCOMES = [
  {
    titulo: 'Fuerza',
    cuerpo:
      'Desarrollá la capacidad de sostener, empujar, traccionar y controlar tu cuerpo en distintas posiciones y situaciones.',
  },
  {
    titulo: 'Movilidad',
    cuerpo:
      'Trabajá para ampliar y fortalecer tus posibilidades de movimiento, desarrollando control en distintos rangos.',
  },
  {
    titulo: 'Movimiento',
    cuerpo:
      'Explorá locomoción, coordinación, equilibrio, transiciones, secuencias y nuevas maneras de utilizar tus capacidades.',
  },
];

const HIGHLIGHT_COPY = [
  {
    titulo: 'Percibir',
    resumen:
      'Aprendé a prestar atención a tu cuerpo, reconocer sensaciones y explorar cómo te relacionás con el movimiento.',
    detalle: '',
  },
  {
    titulo: 'Ordenar',
    resumen:
      'Descubrí cómo tus hábitos, tu entorno y tu vida cotidiana influyen sobre tu práctica, y cómo construir condiciones para sostenerla.',
    detalle: '',
  },
  {
    titulo: 'Construir',
    resumen:
      'Comprendé los principios que te permiten desarrollar fuerza, movilidad y coordinación de manera progresiva.',
    detalle: '',
  },
];

const OFFER_BLOCKS = [
  {
    lineas: ['Clases guiadas de fuerza, movilidad y movimiento'],
    hint: '',
    iconKey: 'video',
  },
  {
    lineas: ['Nuevas prácticas cada tres semanas'],
    hint: '',
    iconKey: 'book',
  },
  {
    lineas: ['Orientación semanal según tu experiencia'],
    hint: '',
    iconKey: 'health',
  },
  {
    lineas: ['Evaluaciones iniciales y finales'],
    hint: '',
    iconKey: 'experts',
  },
  {
    lineas: ['Seguimiento de tus prácticas y avances'],
    hint: '',
    iconKey: 'book',
  },
  {
    lineas: ['Encuentros en vivo todos los sábados, con sus grabaciones'],
    hint: '',
    iconKey: 'live',
  },
  {
    lineas: ['Comunidad privada'],
    hint: '',
    iconKey: 'community',
  },
  {
    lineas: ['Acceso a Cuerpo Autónomo: Percibir, Ordenar y Construir'],
    hint: '',
    iconKey: 'book',
  },
];

function imageAt(list, index, fallback) {
  return (list && list[index] && list[index].imagenPublicId) || fallback || '';
}

function buildSet(doc) {
  const cfg = doc.cursoConfig || {};
  const highlightImages = (cfg.highlights && cfg.highlights.items) || [];
  const moduloImages = (cfg.queIncluye && cfg.queIncluye.modulos) || [];
  const fallbackImg = 'my_uploads/fondos/DSC01753_qdv9o0';

  return {
    'cursoConfig.hero.eyebrow': 'ESCUELA ONLINE DE MOVIMIENTO',
    'cursoConfig.hero.tagline': 'Construí un cuerpo fuerte, móvil y capaz.',
    'cursoConfig.hero.ctaTexto': 'Quiero empezar a entrenar',
    'cursoConfig.hero.ctaSubcopy':
      'Entrená fuerza, movilidad y movimiento con un camino claro, prácticas adaptadas a tu experiencia y acompañamiento semanal.\n\nUn recorrido inicial de 12 semanas para desarrollar tus capacidades y descubrir nuevas posibilidades de movimiento.',
    'cursoConfig.navegacion.ctaBarraMovil': 'Quiero empezar a entrenar',
    'cursoConfig.presentacionTestimonios.tituloEscritos': 'Lo que cuentan mis alumnos',
    'cursoConfig.betweenHero.eyebrow': '',
    'cursoConfig.betweenHero.titulo':
      'No necesitás más ejercicios. Necesitás saber cómo avanzar.',
    'cursoConfig.betweenHero.parrafos': [
      'Capaz ya entrenás, pero sentís que tu movilidad quedó pendiente. O te gustaría moverte más, ganar fuerza y explorar nuevas habilidades, pero no sabés bien por dónde empezar.',
      'Muchas veces tenemos las ganas de entrenar, pero nos falta una dirección clara.',
      'Por eso creé esta escuela: para que puedas practicar con continuidad, encontrar desafíos adecuados a tus capacidades y contar con alguien que te oriente durante el proceso.',
    ],
    'cursoConfig.betweenHero.cierre': '',
    'cursoConfig.bannerAncho.cuerpo':
      'No son disciplinas separadas. Son herramientas que se complementan.',
    'cursoConfig.introHighlights.subtitulo': '¿Cómo funciona la Escuela?',
    'cursoConfig.introHighlights.cuerpo': '',
    'cursoConfig.introHighlights.bloques': BLOQUES,
    'cursoConfig.introHighlights.imagenAlt': 'Escuela online de movimiento en práctica',
    'cursoConfig.outcomes.titulo':
      'Entrenamos para desarrollar capacidades. Nos movemos para utilizarlas.',
    'cursoConfig.outcomes.items': OUTCOMES,
    'cursoConfig.highlights.titulos': [
      'Aprender también es parte del proceso',
      'Además del entrenamiento, la Escuela incluye acceso a Cuerpo Autónomo, una formación educativa organizada en tres módulos. Estos módulos están disponibles para que puedas profundizar a tu ritmo.',
    ],
    'cursoConfig.highlights.puente':
      'El conocimiento acompaña la práctica. No necesitás terminar los módulos para empezar a entrenar.',
    'cursoConfig.highlights.ctaEyebrow': '',
    'cursoConfig.highlights.ctaTitulo': '',
    'cursoConfig.highlights.ctaDescripcion': '',
    'cursoConfig.highlights.ctaBoton': 'Quiero empezar a entrenar',
    'cursoConfig.highlights.items': HIGHLIGHT_COPY.map((item, index) => ({
      ...item,
      imagenPublicId: imageAt(highlightImages, index, imageAt(moduloImages, index, fallbackImg)),
      orden: index,
    })),
    'cursoConfig.queIncluye.titulo': '¿Qué incluye tu ingreso?',
    'cursoConfig.queIncluye.offerBlocks': OFFER_BLOCKS,
    'cursoConfig.queIncluye.modulos': HIGHLIGHT_COPY.map((item, index) => ({
      titulo: item.titulo,
      descripcion: item.resumen,
      imagenPublicId: imageAt(moduloImages, index, imageAt(highlightImages, index, fallbackImg)),
    })),
    'cursoConfig.fundador.eyebrow': 'Tu profesor',
    'cursoConfig.fundador.titulo': 'Soy Mateo Molfino.',
    'cursoConfig.fundador.bio':
      'Soy profesor de movimiento, instructor de yoga y calistenia.\n\nMi práctica se nutre de distintas disciplinas, como la gimnasia, la danza y otras formas de entrenamiento y exploración corporal.\n\nMe apasiona estudiar el cuerpo humano, entrenar distintas habilidades y acompañar a otras personas a desarrollar sus capacidades.\n\nCreé esta Escuela para reunir lo que enseño en un espacio donde podamos entrenar, aprender y explorar juntos.\n\nMe interesa que construyas un cuerpo fuerte, móvil y capaz, pero también que descubras qué podés hacer con esas capacidades.',
    'cursoConfig.planes.titulo': 'Inscripción — Enero 2027',
    'cursoConfig.planes.parrafosValor': [
      'Comenzamos el 5 de enero.',
      'El grupo tiene un máximo de 12 participantes para poder acompañar de cerca el proceso de cada persona.',
    ],
    'cursoConfig.planes.copyUruguayLatam':
      'Si estás en Uruguay también podemos coordinar el pago en pesos uruguayos.',
    'cursoConfig.planes.beneficiosTitulo': 'Qué incluye',
    'cursoConfig.planes.beneficios': [
      'Clases guiadas de fuerza, movilidad y movimiento.',
      'Nuevas prácticas cada tres semanas.',
      'Orientación semanal según tu experiencia.',
      'Evaluaciones iniciales y finales.',
      'Seguimiento de tus prácticas y avances.',
      'Encuentros en vivo todos los sábados, con sus grabaciones.',
      'Comunidad privada.',
      'Acceso a Cuerpo Autónomo: Percibir, Ordenar y Construir.',
    ],
    'cursoConfig.faq': FAQ,
    'cursoConfig.ctaFinal.titulo': 'Empecemos a movernos',
    'cursoConfig.ctaFinal.cuerpo':
      'No importa solamente dónde estás hoy, sino qué podés construir a partir de ahí.\n\nEntrenamiento, aprendizaje y acompañamiento para seguir desarrollando tu cuerpo.',
    'cursoConfig.ctaFinal.boton': 'Quiero formar parte de la Escuela',
  };
}

async function main() {
  const conn = await mongoose.createConnection(URI).asPromise();
  const Product = conn.model('ProductEscuelaLanding', new mongoose.Schema({}, { strict: false }), 'products');
  const doc = await Product.findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' }).lean();
  if (!doc) {
    throw new Error('No está el producto cuerpo-autonomo');
  }

  const set = buildSet(doc);
  const planes = (doc.cursoConfig.planes && doc.cursoConfig.planes.opcionesPago) || [];
  const clases = (doc.cursoConfig.contenidoModulos || []).map((m) => (m.clases || []).length);

  console.log(`${CONFIRM ? 'ESCRIBE' : 'DRY-RUN'} TEST db=${conn.name} id=${doc._id}`);
  console.log(`publicado se mantiene: ${doc.cursoConfig.publicado}`);
  console.log(
    `opcionesPago se mantienen: ${planes.map((p) => `${p.proveedor} ${p.monto}/${p.intervaloMeses}`).join(', ')}`
  );
  console.log(`hero: "${doc.cursoConfig.hero && doc.cursoConfig.hero.eyebrow}" -> "${set['cursoConfig.hero.eyebrow']}"`);
  console.log(`faq: ${(doc.cursoConfig.faq && doc.cursoConfig.faq.items && doc.cursoConfig.faq.items.length) || 0} -> ${FAQ.items.length}`);
  console.log(`modulos contenido: ${(doc.cursoConfig.contenidoModulos || []).map((m) => m.titulo).join(', ')} (sin cambios)`);
  console.log(`clases por modulo: ${clases.join(', ')} (sin cambios)`);
  console.log(`testimonios: ${(doc.cursoConfig.testimoniosEscritos || []).map((t) => t.nombre).join(', ')} (sin cambios)`);

  if (CONFIRM) {
    await conn.db.collection('products').updateOne({ _id: doc._id }, { $set: set });
    console.log('TEST: actualizado');
  } else {
    console.log('Dry-run. Pasá --confirm para escribir.');
  }

  await conn.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
