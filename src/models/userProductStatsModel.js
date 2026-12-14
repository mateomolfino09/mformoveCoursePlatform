import mongoose from 'mongoose';

/**
 * Resumen de actividad por alumno y producto.
 * Se recalcula al append de eventos relevantes y con un cron diario de respaldo.
 */
const userProductStatsSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    practiceMinutesTotal: { type: Number, default: 0 },
    practiceMinutesThisWeek: { type: Number, default: 0 },
    /** Días con al menos un evento de práctica esta semana (hora Montevideo). */
    activeDaysThisWeek: { type: Number, default: 0 },
    /** Meta de días por semana que elige el alumno (1–7). */
    weeklyGoalDays: { type: Number, default: 2, min: 1, max: 7 },
    /** Semanas en las que llegó a la meta (acumuladas, nunca se resetean). */
    activeWeeksTotal: { type: Number, default: 0 },
    classesCompleted: { type: Number, default: 0 },
    /**
     * Avance por módulo (0–100). Claves típicas: percibir, ordenar, construir.
     * Ejemplo: { percibir: 40, ordenar: 0, construir: 0 }
     */
    moduleProgress: { type: Map, of: Number, default: () => ({}) },
    livesAttended: { type: Number, default: 0 },
    /** Semana del proceso de 12 semanas desde la evaluación inicial (1–12). */
    processWeek: { type: Number, default: 0 },
    processComplete: { type: Boolean, default: false },
    lastActivityAt: { type: Date, default: null },
    /**
     * Días practicados por semana del proceso (para el calendario de constancia).
     * Clave: "1"…"12" → array de dayKeys YYYY-MM-DD.
     */
    practiceDaysByProcessWeek: { type: Map, of: [String], default: () => ({}) },
    /** Minutos de práctica por dayKey (YYYY-MM-DD) — tonos del calendario. */
    practiceMinutesByDayKey: { type: Map, of: Number, default: () => ({}) },
    /** dayKeys de la semana civil actual (Montevideo) con práctica. */
    activeDayKeysThisWeek: { type: [String], default: () => [] },
    /** Última semana ISO (YYYY-Www en Montevideo) que ya contó para activeWeeksTotal. */
    lastCountedActiveWeekKey: { type: String, default: '' },
  },
  { timestamps: true }
);

userProductStatsSchema.index({ userId: 1, productId: 1 }, { unique: true });
userProductStatsSchema.index({ productId: 1, lastActivityAt: 1 });

const UserProductStats =
  mongoose.models.UserProductStats ||
  mongoose.model('UserProductStats', userProductStatsSchema);

export default UserProductStats;
