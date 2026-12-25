import assert from 'node:assert/strict';
import test from 'node:test';
import { GameState } from '../client/src/game-state.ts';
import { ACTORS } from '../shared/actor-catalog.ts';
import type { SnapshotEntity } from '../shared/snapshot-codec.ts';

const def = (id: string): number => ACTORS.findIndex(a => a.id === id);
const at = (id: string, x: number): SnapshotEntity => ({ id: 7, def: def(id), x, z: 0, facing: 0, hp: 1, flags: 0, owner: 255, level: 1, rank: 0 }) as unknown as SnapshotEntity;

test('a drake that grows keeps gliding from where it is drawn, and a reused id starts afresh', () => {
  const state = new GameState();
  state.applySnapshot(1, [at('m_drake', 10)]);
  const track = state.tracks.get(7)!;
  track.x = 9.6; track.y = 3;
  state.applySnapshot(2, [at('m_drake2', 10.4)]);
  assert.equal(state.tracks.get(7), track, 'the same body');
  assert.equal(track.prevX, 9.6);
  assert.equal(track.y, 3);
  assert.equal(track.cur.def, def('m_drake2'));

  // A young drake with the id of an old one, or another kind, or one far away, is somebody else.
  for (const next of [at('m_drake', 10.4), at('m_spore', 10.4)]) {
    const was = state.tracks.get(7);
    state.applySnapshot(3, [next]);
    assert.notEqual(state.tracks.get(7), was);
    state.applySnapshot(4, [at('m_drake2', 10.4)]);
  }
  const near = state.tracks.get(7);
  state.applySnapshot(5, [at('m_drake3', 40)]);
  assert.notEqual(state.tracks.get(7), near);
});
