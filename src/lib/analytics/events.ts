/** Nombres canónicos de eventos de producto (PostHog). */
export const PH = {
  onboardingViewed: 'onboarding_viewed',
  assessmentStarted: 'assessment_started',
  assessmentStepCompleted: 'assessment_step_completed',
  assessmentCompleted: 'assessment_completed',
  assessmentAbandoned: 'assessment_abandoned',
  assessmentPhotoTaken: 'assessment_photo_taken',
  assessmentPhotoSkipped: 'assessment_photo_skipped',
  classStarted: 'class_started',
  classCompleted: 'class_completed',
  classMarkedDone: 'class_marked_done',
  lockedSectionViewed: 'locked_section_viewed',
  purchaseCtaClicked: 'purchase_cta_clicked',
  mentoriaCtaClicked: 'mentoria_cta_clicked',
  weeklyGoalChanged: 'weekly_goal_changed',
  questCompleted: 'quest_completed',
} as const;

export type PostHogEventName = (typeof PH)[keyof typeof PH];
