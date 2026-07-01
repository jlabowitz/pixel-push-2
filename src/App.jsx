import { useState } from "react";
import { levels } from "./levels";
import { LevelSelect } from "./components/LevelSelect";
import { Game } from "./components/Game";

function App() {
  const [currentLevel, setCurrentLevel] = useState(null);
  const [completedLevels, setCompletedLevels] = useState(new Set());

  function handleSelectLevel(index) {
    setCurrentLevel(index);
  }

  function handleComplete() {
    setCompletedLevels((prev) => new Set(prev).add(currentLevel));
  }

  function handleNextLevel() {
    setCurrentLevel((i) => i + 1);
  }

  function handleBack() {
    setCurrentLevel(null);
  }

  if (currentLevel === null) {
    return (
      <LevelSelect
        levels={levels}
        completedLevels={completedLevels}
        onSelectLevel={handleSelectLevel}
      />
    );
  }

  return (
    <Game
      key={currentLevel}
      level={levels[currentLevel]}
      hasNextLevel={currentLevel < levels.length - 1}
      onComplete={handleComplete}
      onNextLevel={handleNextLevel}
      onBack={handleBack}
    />
  );
}

export default App;
