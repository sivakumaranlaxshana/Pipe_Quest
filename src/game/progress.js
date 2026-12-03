export const PROGRESS_KEY = 'pipequest.progress.v1';

function progressFrom(bestMoves) {
  const firstUnsolved = bestMoves.indexOf(null);
  const unlockedThrough = firstUnsolved === -1 ? bestMoves.length - 1 : firstUnsolved;
  return { bestMoves, unlockedThrough };
}

export function parseProgress(serialized, levelCount) {
  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch {
    saved = null;
  }

  return progressFrom(Array.from({ length: levelCount }, (_, level) => {
    const moves = saved?.bestMoves?.[level];
    return Number.isSafeInteger(moves) && moves > 0 ? moves : null;
  }));
}

export function readProgress(levelCount, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    return parseProgress(target.getItem(PROGRESS_KEY), levelCount);
  } catch {
    return parseProgress(null, levelCount);
  }
}

export function mergeProgress(current, incoming) {
  const bestMoves = current.bestMoves.map((best, level) => {
    const other = incoming.bestMoves[level];
    if (other === null) return best;
    return best === null ? other : Math.min(best, other);
  });
  return bestMoves.every((best, level) => best === current.bestMoves[level])
    ? current
    : progressFrom(bestMoves);
}

export function recordClear(progress, level, moves) {
  const previous = progress.bestMoves[level];
  if (previous !== null && previous <= moves) return progress;

  const bestMoves = progress.bestMoves.slice();
  bestMoves[level] = moves;
  return progressFrom(bestMoves);
}

export function saveProgress(progress, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const serialized = target.getItem(PROGRESS_KEY);
    const merged = mergeProgress(progress, parseProgress(serialized, progress.bestMoves.length));
    const updated = JSON.stringify(merged);
    if (updated !== serialized) target.setItem(PROGRESS_KEY, updated);
    return merged;
  } catch {
    return progress;
  }
}
