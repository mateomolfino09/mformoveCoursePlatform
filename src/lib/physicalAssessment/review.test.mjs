import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hideUnreviewedMeasurements,
  reviewStatusOf,
  studentSeesReviewedMeasurement,
} from './review.mjs';

test('el estado de revisión no se mezcla con la evaluación completada', () => {
  assert.equal(reviewStatusOf({ status: 'in_progress' }), '');
  assert.equal(reviewStatusOf({ status: 'completed' }), 'pending');
  assert.equal(reviewStatusOf({ status: 'completed', reviewStatus: 'in_review' }), 'in_review');
  assert.equal(studentSeesReviewedMeasurement({ status: 'completed', reviewStatus: 'pending' }), false);
  assert.equal(studentSeesReviewedMeasurement({ status: 'completed', reviewStatus: 'reviewed' }), true);
});

test('el alumno no ve ángulos hasta que la revisión queda confirmada', () => {
  const tests = [{
    id: 'hombros',
    points: [{
      assessmentId: 'a1',
      photoKey: 'assessment/photos/x.jpg',
      angles: { shoulder_flexion: 120 },
      landmarks: { shoulder_flexion: { points: [{ id: 'wrist', x: 0.2, y: 0.2 }] } },
    }],
  }];
  const pending = hideUnreviewedMeasurements(tests, [{ id: 'a1', status: 'completed', reviewStatus: 'pending' }]);
  assert.equal(pending[0].points[0].angles, null);
  assert.equal(pending[0].points[0].measurementPending, true);
  const reviewed = hideUnreviewedMeasurements(tests, [{ id: 'a1', status: 'completed', reviewStatus: 'reviewed' }]);
  assert.equal(reviewed[0].points[0].angles.shoulder_flexion, 120);
});
