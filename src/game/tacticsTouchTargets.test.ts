import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORMATION_PITCH_COORDS } from '../sim';
import { TOKEN_RADIUS, computeTouchRadii } from './tacticsTouchTargets';

test('alvos de toque da tática crescem sem se sobrepor em nenhuma formação', () => {
  for (const [formation, slots] of Object.entries(FORMATION_PITCH_COORDS)) {
    const radii = computeTouchRadii(slots);
    slots.forEach((a, i) => {
      assert.ok(radii[i] > TOKEN_RADIUS * 1.8, `${formation} vaga ${i}: raio ${radii[i]}`);
      slots.slice(i + 1).forEach((b, offset) => {
        const j = i + 1 + offset;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        assert.ok(radii[i] + radii[j] <= distance + 1e-9, `${formation}: vagas ${i} e ${j}`);
      });
    });
  }
});
