'use client';

import CourseContentHub from '../../../../components/PageComponent/Course/CourseContentHub';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../constants/mentorshipCuerpoAutonomoDiscount';

export default function EscuelaCuerpoAutonomoPage() {
  return <CourseContentHub slug={CUERPO_AUTONOMO_COURSE_SLUG} />;
}
