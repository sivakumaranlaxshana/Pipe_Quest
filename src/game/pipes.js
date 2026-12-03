export const PORTS = [
  { bit: 1, opposite: 4, dx: 0, dy: -1, angle: 0, name: 'north', key: 'ArrowUp' },
  { bit: 2, opposite: 8, dx: 1, dy: 0, angle: 90, name: 'east', key: 'ArrowRight' },
  { bit: 4, opposite: 1, dx: 0, dy: 1, angle: 180, name: 'south', key: 'ArrowDown' },
  { bit: 8, opposite: 2, dx: -1, dy: 0, angle: 270, name: 'west', key: 'ArrowLeft' },
];

export const ALL_PORTS = 15;

export function openPorts(mask) {
  return PORTS.filter(({ bit }) => mask & bit);
}

export function rotateClockwise(mask, turns = 1) {
  return ((mask << turns) | (mask >> (4 - turns))) & ALL_PORTS;
}

export function cellName(index, size) {
  return String.fromCharCode(65 + (index % size)) + (Math.floor(index / size) + 1);
}

export function neighbor(index, size, { dx, dy }) {
  const x = (index % size) + dx;
  const y = Math.floor(index / size) + dy;
  return x >= 0 && x < size && y >= 0 && y < size ? y * size + x : -1;
}

export function pieceName(mask) {
  if (mask === ALL_PORTS) return 'four-way junction';
  if (openPorts(mask).length === 3) return 'tee pipe';
  return mask === 5 || mask === 10 ? 'straight pipe' : 'elbow pipe';
}

export function traceFlow(level, masks) {
  const wet = new Set([level.source]);
  const leaks = new Uint8Array(masks.length);
  let leakCount = 0;

  // The set iterator also visits each newly reached cell, once, in flow order.
  for (const index of wet) {
    for (const port of openPorts(masks[index])) {
      const next = neighbor(index, level.size, port);

      if (next !== -1 && (masks[next] & port.opposite)) {
        wet.add(next);
      } else {
        leaks[index] |= port.bit;
        leakCount += 1;
      }
    }
  }

  const reachesFlower = wet.has(level.flower);
  return { wet, leaks, leakCount, reachesFlower, won: reachesFlower && leakCount === 0 };
}

export function findHint(level, masks) {
  return level.solutionRoute.find((index) => masks[index] !== level.solutionMasks[index]) ?? null;
}

export function turnsToSolution(level, masks, index) {
  for (let turns = 0; turns < 4; turns += 1) {
    if (rotateClockwise(masks[index], turns) === level.solutionMasks[index]) return turns;
  }
  return null;
}
