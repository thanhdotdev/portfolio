import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { roomScenes, roomPreviewOrder } from '../lib/room-scenes.ts';
import { roomSceneAt } from '../lib/room-schedule.ts';

test('every scheduled scene has both real clear and rainy image files', () => {
  for (let minute = 0; minute < 1440; minute++) assert.ok(roomScenes[roomSceneAt(minute)]);
  assert.equal(new Set(roomPreviewOrder).size, 7);
  for (const key of roomPreviewOrder) {
    for (const src of [roomScenes[key].image, roomScenes[key].rainImage]) {
      assert.ok(statSync(new URL('../public' + src, import.meta.url)).size > 0, src);
    }
    assert.notEqual(roomScenes[key].image, roomScenes[key].rainImage);
  }
});
