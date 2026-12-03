import { ALL_PORTS, PORTS, neighbor, openPorts, rotateClockwise, traceFlow } from './pipes.js';

const MASKS = {
  '│': 5, '─': 10, '┌': 6, '┐': 12, '└': 3, '┘': 9,
  '├': 7, '┤': 13, '┬': 14, '┴': 11, '┼': 15,
};

// Each path lists corner coordinates, including the endpoints. Segments that
// meet add their openings together. The filler supplies the remaining pieces.
const DESIGNS = [
  {
    name: 'First Bloom',
    difficulty: 'Beginner',
    paths: [['A3', 'B3', 'B2', 'D2', 'D4', 'E4']],
    filler: ['┘─┌│┐', '│└┐┘─', '─┐└│┘', '┐│┌└│', '┌┘─┐└'],
    scramble: ['10321', '01120', '20301', '13230', '21301'],
  },
  {
    name: 'Across the Beds',
    difficulty: 'Beginner',
    paths: [['A1', 'C1', 'C2', 'B2', 'B4', 'D4', 'D3', 'E3', 'E5']],
    filler: ['┘┐└─┌', '┌│┘┐└', '│─┐└│', '┐┌└─┘', '└│┘┌─'],
    scramble: ['00130', '31120', '10312', '23131', '12020'],
  },
  {
    name: 'Garden Loop',
    difficulty: 'Beginner',
    paths: [['A3', 'E3'], ['B3', 'B1', 'D1', 'D3']],
    filler: ['│┐─┘┌', '┘│└┐─', '─┐└┌┘', '┌─┘│└', '└┘│┌─'],
    scramble: ['12320', '01310', '02010', '21031', '10321'],
  },
  {
    name: 'Switchback',
    difficulty: 'Intermediate',
    paths: [['A1', 'D1', 'D2', 'B2', 'B4', 'E4', 'E2', 'F2', 'F6']],
    filler: ['┐─│┌┴└', '└┘┐─┘┌', '┌│┤└─┐', '─┐┌┘└│', '│└─┐┌┘', '┘┌─┬│└'],
    scramble: ['001231', '131102', '313213', '032131', '211321', '123010'],
  },
  {
    name: 'The Crossroads',
    difficulty: 'Intermediate',
    paths: [['A3', 'F3'], ['B3', 'B1', 'D1', 'D5', 'E5', 'E3']],
    filler: ['┘┐─┌│└', '┌│┤┘┴┐', '─┐└┼┘│', '┐┘┌│└─', '└─┬┘┌┐', '│┌┘─┐└'],
    scramble: ['232131', '113011', '000010', '231310', '123123', '310221'],
  },
  {
    name: 'Rain Garden',
    difficulty: 'Intermediate',
    paths: [
      ['F1', 'D1', 'D3', 'C3', 'C5', 'A5', 'A6'],
      ['D2', 'F2', 'F4', 'C4'],
      ['C3', 'A3', 'A4', 'B4', 'B5'],
    ],
    filler: ['┌└┤┘─┐', '┘─│┐┌└', '┐─┴└│┌', '└┘┤─┌┐', '┌┴┘│─└', '┘│┌┐└─'],
    scramble: ['231100', '103233', '231012', '321101', '132130', '021210'],
  },
  {
    name: 'Twin Loops',
    difficulty: 'Advanced',
    paths: [
      ['A4', 'F4', 'F2', 'G2'],
      ['B4', 'B2', 'C2', 'C1', 'E1', 'E3', 'D3', 'D4'],
      ['D4', 'D6', 'C6', 'C7', 'F7', 'F4'],
    ],
    filler: ['┌┴┐─└┌│', '┘┐┌└│─┘', '┐└┬┘┌│┤', '─┐└┼┘┌│', '└─│┘┐┬┌', '┌┘┐└─│┘', '│└┌─┘┐┴'],
    scramble: ['2311321', '1302110', '2132311', '0100323', '3321210', '0112331', '1213012'],
  },
  {
    name: 'Full Bloom',
    difficulty: 'Advanced',
    paths: [
      ['G1', 'E1', 'E3', 'B3', 'B5', 'D5', 'D7', 'A7'],
      ['E2', 'G2', 'G5', 'D5'],
      ['C3', 'C1', 'A1', 'A6', 'D6'],
      ['B4', 'F4', 'F6', 'D6'],
    ],
    filler: ['┐─┌┴└│┘', '┌┘│┐┤─└', '│┐┬─┘┌│', '┐┤─┘│┌└', '└┌─┴─┼┘', '└─┐┼─┘│', '┘─│└┬┌┐'],
    scramble: ['2313320', '3021231', '2132313', '1213102', '2321231', '3230112', '0132021'],
  },
];

function coordinateIndex(coordinate, size) {
  const column = coordinate.charCodeAt(0) - 65;
  const row = Number(coordinate.slice(1)) - 1;
  if (!Number.isInteger(row) || row < 0 || row >= size || column < 0 || column >= size) {
    throw new Error('Invalid level coordinate ' + coordinate);
  }
  return row * size + column;
}

function markPath(masks, coordinates, size) {
  const cells = coordinates.map((coordinate) => coordinateIndex(coordinate, size));

  for (let segment = 1; segment < cells.length; segment += 1) {
    let current = cells[segment - 1];
    const end = cells[segment];
    const dx = Math.sign((end % size) - (current % size));
    const dy = Math.sign(Math.floor(end / size) - Math.floor(current / size));
    const port = PORTS.find((direction) => direction.dx === dx && direction.dy === dy);
    if (!port) throw new Error('Each path segment must run between two cells in one row or column.');

    while (current !== end) {
      const next = neighbor(current, size, port);
      masks[current] |= port.bit;
      masks[next] |= port.opposite;
      current = next;
    }
  }
}

function compileLevel({ name, difficulty, paths, filler, scramble }, index) {
  const size = filler.length;
  const dryTiles = filler.flatMap((row) => Array.from(row, (glyph) => MASKS[glyph]));
  const turns = scramble.flatMap((row) => Array.from(row, Number));

  if (
    filler.some((row) => row.length !== size) ||
    scramble.length !== size ||
    scramble.some((row) => !/^[0-3]+$/.test(row) || row.length !== size) ||
    dryTiles.some((mask) => !mask)
  ) {
    throw new Error('Invalid filler or scramble for ' + name);
  }

  const pathMasks = new Array(size * size).fill(0);
  for (const path of paths) markPath(pathMasks, path, size);

  const source = coordinateIndex(paths[0][0], size);
  const flower = coordinateIndex(paths[0].at(-1), size);
  const solutionMasks = pathMasks.map((mask, cell) => mask || dryTiles[cell]);
  const rotatable = solutionMasks.map((mask, cell) => cell !== source && cell !== flower && mask !== ALL_PORTS);
  const startingMasks = solutionMasks.map((mask, cell) => rotatable[cell] ? rotateClockwise(mask, turns[cell]) : mask);
  const level = { number: index + 1, name, difficulty, size, source, flower, solutionMasks, startingMasks, rotatable };
  const solution = traceFlow(level, solutionMasks);

  if (!solution.won || source === flower || [source, flower].some((cell) => openPorts(solutionMasks[cell]).length !== 1)) {
    throw new Error('Invalid solution for ' + name);
  }

  return { ...level, solutionRoute: Array.from(solution.wet).filter((cell) => rotatable[cell]) };
}

export const LEVELS = DESIGNS.map(compileLevel);
