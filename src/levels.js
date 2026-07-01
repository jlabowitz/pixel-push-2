// Sokoban level notation:
// '#' wall, ' ' floor, '.' target, '$' box, '*' box on target,
// '@' player, '+' player on target
export const levels = [
  {
    name: "Warm-Up",
    grid: [
      "#####",
      "#@$.#",
      "#####",
    ],
  },
  {
    name: "Turnaround",
    grid: [
      "#######",
      "#  .  #",
      "#  $  #",
      "#  @  #",
      "#     #",
      "#######",
    ],
  },
  {
    name: "Side Step",
    grid: [
      "#######",
      "#     #",
      "#  $ .#",
      "# @   #",
      "#     #",
      "#######",
    ],
  },
  {
    name: "Double Trouble",
    grid: [
      "#########",
      "#       #",
      "#  $ $  #",
      "#  . .  #",
      "#   @   #",
      "#       #",
      "#########",
    ],
  },
  {
    name: "Detour",
    grid: [
      "#########",
      "#       #",
      "#  $    #",
      "#  #    #",
      "#     . #",
      "#  @    #",
      "#       #",
      "#########",
    ],
  },
  {
    name: "Triple Threat",
    grid: [
      "###########",
      "#         #",
      "#  $ $ $  #",
      "#  . . .  #",
      "#         #",
      "#    @    #",
      "#         #",
      "###########",
    ],
  },
];
