import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, HINTS_PER_ATTEMPT, startGame } from '../src/game/game.js';
import { LEVELS } from '../src/game/levels.js';
import { findHint, rotateClockwise, traceFlow, turnsToSolution } from '../src/game/pipes.js';
import { parseProgress, PROGRESS_KEY, readProgress, recordClear, saveProgress } from '../src/game/progress.js';

for (const level of LEVELS) {
  test('level ' + level.number + ' starts unsolved and has a reachable, sealed solution', () => {
    assert.equal(traceFlow(level, level.startingMasks).won, false);
    assert.equal(traceFlow(level, level.solutionMasks).won, true);

    const masks = level.startingMasks.slice();
    for (let index = findHint(level, masks); index !== null; index = findHint(level, masks)) {
      const turns = turnsToSolution(level, masks, index);
      assert.ok(turns > 0 && turns < 4);
      masks[index] = rotateClockwise(masks[index], turns);
    }

    const flow = traceFlow(level, masks);
    assert.equal(flow.won, true);
    assert.equal(flow.leakCount, 0);
  });
}

test('water can reach the flower while a separate pressurized branch leaks', () => {
  const level = LEVELS[4];
  const masks = level.solutionMasks.slice();
  const upperBranch = level.size + 1;
  masks[upperBranch] = rotateClockwise(masks[upperBranch]);

  const flow = traceFlow(level, masks);
  assert.equal(flow.reachesFlower, true);
  assert.ok(flow.leakCount > 0);
  assert.equal(flow.won, false);
});

test('flow requires matching ports and cannot wrap into the next row', () => {
  const level = { size: 2, source: 1, flower: 2 };
  const flow = traceFlow(level, [5, 2, 8, 5]);
  assert.deepEqual(Array.from(flow.wet), [1]);
  assert.deepEqual(Array.from(flow.leaks), [0, 2, 0, 0]);

  const mismatched = traceFlow({ size: 2, source: 0, flower: 1 }, [2, 1, 5, 5]);
  assert.equal(mismatched.reachesFlower, false);
  assert.equal(mismatched.leaks[0], 2);
});

function freshGame() {
  return startGame(parseProgress(null, LEVELS.length));
}

function followSolution(state) {
  const level = LEVELS[state.levelIndex];
  for (const cell of level.solutionRoute) {
    const turns = turnsToSolution(level, state.attempt.masks, cell);
    for (let turn = 0; turn < turns; turn += 1) {
      state = applyAction(state, { type: 'rotate', cell });
    }
  }
  return state;
}

test('solving unlocks the next level, freezes the run and retains its record after reset', () => {
  const initial = freshGame();
  assert.equal(applyAction(initial, { type: 'select-level', levelIndex: 1 }), initial);
  assert.equal(applyAction(initial, { type: 'rotate', cell: LEVELS[0].source }), initial);

  const cleared = followSolution(initial);
  assert.equal(cleared.attempt.flow.won, true);
  assert.equal(cleared.progress.unlockedThrough, 1);
  assert.equal(cleared.progress.bestMoves[0], cleared.attempt.moves);
  assert.equal(applyAction(cleared, { type: 'rotate', cell: 0 }), cleared);

  const reset = applyAction(cleared, { type: 'reset' });
  assert.equal(reset.attempt.moves, 0);
  assert.equal(reset.attempt.flow.won, false);
  assert.equal(reset.progress, cleared.progress);
  assert.equal(applyAction(reset, { type: 'select-level', levelIndex: 1 }).levelIndex, 1);
});

test('hints highlight one useful tile at a time and respect the two-hint budget', () => {
  const level = LEVELS[0];
  let state = freshGame();

  for (let hint = 0; hint < HINTS_PER_ATTEMPT; hint += 1) {
    state = applyAction(state, { type: 'hint' });
    const { hintIndex, hintsLeft, masks } = state.attempt;
    assert.equal(level.rotatable[hintIndex], true);
    assert.equal(hintsLeft, HINTS_PER_ATTEMPT - hint - 1);
    assert.equal(applyAction(state, { type: 'hint' }), state);

    const turns = turnsToSolution(level, masks, hintIndex);
    for (let turn = 0; turn < turns; turn += 1) {
      state = applyAction(state, { type: 'rotate', cell: hintIndex });
    }
    assert.equal(state.attempt.hintIndex, null);
  }

  assert.equal(applyAction(state, { type: 'hint' }), state);
  assert.equal(applyAction(state, { type: 'reset' }).attempt.hintsLeft, HINTS_PER_ATTEMPT);
});

test('progress persists unlocks and the lowest move count and tolerates invalid storage', () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  const blank = readProgress(LEVELS.length, storage);
  const cleared = recordClear(blank, 0, 9);
  assert.equal(recordClear(cleared, 0, 11), cleared);
  assert.equal(saveProgress(cleared, storage), cleared);
  assert.equal(JSON.parse(memory.get(PROGRESS_KEY)).unlockedThrough, 1);

  const improved = recordClear(cleared, 0, 7);
  saveProgress(improved, storage);
  assert.deepEqual(saveProgress(cleared, storage), improved);
  assert.deepEqual(readProgress(LEVELS.length, storage), improved);

  memory.set(PROGRESS_KEY, 'invalid');
  assert.deepEqual(readProgress(LEVELS.length, storage), blank);
  assert.equal(saveProgress(improved, { getItem() { throw new Error('blocked'); } }), improved);
});
