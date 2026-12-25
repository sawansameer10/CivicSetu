import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTokenSimilarity,
  classifyComplaintRuleBased,
  computeAreaPerformanceIndex,
  computeResolutionHours,
  generateTrackingId,
  getMarkerColor,
  isValidStatusTransition,
  parseReverseGeocodeAddress,
} from './civicLogic';

test('generateTrackingId pads sequence cleanly', () => {
  assert.equal(generateTrackingId(2026, 7), 'CS-2026-0007');
  assert.equal(generateTrackingId(2026, 1024), 'CS-2026-1024');
});

test('isValidStatusTransition enforces lifecycle order and rejection rules', () => {
  assert.equal(isValidStatusTransition('Submitted', 'Under Review'), true);
  assert.equal(isValidStatusTransition('Submitted', 'Assigned'), true);
  assert.equal(isValidStatusTransition('Resolved', 'Rejected'), false);
  assert.equal(isValidStatusTransition('Submitted', 'Rejected'), true);
  assert.equal(isValidStatusTransition('Rejected', 'Under Review'), true);
  assert.equal(isValidStatusTransition('Resolved', 'In Progress'), true);
  assert.equal(isValidStatusTransition('In Progress', 'Submitted'), false);
});

test('classifyComplaintRuleBased identifies category, department, priority, and spam', () => {
  const pothole = classifyComplaintRuleBased(
    'Deep pothole on main road near school',
    'Urgent crater in asphalt causing accidents near primary school gate.'
  );
  assert.equal(pothole.suggestedCategory, 'Road Damage / Potholes');
  assert.equal(pothole.suggestedDepartment, 'Roads and Infrastructure');
  assert.equal(pothole.suggestedPriority, 'Urgent');
  assert.equal(pothole.spamLikelihood, 'low');

  const spam = classifyComplaintRuleBased(
    'Buy now free money click here',
    'Best casino promo whatsapp +919999999999'
  );
  assert.equal(spam.spamLikelihood, 'high');
});

test('classifyComplaintRuleBased flags likely duplicate reports', () => {
  const dup = classifyComplaintRuleBased(
    'Deep pothole near Indiranagar metro junction',
    'Wide asphalt pothole near metro bus stop curb on 100ft road.',
    [
      {
        complaintId: 'CS-2026-1001',
        title: 'Deep pothole near Indiranagar 100ft Road junction',
        description: 'A wide asphalt pothole near the bus stop curb on 100ft Road.',
        area: 'Indiranagar',
        status: 'In Progress',
      },
    ],
    'Indiranagar'
  );
  assert.equal(dup.duplicateWarning, true);
  assert.ok(dup.duplicateCandidateIds.includes('CS-2026-1001'));
});

test('calculateTokenSimilarity returns high score for matching text', () => {
  const high = calculateTokenSimilarity('Water pipe leak on main road', 'Water pipe leak near main road');
  const low = calculateTokenSimilarity('Streetlight bulb out', 'Garbage overflowing bin');
  assert.ok(high > 0.6);
  assert.equal(low, 0);
});

test('computeAreaPerformanceIndex computes weighted score and grade accurately', () => {
  const highArea = computeAreaPerformanceIndex({
    area: 'HSR Layout',
    totalComplaints: 10,
    resolvedComplaints: 10,
    avgResolutionHours: 12,
    avgRating: 5,
    ratingCount: 4,
  });
  assert.equal(highArea.resolutionRate, 100);
  assert.equal(highArea.speedScore, 100);
  assert.equal(highArea.feedbackScore, 100);
  assert.equal(highArea.performanceIndex, 100);
  assert.equal(highArea.grade, 'A');

  const zeroArea = computeAreaPerformanceIndex({
    area: 'New Ward',
    totalComplaints: 0,
    resolvedComplaints: 0,
    avgResolutionHours: 0,
    avgRating: 0,
    ratingCount: 0,
  });
  assert.equal(zeroArea.performanceIndex, 0);
});

test('computeResolutionHours calculates elapsed hours safely', () => {
  const hrs = computeResolutionHours('2026-01-01T00:00:00.000Z', '2026-01-02T12:00:00.000Z');
  assert.equal(hrs, 36);
  assert.equal(computeResolutionHours('2026-01-01T00:00:00.000Z', null), 0);
});

test('getMarkerColor maps status and priority cleanly', () => {
  assert.equal(getMarkerColor({ status: 'Resolved', priority: 'Urgent' }), '#21976B');
  assert.equal(getMarkerColor({ status: 'Submitted', priority: 'Urgent' }), '#DC5353');
  assert.equal(getMarkerColor({ status: 'In Progress', priority: 'High' }), '#2563EB');
  assert.equal(getMarkerColor({ status: 'Submitted', priority: 'Medium' }), '#F2A93B');
});

test('parseReverseGeocodeAddress extracts dynamic city wards without leaking Bhopal wards', () => {
  const sasaram = parseReverseGeocodeAddress({
    address: {
      road: 'Station Road',
      neighbourhood: 'Gaurakshani',
      town: 'Sasaram',
      state_district: 'Rohtas',
      state: 'Bihar',
    },
  });
  assert.equal(sasaram.city, 'Sasaram');
  assert.equal(sasaram.state, 'Bihar');
  assert.equal(sasaram.ward, 'Gaurakshani');
  assert.ok(sasaram.suggestions.includes('Civil Lines'));
  assert.equal(sasaram.suggestions.includes('MP Nagar'), false);
  assert.equal(sasaram.displayAddress, 'Station Road, Gaurakshani, Sasaram, Rohtas, Bihar');

  const bhopalReal = parseReverseGeocodeAddress({
    address: {
      residential: 'Maharana Pratap Nagar',
      city_district: 'Bhopal',
      city: 'Bhopal',
      state_district: 'Bhopal',
      state: 'Madhya Pradesh',
    },
  });
  assert.equal(bhopalReal.ward, 'Maharana Pratap Nagar');
  assert.equal(bhopalReal.displayAddress, 'Maharana Pratap Nagar, Bhopal, Madhya Pradesh');

  const otherCity = parseReverseGeocodeAddress({
    address: {
      suburb: 'Civil Lines',
      city: 'Jaipur',
      state: 'Rajasthan',
    },
  });
  assert.equal(otherCity.city, 'Jaipur');
  assert.equal(otherCity.ward, 'Civil Lines');
  assert.equal(otherCity.suggestions.includes('MP Nagar'), false);
  assert.equal(otherCity.suggestions.includes('Gaurakshani'), false);
});

