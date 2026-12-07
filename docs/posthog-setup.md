# PostHog — setup para Mateo (Cuerpo Autónomo)

Analítica de **producto** (no reemplaza `ActivityEvent` / stats del alumno).

## Variables

```
NEXT_PUBLIC_POSTHOG_KEY=phc_...
NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com
```

En local solo corre si la key está definida. El tráfico sale por el proxy `/ingest` (`next.config.js`, región EU).

## Identify

Al loguearse: `userId` interno. Propiedades: `hasCuerpoAutonomo`, `hasMentorship`, `processWeek`, `groupStartDate`. Sin email ni nombre. Al logout: `reset()`.

## Eventos

| Evento | Cuándo |
|---|---|
| `onboarding_viewed` | Pantalla de bienvenida |
| `assessment_started` / `_step_completed` / `_completed` / `_abandoned` | Flujo de evaluación |
| `class_started` / `class_completed` / `class_marked_done` | Player de clase |
| `locked_section_viewed` / `purchase_cta_clicked` | Candados CA |
| `mentoria_cta_clicked` | CTAs de mentoría |
| `weekly_goal_changed` | Meta semanal en Inicio |
| `quest_completed` | Desafío logrado (visto) |

Pageviews: automáticos. Session replay: texto enmascarado, imágenes/videos bloqueados; sin `/cuenta` ni `/evaluacion`.

## Insights a crear en PostHog

1. **Embudo de activación:** signup/login → `assessment_started` → `assessment_completed` → `class_completed` (filtro `hasCuerpoAutonomo = true`).
2. **Retención semanal:** usuarios con `hasCuerpoAutonomo`, retention por semana.
3. **Abandono evaluación:** breakdown de `assessment_abandoned` por `lastStep` / `testId`.
4. **Conversión candados:** funnel `locked_section_viewed` → `purchase_cta_clicked`.
