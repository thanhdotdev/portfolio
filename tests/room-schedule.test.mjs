import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vietnamClock, activityAt, roomPeriod, roomSceneAt } from '../lib/room-schedule.ts';

test('Vietnam time rolls into the next day without using the machine timezone', () => {
  assert.deepEqual(vietnamClock(new Date('2026-10-22T18:45:00Z')), {hour: 1, minute: 45, minuteOfDay: 105, text: '01:45'});
  assert.equal(vietnamClock(new Date('2026-10-22T00:00:00Z')).text, '07:00');
});
test('every minute has an activity, including exact schedule boundaries', () => {
  for (let minute = 0; minute < 1440; minute++) assert.ok(activityAt(minute));
  for (const [minute, activity] of [[359,'sleep'],[360,'balcony'],[480,'work'],[720,'coffee'],[780,'work'],[1080,'balcony'],[1200,'read'],[1380,'sleep'],[1440,'sleep']]) assert.equal(activityAt(minute).activity, activity);
});
test('lighting follows Vietnamese dawn, day, sunset and night', () => {
  assert.equal(roomPeriod(360), 'dawn');
  assert.equal(roomPeriod(480), 'day');
  assert.equal(roomPeriod(1080), 'sunset');
  assert.equal(roomPeriod(1380), 'night');
});

test('all scene changes use the correct activity and daylight variant', () => {
  for (const [minute, scene] of [[0,'sleep'],[359,'sleep'],[360,'balcony-morning'],[419,'balcony-morning'],[420,'coffee'],[479,'coffee'],[480,'work'],[719,'work'],[720,'coffee'],[779,'coffee'],[780,'work'],[1079,'work'],[1080,'balcony-evening'],[1139,'balcony-evening'],[1140,'dinner'],[1199,'dinner'],[1200,'read'],[1379,'read'],[1380,'sleep'],[1440,'sleep'],[-1,'sleep']]) {
    assert.equal(roomSceneAt(minute), scene, `minute ${minute}`);
  }
});
