// Completa los nombres cortos de las preguntas de percepción.
// Uso: node scripts/seedPhysicalAssessmentShortLabels.mjs
// Idempotente: solo escribe el nombre corto cuando está vacío. No toca videos ni el historial.

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { DEFAULT_QUESTIONS, normalizeQuestions } from '../src/lib/physicalAssessment/catalog.mjs';

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq);
    if (process.env[key]) continue;
    process.env[key] = trimmed.slice(eq + 1).replace(/^['"]|['"]$/g, '');
  }
}

const SHORTS = Object.fromEntries(
  DEFAULT_QUESTIONS
    .filter((question) => question.group === 'perception' && question.shortLabel)
    .map((question) => [question.id, question.shortLabel])
);

async function main() {
  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env'));
  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const { default: PhysicalAssessmentDefinition } = await import('../src/models/physicalAssessmentDefinitionModel.js');
  const definitions = await PhysicalAssessmentDefinition.find({});
  let updated = 0;
  for (const definition of definitions) {
    const previous = new Map(
      (definition.questions || []).map((question) => [question.id, String(question.shortLabel || '').trim()])
    );
    const questions = normalizeQuestions(definition.questions);
    const changed = questions.some((question) => {
      if (question.group !== 'perception') return false;
      const next = String(question.shortLabel || '').trim();
      if (!next || !SHORTS[question.id]) return false;
      return previous.get(question.id) !== next;
    });
    if (!changed) continue;
    definition.questions = questions;
    definition.markModified('questions');
    await definition.save();
    updated += 1;
  }
  console.log(`Definiciones actualizadas: ${updated}. Base: ${mongoose.connection.db.databaseName}.`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
