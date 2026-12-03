import { useEffect, useReducer, useRef } from 'react';
import { Board } from './components/Board.jsx';
import { Icon } from './components/Visuals.jsx';
import { applyAction, startGame } from './game/game.js';
import { LEVELS } from './game/levels.js';
import { ALL_PORTS, cellName, turnsToSolution } from './game/pipes.js';
import { parseProgress, PROGRESS_KEY, saveProgress } from './game/progress.js';

const turnWords = ['', 'once', 'twice', 'three times'];
const formatNumber = (value) => String(value).padStart(2, '0');

function Header({ bestMoves }) {
  const cleared = bestMoves.filter((score) => score !== null).length;

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="wordmark">
          <span className="wordmark-symbol"><Icon name="brand" /></span>
          <span>PipeQuest</span>
        </div>
        <div className="garden-progress">
          <span><strong>{cleared} / {LEVELS.length}</strong> levels cleared</span>
          <div
            className="progress-segments"
            role="progressbar"
            aria-label="Levels cleared"
            aria-valuemin={0}
            aria-valuemax={LEVELS.length}
            aria-valuenow={cleared}
          >
            {bestMoves.map((score, index) => <i key={index} className={score === null ? '' : 'is-cleared'} />)}
          </div>
        </div>
      </div>
    </header>
  );
}

function RunControls({ level, attempt, best, onHint, onReset, onNext }) {
  const { flow, moves, hintIndex, hintsLeft, masks } = attempt;
  const lastLevel = level.number === LEVELS.length;
  const canContinue = flow.won && !lastLevel;
  const hintTurns = hintIndex === null ? null : turnsToSolution(level, masks, hintIndex);

  return (
    <section className="panel run-panel" aria-labelledby="run-heading">
      <h2 id="run-heading">Current run</h2>
      <dl className="run-stats">
        <div className="run-stat">
          <dt>Moves</dt>
          <dd>{moves}</dd>
        </div>
        <div className="run-stat">
          <dt>Best</dt>
          <dd aria-label={best === null ? 'No record yet' : undefined}>{best ?? '—'}</dd>
        </div>
      </dl>
      <div className="run-actions">
        <button
          type="button"
          className="action-button action-button--hint"
          disabled={hintsLeft === 0 || hintIndex !== null || flow.won}
          onClick={onHint}
        >
          <Icon name="hint" />
          <span>Hint</span>
          <span className="hint-count">{hintsLeft} left</span>
        </button>
        <button type="button" className="action-button action-button--reset" onClick={onReset}>
          <Icon name="reset" />
          Reset
        </button>
      </div>
      {hintIndex !== null && (
        <p className="hint-message" role="status">
          Turn <strong>{cellName(hintIndex, level.size)}</strong> clockwise {turnWords[hintTurns]}.
        </p>
      )}
      {flow.won && (
        <div className="win-message" role="status">
          <span className="win-mark"><Icon name="check" /></span>
          <div>
            <strong>{lastLevel ? 'Garden complete!' : 'Level cleared!'}</strong>
            <p>{lastLevel ? 'You watered all eight flowers.' : 'Level ' + formatNumber(level.number + 1) + ' is unlocked.'}</p>
          </div>
        </div>
      )}
      <button type="button" className="action-button action-button--next" disabled={!canContinue} onClick={onNext}>
        {flow.won && lastLevel ? 'All Levels Cleared' : 'Next Level'}
        {!canContinue && <Icon name={flow.won ? 'check' : 'lock'} />}
      </button>
    </section>
  );
}

function LevelPicker({ levelIndex, progress, onSelect }) {
  return (
    <nav className="panel level-panel" aria-labelledby="levels-heading">
      <h2 id="levels-heading">Levels</h2>
      <div className="level-buttons">
        {LEVELS.map((level, index) => {
          const current = index === levelIndex;
          const locked = index > progress.unlockedThrough;
          const cleared = progress.bestMoves[index] !== null;
          const state = locked ? ', locked' : cleared ? ', cleared' : '';

          return (
            <button
              key={level.number}
              type="button"
              className="level-button"
              disabled={locked}
              aria-current={current ? 'step' : undefined}
              aria-label={'Level ' + level.number + ', ' + level.name + state}
              onClick={() => onSelect(index)}
            >
              <span>{formatNumber(level.number)}</span>
              {locked && <Icon name="lock" />}
              {cleared && <Icon name="check" />}
            </button>
          );
        })}
      </div>
      <p>Clear each level to unlock the next.</p>
    </nav>
  );
}

function ControlsGuide({ hasJunctions }) {
  return (
    <section className="guide-panel" aria-labelledby="guide-heading">
      <span className="guide-mark"><Icon name="keyboard" /></span>
      <div>
        <h2 id="guide-heading">Controls</h2>
        <p>Click or tap a pipe to turn it 90° clockwise.</p>
        <p id="keyboard-guide">Use arrow keys to move, then <kbd>Enter</kbd> or <kbd>Space</kbd> to turn.</p>
        {hasJunctions && <p>Four-way junctions are fixed.</p>}
      </div>
    </section>
  );
}

export default function App() {
  const [{ levelIndex, progress, attempt }, dispatch] = useReducer(applyAction, undefined, () => startGame());
  const level = LEVELS[levelIndex];
  const titleRef = useRef(null);
  const shouldFocusTitle = useRef(false);

  useEffect(() => {
    const saved = saveProgress(progress);
    if (saved !== progress) dispatch({ type: 'sync-progress', progress: saved });
  }, [progress]);

  useEffect(() => {
    function syncProgress(event) {
      if (event.key === PROGRESS_KEY && event.newValue !== null) {
        dispatch({ type: 'sync-progress', progress: parseProgress(event.newValue, LEVELS.length) });
      }
    }
    window.addEventListener('storage', syncProgress);
    return () => window.removeEventListener('storage', syncProgress);
  }, []);

  useEffect(() => {
    if (!shouldFocusTitle.current) return;
    shouldFocusTitle.current = false;
    titleRef.current?.focus();
  }, [levelIndex]);

  function selectLevel(next) {
    if (next === levelIndex || next > progress.unlockedThrough) return;
    shouldFocusTitle.current = true;
    dispatch({ type: 'select-level', levelIndex: next });
  }

  return (
    <>
      <Header bestMoves={progress.bestMoves} />
      <main className="game-shell">
        <div className="level-intro">
          <div className="level-meta">
            <p>Level {formatNumber(level.number)} <span>/ {formatNumber(LEVELS.length)}</span></p>
            <span className="difficulty-tag">{level.difficulty}</span>
          </div>
          <h1 ref={titleRef} tabIndex={-1}>{level.name}</h1>
          <p>Connect the water source to the flower and seal every leak.</p>
        </div>

        <div className="game-layout">
          <Board key={level.number} level={level} attempt={attempt} onRotate={(cell) => dispatch({ type: 'rotate', cell })} />
          <aside className="sidebar" aria-label="Game controls">
            <RunControls
              level={level}
              attempt={attempt}
              best={progress.bestMoves[levelIndex]}
              onHint={() => dispatch({ type: 'hint' })}
              onReset={() => dispatch({ type: 'reset' })}
              onNext={() => selectLevel(levelIndex + 1)}
            />
            <LevelPicker levelIndex={levelIndex} progress={progress} onSelect={selectLevel} />
            <ControlsGuide hasJunctions={level.startingMasks.includes(ALL_PORTS)} />
          </aside>
        </div>
      </main>
    </>
  );
}
