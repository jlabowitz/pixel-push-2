const ONE_WAY_CLASS = {
  up: "tile-oneway-up",
  down: "tile-oneway-down",
  left: "tile-oneway-left",
  right: "tile-oneway-right",
};

export function Tile({ isWall, isTarget, isBox, isPlayer, isBoxOnTarget, oneWayDirection }) {
  if (isWall) return <div className="tile tile-wall" />;

  const oneWayClass = oneWayDirection ? ` ${ONE_WAY_CLASS[oneWayDirection]}` : "";

  return (
    <div className={`tile tile-floor${isTarget ? " tile-target" : ""}${oneWayClass}`}>
      {isBox && (
        <div className={`sprite sprite-box${isBoxOnTarget ? " sprite-box-on-target" : ""}`} />
      )}
      {isPlayer && <div className="sprite sprite-player" />}
    </div>
  );
}
