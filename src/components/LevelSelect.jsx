export function LevelSelect({ levels, completedLevels, onSelectLevel }) {
  return (
    <div className="level-select">
      <h1 className="title">Pixel Push 2</h1>
      <p className="subtitle">Push every box onto its target.</p>
      <div className="level-grid">
        {levels.map((level, index) => (
          <button
            key={level.name}
            className={`pixel-button level-card${completedLevels.has(index) ? " level-complete" : ""}`}
            onClick={() => onSelectLevel(index)}
          >
            <span className="level-number">{index + 1}</span>
            <span className="level-name">{level.name}</span>
            {completedLevels.has(index) && <span className="level-check">✓</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
