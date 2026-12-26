/**
 * Crea o actualiza la cuenta de alumno usada para probar evaluaciones.
 * Solo corre contra la base de desarrollo (clustertest) y fuera de producción.
 * No manda mails.
 */
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();
import connectDB from '../src/config/connectDB';
import Users from '../src/models/userModel';
import { grantEscuelaAccessToEmail } from '../src/lib/grantEscuelaAccess';
import { ASSESSMENT_TEST_EMAIL, assessmentDevResetAllowed } from '../src/lib/physicalAssessment/devReset.mjs';

const PASSWORD = 'EvaluacionTest2026';

async function main() {
  if (!assessmentDevResetAllowed()) {
    throw new Error('Este script solo corre en desarrollo contra la base clustertest.');
  }
  await connectDB();
  const admin = await Users.findOne({ rol: 'Admin' }).select('_id email').lean();
  if (!admin) throw new Error('No hay un admin en la base de prueba para registrar el acceso.');
  const password = await bcrypt.hash(PASSWORD, 10);
  let user = await Users.findOne({ email: ASSESSMENT_TEST_EMAIL });
  if (!user) {
    user = await Users.create({
      name: 'Alumno evaluación TEST',
      email: ASSESSMENT_TEST_EMAIL,
      rol: 'User',
      password,
      validEmail: 'yes',
    });
  } else {
    user.name = user.name || 'Alumno evaluación TEST';
    user.rol = 'User';
    user.password = password;
    user.validEmail = 'yes';
    await user.save();
  }
  const granted = await grantEscuelaAccessToEmail({
    email: ASSESSMENT_TEST_EMAIL,
    durationKind: 'formacion',
    accessStartsAt: '2026-12-21',
    startsAt: '2027-01-05',
    assessmentOpensAt: '2026-12-21',
    source: 'manual',
    grantedByAdminId: String(admin._id),
    sendMail: false,
  });
  if (!granted.ok) {
    throw new Error(`No se pudo habilitar el acceso: ${granted.code}`);
  }
  console.log(JSON.stringify({
    email: ASSESSMENT_TEST_EMAIL,
    userId: String(user._id),
    alreadyHadAccess: granted.alreadyHadAccess,
    accessStartsAt: 'accessStartsAt' in granted ? granted.accessStartsAt : null,
    startsAt: 'startsAt' in granted ? granted.startsAt : null,
    assessmentOpensAt: 'assessmentOpensAt' in granted ? granted.assessmentOpensAt : null,
  }));
  process.exit(0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
