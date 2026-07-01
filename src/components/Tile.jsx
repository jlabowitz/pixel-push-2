export function Tile({ isWall, isTarget, isBox, isPlayer, isBoxOnTarget }) {
  if (isWall) return <div className="tile tile-wall" />;

  return (
    <div className={`tile tile-floor${isTarget ? " tile-target" : ""}`}>
      {isBox && (
        <div className={`sprite sprite-box${isBoxOnTarget ? " sprite-box-on-target" : ""}`} />
      )}
      {isPlayer && <div className="sprite sprite-player" />}
    </div>
  );
}
