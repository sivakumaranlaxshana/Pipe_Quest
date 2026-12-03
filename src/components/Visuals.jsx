export function Icon({ name }) {
  return <span className={'icon icon--' + name} aria-hidden="true" />;
}

export function TerminalEmblem({ type, blooming = false }) {
  if (type === 'source') {
    return (
      <span className="terminal-emblem terminal-emblem--source" aria-hidden="true">
        <span className="terminal-drop" />
      </span>
    );
  }

  return (
    <span className={'terminal-emblem terminal-emblem--flower' + (blooming ? ' is-blooming' : '')} aria-hidden="true">
      <span className="flower-mark">
        {[0, 72, 144, 216, 288].map((angle) => (
          <span key={angle} className="flower-petal" style={{ '--petal-angle': angle + 'deg' }} />
        ))}
        <span className="flower-center" />
      </span>
    </span>
  );
}
