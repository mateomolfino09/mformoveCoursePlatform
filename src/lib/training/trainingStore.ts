import mongoose from 'mongoose';
import TrainingProgram from '../../models/trainingProgramModel';
import { emptyDraft } from './trainingDraft.mjs';

export async function ensureTrainingProgram(productId: string) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new Error('productId inválido');
  }
  const existing = await TrainingProgram.findOne({ productId });
  if (existing) return existing;

  try {
    return await TrainingProgram.create({
      productId,
      status: 'draft',
      revision: 0,
      draft: emptyDraft(),
      publishedSnapshot: null,
      revisionLog: [],
    });
  } catch (error: unknown) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? (error as { code?: number }).code
        : undefined;
    if (code === 11000) {
      const again = await TrainingProgram.findOne({ productId });
      if (again) return again;
    }
    throw error;
  }
}
