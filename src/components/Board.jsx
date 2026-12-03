import { useEffect, useRef, useState } from 'react';
import { ALL_PORTS, PORTS, cellName, neighbor, openPorts, pieceName } from '../game/pipes.js';
import { Icon, TerminalEmblem } from './Visuals.jsx';

function PipeDrawing({ mask, joined, leaking }) {
  const ports = openPorts(mask);

  return (
    <span className="pipe-drawing" aria-hidden="true">
      {['rim', 'channel'].map((layer) => (
        <span key={layer} className={'pipe-layer pipe-layer--' + layer}>
          <span className="pipe-hub" />
          {ports.map((port) => (
            <span
              key={port.bit}
              className={'pipe-arm' + (joined & port.bit ? ' is-joined' : '')}
              style={{ '--port-angle': port.angle + 'deg' }}
            />
          ))}
        </span>
      ))}
      {ports.filter((port) => !(joined & port.bit)).map((port) => (
        <span
          key={port.bit}
          className={'pipe-mouth' + (leaking & port.bit ? ' is-leaking' : '')}
          style={{ '--port-angle': port.angle + 'deg' }}
        />
      ))}
    </span>
  );
}

function Tile({ level, attempt, index, tabStop, tileRef, onFocus, onKeyDown, onRotate }) {
  const { masks, flow, hintIndex } = attempt;
  const mask = masks[index];
  const wet = flow.wet.has(index);
  const leaking = flow.leaks[index];
  const terminal = index === level.source ? 'source' : index === level.flower ? 'flower' : null;
  const fixed = !level.rotatable[index];
  const directions = openPorts(mask);
  const joined = directions.reduce((mask, port) => {
    const next = neighbor(index, level.size, port);
    return next !== -1 && (masks[next] & port.opposite) ? mask | port.bit : mask;
  }, 0);
  const coordinate = cellName(index, level.size);
  const name = terminal === 'source' ? 'water source' : terminal === 'flower' ? 'flower' : pieceName(mask);
  const description = [
    coordinate,
    name,
    'open ' + directions.map(({ name }) => name).join(', '),
    fixed && 'fixed',
    wet && 'water flowing',
    leaking && 'leaking',
    hintIndex === index && 'hinted pipe',
  ].filter(Boolean).join(', ');
  const className = [
    'tile',
    terminal && 'tile--' + terminal,
    mask === ALL_PORTS && 'tile--junction',
    wet && 'is-wet',
    hintIndex === index && 'is-hinted',
  ].filter(Boolean).join(' ');
  const art = (
    <>
      <PipeDrawing mask={mask} joined={joined} leaking={leaking} />
      {terminal && <TerminalEmblem type={terminal} blooming={terminal === 'flower' && flow.won} />}
    </>
  );

  if (fixed) {
    return <span className={className} role="img" aria-label={description} data-cell={coordinate}>{art}</span>;
  }

  return (
    <button
      ref={tileRef}
      type="button"
      className={className}
      data-cell={coordinate}
      aria-label={description}
      aria-disabled={flow.won || undefined}
      tabIndex={tabStop ? 0 : -1}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onClick={onRotate}
    >
      {art}
    </button>
  );
}

function flowStatus({ won, reachesFlower, leakCount }) {
  if (won) return { style: 'success', label: 'Flower watered' };
  if (reachesFlower) return { style: 'leak', label: 'Seal the remaining leaks' };
  if (leakCount) return { style: 'leak', label: 'Leak detected' };
  return { style: 'idle', label: 'Flower still dry' };
}

export function Board({ level, attempt, onRotate }) {
  const [tabStop, setTabStop] = useState(() => level.rotatable.indexOf(true));
  const tileRefs = useRef([]);
  const { hintIndex } = attempt;
  const status = flowStatus(attempt.flow);
  const coordinates = Array.from({ length: level.size }, (_, index) => index);

  useEffect(() => {
    if (hintIndex !== null) tileRefs.current[hintIndex]?.focus();
  }, [hintIndex]);

  function moveFocus(event, index) {
    const port = PORTS.find(({ key }) => key === event.key);
    if (!port || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();

    let next = neighbor(index, level.size, port);
    while (next !== -1 && !level.rotatable[next]) next = neighbor(next, level.size, port);
    if (next !== -1) tileRefs.current[next]?.focus();
  }

  return (
    <section className="panel board-panel" aria-labelledby="board-heading">
      <div className="board-header">
        <div className="board-heading">
          <span className="board-heading-mark"><Icon name="grid" /></span>
          <h2 id="board-heading">Pipe grid</h2>
          <span className="board-size" aria-label={level.size + ' by ' + level.size}>
            {level.size} × {level.size}
          </span>
        </div>
        <p className={'flow-status flow-status--' + status.style} role="status">
          <Icon name={status.style === 'success' ? 'check' : status.style === 'leak' ? 'leak' : 'drop'} />
          {status.label}
        </p>
      </div>
      <div className="board-stage">
        <div className="board-map" style={{ '--columns': level.size }}>
          <div className="column-labels" aria-hidden="true">
            {coordinates.map((index) => <span key={index}>{String.fromCharCode(65 + index)}</span>)}
          </div>
          <div className="row-labels" aria-hidden="true">
            {coordinates.map((index) => <span key={index}>{index + 1}</span>)}
          </div>
          <div className="pipe-grid" role="group" aria-label="Pipe tiles" aria-describedby="keyboard-guide">
            {attempt.masks.map((_, index) => (
              <Tile
                key={index}
                level={level}
                attempt={attempt}
                index={index}
                tabStop={tabStop === index}
                tileRef={(node) => { tileRefs.current[index] = node; }}
                onFocus={() => setTabStop(index)}
                onKeyDown={(event) => moveFocus(event, index)}
                onRotate={() => onRotate(index)}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="board-legend" aria-label="Pipe grid legend">
        <span><span className="legend-emblem"><TerminalEmblem type="source" /></span>Source</span>
        <span><span className="legend-emblem"><TerminalEmblem type="flower" /></span>Flower</span>
        <span><i className="legend-flow" aria-hidden="true" />Water flowing</span>
        <span><i className="legend-leak" aria-hidden="true" />Leak</span>
      </div>
    </section>
  );
}
