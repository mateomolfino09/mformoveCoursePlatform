import mongoose from 'mongoose';
import QuestDefinition from '../../models/questDefinitionModel.js';
import UserQuest from '../../models/userQuestModel.js';
import ActivityEvent from '../../models/activityEventModel.js';
import UserProductStats from '../../models/userProductStatsModel.js';
import CourseClass from '../../models/courseClassModel.js';
import { processWeekFromInitial } from './processWeek';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import { dayKeyMontevideo, weekKeyMontevideo } from './montevideo';
import { activeCivilWeekCount } from './progressConsistency.mjs';

const ACTIVE_WEEKS_DESCRIPTION =
  'Una semana activa es una semana, de lunes a domingo, con al menos un día de práctica.';

const MAX_ACTIVE = 3;

function moduleKeyFromTimeline(timelineIndex: number | null | undefined): string {
  if (timelineIndex === 0) return 'percibir';
  if (timelineIndex === 1) return 'ordenar';
  if (timelineIndex === 2) return 'construir';
  return `modulo_${Number(timelineIndex || 0)}`;
}

async function resolveProcessWeek(
  userId: mongoose.Types.ObjectId,
  productId: mongoose.Types.ObjectId
) {
  const initial = await PhysicalAssessment.findOne({
    userId,
    productId,
    moment: 'week_0',
    status: 'completed',
  })
    .select('completedAt')
    .lean();
  return processWeekFromInitial(initial?.completedAt || null);
}

async function evaluateCondition(
  def: any,
  userId: mongoose.Types.ObjectId,
  productId: mongoose.Types.ObjectId
): Promise<{ progress: number; target: number; done: boolean }> {
  const cond = def.condition || {};
  const target = Math.max(1, Number(cond.count) || 1);
  const eventType = String(cond.eventType || '');

  if (eventType === 'assessment_completed') {
    const moment = String(cond.moment || 'week_0') === 'week0' ? 'week_0' : String(cond.moment || 'week_0');
    const found = await PhysicalAssessment.findOne({
      userId,
      productId,
      moment,
      status: 'completed',
    })
      .select('_id')
      .lean();
    const progress = found ? 1 : 0;
    return { progress, target: 1, done: progress >= 1 };
  }

  if (eventType === 'class_completed') {
    const count = await ActivityEvent.countDocuments({
      userId,
      productId,
      type: 'class_completed',
    });
    // Contar clases únicas vía UserProductStats si existe
    const stats = await UserProductStats.findOne({ userId, productId })
      .select('classesCompleted')
      .lean();
    const progress = Math.max(count > 0 ? 1 : 0, Number(stats?.classesCompleted) || 0);
    // Para "primera clase" target=1; para count mayor usamos classesCompleted
    const p = Math.min(target, Number(stats?.classesCompleted) || (count > 0 ? 1 : 0));
    return { progress: p, target, done: p >= target };
  }

  if (eventType === 'live_attended') {
    const count = await ActivityEvent.countDocuments({
      userId,
      productId,
      type: 'live_attended',
    });
    const progress = Math.min(target, count);
    return { progress, target, done: progress >= target };
  }

  if (eventType === 'active_days_in_week') {
    // Mejor semana civil con días de práctica (o la actual)
    const stats = await UserProductStats.findOne({ userId, productId })
      .select('activeDaysThisWeek')
      .lean();
    // Contar desde eventos de práctica por weekKey
    const events = await ActivityEvent.find({
      userId,
      productId,
      type: { $in: ['class_started', 'class_progress', 'class_completed'] },
    })
      .select('dayKey occurredAt')
      .lean();
    const byWeek = new Map<string, Set<string>>();
    for (const ev of events) {
      const at = ev.occurredAt ? new Date(ev.occurredAt) : null;
      if (!at) continue;
      const wk = weekKeyMontevideo(at);
      const dk = ev.dayKey || '';
      if (!dk) continue;
      if (!byWeek.has(wk)) byWeek.set(wk, new Set());
      byWeek.get(wk)!.add(dk);
    }
    let best = Number(stats?.activeDaysThisWeek) || 0;
    for (const days of byWeek.values()) {
      if (days.size > best) best = days.size;
    }
    const progress = Math.min(target, best);
    return { progress, target, done: progress >= target };
  }

  if (eventType === 'active_weeks_total') {
    const events = await ActivityEvent.find({
      userId,
      productId,
      type: { $in: ['class_started', 'class_progress', 'class_completed'] },
    })
      .select('dayKey occurredAt')
      .lean();
    const dayKeys = new Set<string>();
    for (const ev of events) {
      const at = ev.occurredAt ? new Date(ev.occurredAt) : null;
      const dk = ev.dayKey || (at ? dayKeyMontevideo(at) : '');
      if (dk) dayKeys.add(dk);
    }
    const progress = Math.min(target, activeCivilWeekCount(dayKeys));
    return { progress, target, done: progress >= target };
  }

  if (eventType === 'module_complete') {
    const moduleKey = String(cond.moduleKey || 'percibir');
    const classes = await CourseClass.find({
      productId,
      visibleInLibrary: { $ne: false },
    })
      .select('_id timelineIndex')
      .lean();
    const moduleClassIds = classes
      .filter((c) => moduleKeyFromTimeline(c.timelineIndex) === moduleKey)
      .map((c) => String(c._id));
    if (!moduleClassIds.length) {
      return { progress: 0, target: 1, done: false };
    }
    const completed = await ActivityEvent.distinct('refId', {
      userId,
      productId,
      type: 'class_completed',
      refId: { $in: moduleClassIds },
    });
    const progress = completed.length;
    const t = moduleClassIds.length;
    return { progress, target: t, done: progress >= t };
  }

  return { progress: 0, target, done: false };
}

/**
 * Asegura hasta MAX_ACTIVE UserQuests y actualiza progreso / completados.
 * Llamar después de registrar actividad relevante.
 */
export async function syncUserQuests(
  userId: string | mongoose.Types.ObjectId,
  productId: string | mongoose.Types.ObjectId
) {
  const uid = new mongoose.Types.ObjectId(String(userId));
  const pid = new mongoose.Types.ObjectId(String(productId));
  const processWeek = await resolveProcessWeek(uid, pid);
  // Sin evaluación inicial, processWeek=0 → tratamos como semana 1 para desbloquear los primeros.
  const week = processWeek > 0 ? processWeek : 1;

  const definitions = await QuestDefinition.find({
    productId: pid,
    active: true,
  })
    .sort({ order: 1 })
    .lean();

  const existing = await UserQuest.find({ userId: uid, productId: pid }).lean();
  const byDef = new Map(existing.map((q) => [String(q.questDefinitionId), q]));

  const newlyCompleted: any[] = [];

  // Actualizar progreso. Un logro que ya no cumple la regla vuelve a activo.
  for (const def of definitions) {
    const uq = byDef.get(String(def._id));
    if (!uq) continue;
    const evalResult = await evaluateCondition(def, uid, pid);
    if (uq.status === 'completed') {
      if (!evalResult.done) {
        await UserQuest.updateOne(
          { _id: uq._id },
          {
            $set: {
              status: 'active',
              progress: evalResult.progress,
              target: evalResult.target,
              completedAt: null,
            },
          }
        );
      }
      continue;
    }
    if (evalResult.done) {
      const updated = await UserQuest.findByIdAndUpdate(
        uq._id,
        {
          $set: {
            status: 'completed',
            progress: evalResult.target,
            target: evalResult.target,
            completedAt: new Date(),
          },
        },
        { new: true }
      ).lean();
      newlyCompleted.push({ quest: updated, definition: def });
      // Evento quest_completed (idempotente por día+ref)
      try {
        await ActivityEvent.create({
          userId: uid,
          productId: pid,
          type: 'quest_completed',
          refId: String(def._id),
          dayKey: '', // se setea en recordActivity normalmente; acá evitamos ciclo
          occurredAt: new Date(),
          metadata: { questKey: def.key },
          source: 'system',
        });
      } catch {
        // ignore dup
      }
    } else {
      await UserQuest.updateOne(
        { _id: uq._id },
        { $set: { progress: evalResult.progress, target: evalResult.target } }
      );
    }
  }

  // Recargar estado
  const after = await UserQuest.find({ userId: uid, productId: pid }).lean();
  const activeCount = after.filter((q) => q.status === 'active').length;
  const assignedIds = new Set(after.map((q) => String(q.questDefinitionId)));

  // Asignar nuevos hasta MAX_ACTIVE
  let slots = Math.max(0, MAX_ACTIVE - activeCount);
  for (const def of definitions) {
    if (slots <= 0) break;
    if (assignedIds.has(String(def._id))) continue;
    const from = Number(def.availableFrom) || 1;
    const until = Number(def.availableUntil) || 12;
    if (week < from || week > until) continue;

    const evalResult = await evaluateCondition(def, uid, pid);
    if (evalResult.done) {
      // Completar de una si ya cumple (ej. seed tarde)
      const created = await UserQuest.findOneAndUpdate(
        { userId: uid, productId: pid, questDefinitionId: def._id },
        {
          $setOnInsert: {
            userId: uid,
            productId: pid,
            questDefinitionId: def._id,
            status: 'completed',
            progress: evalResult.target,
            target: evalResult.target,
            completedAt: new Date(),
            completionSeen: false,
          },
        },
        { upsert: true, new: true }
      ).lean();
      newlyCompleted.push({ quest: created, definition: def });
      assignedIds.add(String(def._id));
      continue;
    }

    await UserQuest.findOneAndUpdate(
      { userId: uid, productId: pid, questDefinitionId: def._id },
      {
        $setOnInsert: {
          userId: uid,
          productId: pid,
          questDefinitionId: def._id,
          status: 'active',
          progress: evalResult.progress,
          target: evalResult.target,
        },
      },
      { upsert: true }
    );
    assignedIds.add(String(def._id));
    slots -= 1;
  }

  return { newlyCompleted, processWeek: week };
}

export async function getQuestsForUser(
  userId: string | mongoose.Types.ObjectId,
  productId: string | mongoose.Types.ObjectId
) {
  const uid = new mongoose.Types.ObjectId(String(userId));
  const pid = new mongoose.Types.ObjectId(String(productId));

  // Asegurar que haya quests asignados
  await syncUserQuests(uid, pid);

  await QuestDefinition.updateOne(
    {
      productId: pid,
      key: 'cuatro_semanas_activas',
      description: { $ne: ACTIVE_WEEKS_DESCRIPTION },
    },
    { $set: { description: ACTIVE_WEEKS_DESCRIPTION } }
  );

  const userQuests = await UserQuest.find({ userId: uid, productId: pid })
    .sort({ status: 1, updatedAt: -1 })
    .lean();
  const defIds = userQuests.map((q) => q.questDefinitionId);
  const defs = await QuestDefinition.find({ _id: { $in: defIds } }).lean();
  const defById = new Map(defs.map((d) => [String(d._id), d]));

  const active = [];
  const completed = [];
  let nextUnlock = null;
  let justCompleted = null;

  for (const uq of userQuests) {
    const def = defById.get(String(uq.questDefinitionId));
    if (!def) continue;
    const item = {
      id: String(uq._id),
      definitionId: String(def._id),
      key: def.key,
      title: def.title,
      description: def.description,
      kind: def.kind,
      progress: Number(uq.progress) || 0,
      target: Number(uq.target) || 1,
      status: uq.status,
      completedAt: uq.completedAt ? new Date(uq.completedAt).toISOString() : null,
      completionMessage: def.completionMessage || '',
      completionSeen: Boolean(uq.completionSeen),
    };
    if (uq.status === 'active') active.push(item);
    else completed.push(item);
    if (uq.status === 'completed' && !uq.completionSeen && !justCompleted) {
      justCompleted = item;
    }
  }

  // Próximo desafío aún no asignado (para Inicio)
  const processWeek = await resolveProcessWeek(uid, pid);
  const week = processWeek > 0 ? processWeek : 1;
  const assigned = new Set(userQuests.map((q) => String(q.questDefinitionId)));
  const allDefs = await QuestDefinition.find({ productId: pid, active: true })
    .sort({ order: 1 })
    .lean();
  for (const def of allDefs) {
    if (assigned.has(String(def._id))) continue;
    const from = Number(def.availableFrom) || 1;
    const until = Number(def.availableUntil) || 12;
    if (week < from || week > until) continue;
    nextUnlock = {
      key: def.key,
      title: def.title,
      description: def.description,
    };
    break;
  }

  return {
    active: active.slice(0, MAX_ACTIVE),
    completed,
    next: active[0] || nextUnlock,
    justCompleted,
  };
}

/** Marca el mensaje de completado como visto. */
export async function markQuestCompletionSeen(
  userId: string | mongoose.Types.ObjectId,
  userQuestId: string
) {
  await UserQuest.updateOne(
    {
      _id: userQuestId,
      userId: new mongoose.Types.ObjectId(String(userId)),
      status: 'completed',
    },
    { $set: { completionSeen: true } }
  );
}
