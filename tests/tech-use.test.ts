// Every node of the tech tree explains itself: whom it helps now, or what is missing, in any state of a match.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { techCloses, techGives, techNext, techUse } from '../client/src/ui/tech-use.ts';
import type { BuildingView } from '../shared/protocol.ts';
import { baseJobsOf, newBuild } from '../shared/squad-build.ts';
import { DOCTRINE_TIER, TECH_NODES } from '../shared/tech-catalog.ts';

const house = (kind: string, unit?: string): BuildingView => ({ id: 1, owner: 0, kind, unit, level: 1, side: 0, ...(unit && { build: newBuild(unit) }) }) as unknown as BuildingView;

test('every node says something in an empty town and in a full one', () => {
  for (const n of TECH_NODES) {
    const squads = baseJobsOf(n.faction).map(a => house('squad', a.id));
    const full = [...squads, house('tower'), house('catapult'), house('forge')];
    for (const mine of [[], full]) for (const night of [1, 9]) {
      const use = techUse(n, mine, night);
      assert.ok(use.text.length > 10 && !/undefined|null|\[object/.test(use.text), `${n.id}: ${use.text}`);
    }
    for (const g of techGives(n)) assert.ok(g.name && g.what && !/undefined/.test(g.what), n.id);
  }
});

test('a node for towers asks for a tower, then names it', () => {
  const node = TECH_NODES.find(n => n.mods.some(m => m.stat === 'ballista'))!;
  assert.deepEqual(techUse(node, [], 1).ready, false);
  assert.match(techUse(node, [house('tower')], 1).text, /Tháp canh/);
});

test('what a node opens and closes matches the tree', () => {
  for (const n of TECH_NODES) {
    assert.equal(techNext(n).length === 0, n.tier === DOCTRINE_TIER, n.id);
    assert.equal(techCloses(n).length, n.tier === DOCTRINE_TIER ? 3 : n.rival ? 1 : 0, n.id);
  }
});

test('a combo of two skills is only promised to a squad that knows two', () => {
  const node = TECH_NODES.find(n => n.mods.some(m => m.stat === 'tempo'))!, unit = baseJobsOf(node.faction)[0].id, b = house('squad', unit);
  assert.equal(techUse(node, [b], 1).ready, false);
  b.build!.slots.push({ source: unit, sigils: [] });
  assert.equal(techUse(node, [b], 1).ready, true);
});

test('a doctrine is judged by its gain, not by its price', () => {
  const siege = TECH_NODES.find(n => n.mods[0]?.stat === 'sortieDmg' && n.mods[1]?.stat === 'wallHp')!;
  assert.match(techUse(siege, [], 1).text, /cận chiến/);
});