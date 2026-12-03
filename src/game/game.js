import { LEVELS } from './levels.js';
import { findHint, rotateClockwise, traceFlow } from './pipes.js';
import { mergeProgress, readProgress, recordClear } from './progress.js';

export const HINTS_PER_ATTEMPT = 2;

function startAttempt(level) {
  return {
    masks: level.startingMasks,
    flow: traceFlow(level, level.startingMasks),
    moves: 0,
    hintsLeft: HINTS_PER_ATTEMPT,
    hintIndex: null,
  };
}

export function startGame(progress = readProgress(LEVELS.length)) {
  const levelIndex = progress.unlockedThrough;
  return { progress, levelIndex, attempt: startAttempt(LEVELS[levelIndex]) };
}

export function applyAction(state, action) {
  const { attempt, levelIndex, progress } = state;
  const level = LEVELS[levelIndex];

  switch (action.type) {
    case 'select-level': {
      const next = action.levelIndex;
      if (!Number.isInteger(next) || next < 0 || next > progress.unlockedThrough || next === levelIndex) return state;
      return { ...state, levelIndex: next, attempt: startAttempt(LEVELS[next]) };
    }
    case 'reset':
      return { ...state, attempt: startAttempt(level) };
    case 'hint': {
      if (attempt.flow.won || attempt.hintsLeft === 0 || attempt.hintIndex !== null) return state;
      const hintIndex = findHint(level, attempt.masks);
      if (hintIndex === null) return state;
      return { ...state, attempt: { ...attempt, hintIndex, hintsLeft: attempt.hintsLeft - 1 } };
    }
    case 'rotate': {
      const { cell } = action;
      if (attempt.flow.won || !level.rotatable[cell]) return state;

      const masks = attempt.masks.slice();
      masks[cell] = rotateClockwise(masks[cell]);
      const flow = traceFlow(level, masks);
      const moves = attempt.moves + 1;
      const hintFinished = attempt.hintIndex === cell && masks[cell] === level.solutionMasks[cell];

      return {
        ...state,
        attempt: { ...attempt, masks, flow, moves, hintIndex: hintFinished || flow.won ? null : attempt.hintIndex },
        progress: flow.won ? recordClear(progress, levelIndex, moves) : progress,
      };
    }
    case 'sync-progress': {
      const merged = mergeProgress(progress, action.progress);
      return merged === progress ? state : { ...state, progress: merged };
    }
    default:
      return state;
  }
}
