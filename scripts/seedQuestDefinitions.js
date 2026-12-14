/**
 * Seed idempotente de los 9 desafíos iniciales de Cuerpo Autónomo.
 *
 * Uso:
 *   npx tsx scripts/seedQuestDefinitions.js
 *   npx tsx scripts/seedQuestDefinitions.js --env=prod
 *
 * Requiere MONGODB_URI (o MONGODB_URI_PRODUCTION con --env=prod).
 */

async function loadEnv() {
  try {
    const dotenv = await import('dotenv');
    const fs = await import('fs');
    const path = await import('path');
    const envLocalPath = path.resolve(process.cwd(), '.env.local');
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envLocalPath)) dotenv.config({ path: envLocalPath });
    else if (fs.existsSync(envPath)) dotenv.config({ path: envPath });
  } catch {
    // env del sistema
  }
}

const IS_PROD = process.argv.includes('--env=prod');

const QUESTS = [
  {
    key: 'eval_inicial',
    title: 'Hacé tu evaluación inicial',
    description: 'Es el punto de partida: así vamos a poder ver cómo cambia tu cuerpo.',
    kind: 'one_off',
    condition: { eventType: 'assessment_completed', count: 1, moment: 'week0' },
    availableFrom: 1,
    availableUntil: 1,
    order: 1,
    completionMessage: 'Bien. Ya tenemos tu punto de partida. Ahora a practicar.',
  },
  {
    key: 'primera_clase',
    title: 'Completá tu primera clase',
    description: 'No hace falta que sea perfecta. Solo empezar.',
    kind: 'one_off',
    condition: { eventType: 'class_completed', count: 1 },
    availableFrom: 1,
    availableUntil: 1,
    order: 2,
    completionMessage: 'Primera clase hecha. El resto se construye así: de a una.',
  },
  {
    key: 'dos_dias_semana',
    title: 'Practicá 2 días en una misma semana',
    description: 'La constancia corta vale más que un día largo aislado.',
    kind: 'weekly',
    condition: { eventType: 'active_days_in_week', count: 2 },
    availableFrom: 1,
    availableUntil: 3,
    order: 3,
    completionMessage: 'Dos días en la misma semana. Eso es ritmo.',
  },
  {
    key: 'modulo_percibir',
    title: 'Terminá el módulo Percibir',
    description: 'Percibir es la base: sentir antes de empujar.',
    kind: 'count',
    condition: { eventType: 'module_complete', count: 1, moduleKey: 'percibir' },
    availableFrom: 1,
    availableUntil: 4,
    order: 4,
    completionMessage: 'Percibir listo. Ahora el cuerpo tiene más información para ordenarse.',
  },
  {
    key: 'primer_vivo',
    title: 'Sumate a tu primer encuentro en vivo',
    description: 'El grupo sostiene. Venite aunque sea una vez.',
    kind: 'one_off',
    condition: { eventType: 'live_attended', count: 1 },
    availableFrom: 1,
    availableUntil: 4,
    order: 5,
    completionMessage: 'Bienvenido al encuentro. Ahí se entiende otra capa del proceso.',
  },
  {
    key: 'cuatro_semanas_activas',
    title: 'Llegá a 4 semanas activas',
    description: 'Una semana activa es una semana, de lunes a domingo, con al menos un día de práctica.',
    kind: 'count',
    condition: { eventType: 'active_weeks_total', count: 4 },
    availableFrom: 1,
    availableUntil: 8,
    order: 6,
    completionMessage: 'Cuatro semanas activas. Eso ya es un hábito en construcción.',
  },
  {
    key: 'modulo_ordenar',
    title: 'Terminá el módulo Ordenar',
    description: 'Ordenar es acomodar lo que ya sentís.',
    kind: 'count',
    condition: { eventType: 'module_complete', count: 1, moduleKey: 'ordenar' },
    availableFrom: 1,
    availableUntil: 12,
    order: 7,
    completionMessage: 'Ordenar completo. El cuerpo empieza a tener dirección.',
  },
  {
    key: 'modulo_construir',
    title: 'Terminá el módulo Construir',
    description: 'Construir es sostener con fuerza lo que ordenaste.',
    kind: 'count',
    condition: { eventType: 'module_complete', count: 1, moduleKey: 'construir' },
    availableFrom: 1,
    availableUntil: 12,
    order: 8,
    completionMessage: 'Construir listo. Cerraste el arco del programa de clases.',
  },
  {
    key: 'eval_semana_12',
    title: 'Hacé tu evaluación de la semana 12',
    description: 'Miramos juntos qué cambió. Sin juicio: con curiosidad.',
    kind: 'one_off',
    condition: { eventType: 'assessment_completed', count: 1, moment: 'week12' },
    availableFrom: 12,
    availableUntil: 12,
    order: 9,
    completionMessage: 'Evaluación de la semana 12 hecha. Gracias por el proceso.',
  },
];

async function main() {
  await loadEnv();
  const mongoose = (await import('mongoose')).default;
  const URI = IS_PROD ? process.env.MONGODB_URI_PRODUCTION : process.env.MONGODB_URI;
  if (!URI) {
    console.error(`Falta ${IS_PROD ? 'MONGODB_URI_PRODUCTION' : 'MONGODB_URI'}`);
    process.exit(1);
  }

  await mongoose.connect(URI);
  // Schemas sueltos: evitar interop ESM/CJS de los models del app.
  const Product =
    mongoose.models.Product ||
    mongoose.model('Product', new mongoose.Schema({}, { strict: false }), 'products');
  const QuestDefinition =
    mongoose.models.QuestDefinition ||
    mongoose.model(
      'QuestDefinition',
      new mongoose.Schema(
        {
          title: String,
          description: String,
          productId: mongoose.Schema.Types.ObjectId,
          key: String,
          kind: String,
          condition: Object,
          availableFrom: Number,
          availableUntil: Number,
          order: Number,
          active: Boolean,
          completionMessage: String,
        },
        { timestamps: true }
      ),
      'questdefinitions'
    );

  const product = await Product.findOne({
    tipo: 'curso',
    'cursoConfig.slug': 'cuerpo-autonomo',
  })
    .select('_id nombre')
    .lean();

  if (!product) {
    console.error('No se encontró el producto cuerpo-autonomo');
    process.exit(1);
  }

  console.log(`Producto: ${product.nombre} (${product._id}) · ${IS_PROD ? 'PROD' : 'DEV'}`);

  let upserted = 0;
  for (const q of QUESTS) {
    await QuestDefinition.findOneAndUpdate(
      { productId: product._id, key: q.key },
      {
        $set: {
          title: q.title,
          description: q.description,
          kind: q.kind,
          condition: q.condition,
          availableFrom: q.availableFrom,
          availableUntil: q.availableUntil,
          order: q.order,
          active: true,
          completionMessage: q.completionMessage,
          productId: product._id,
          key: q.key,
        },
      },
      { upsert: true }
    );
    upserted += 1;
    console.log(`  ✓ ${q.key}`);
  }

  // Sustituye el desafío viejo de 3 días (meta mínima ahora = 2).
  const oldThree = await QuestDefinition.findOneAndUpdate(
    { productId: product._id, key: 'tres_dias_semana' },
    {
      $set: {
        active: false,
        title: 'Practicá 2 días en una misma semana',
        description: 'La constancia corta vale más que un día largo aislado.',
        condition: { eventType: 'active_days_in_week', count: 2 },
        completionMessage: 'Dos días en la misma semana. Eso es ritmo.',
      },
    },
    { new: true }
  ).lean();

  const newTwo = await QuestDefinition.findOne({
    productId: product._id,
    key: 'dos_dias_semana',
  }).lean();

  if (oldThree) {
    console.log('  · Desactivado/actualizado legado: tres_dias_semana');
  }

  if (oldThree && newTwo) {
    const UserQuest =
      mongoose.models.UserQuest ||
      mongoose.model(
        'UserQuest',
        new mongoose.Schema({}, { strict: false }),
        'userquests'
      );
    const moved = await UserQuest.updateMany(
      { productId: product._id, questDefinitionId: oldThree._id },
      {
        $set: {
          questDefinitionId: newTwo._id,
          target: 2,
        },
      }
    );
    console.log(
      `  · UserQuests migrados a dos_dias_semana: ${moved.modifiedCount || 0}`
    );
  }

  console.log(`Listo: ${upserted} desafíos.`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
