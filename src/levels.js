// Sokoban level notation:
// '#' wall, ' ' floor, '.' target, '$' box, '*' box on target,
// '@' player, '+' player on target
// '^' '<' '>' 'v' one-way floor tile, passable only when moving
// up/left/right/down respectively (entering only - leaving is unrestricted).
// v1 restriction: a one-way tile is never a target and never a box start.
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
  {
    name: "Long Way Round",
    grid: [
      "###########",
      "#         #",
      "#  $      #",
      "#  ####   #",
      "#      #  #",
      "#  @   #. #",
      "#      #  #",
      "#         #",
      "###########",
    ],
  },
  {
    name: "Crossed Paths",
    grid: [
      "###########",
      "#         #",
      "# $     $ #",
      "# #     # #",
      "#  .   .  #",
      "#    $    #",
      "#    .    #",
      "#    @    #",
      "###########",
    ],
  },
  {
    name: "One Way Out",
    grid: [
      "#####",
      "#@  #",
      "#$  #",
      "#v  #",
      "#.  #",
      "#####",
    ],
  },
  {
    name: "No Turning Back",
    grid: [
      "#######",
      "#.    #",
      "#     #",
      "#     #",
      "# ### #",
      "#^#####",
      "# ### #",
      "#     #",
      "#$    #",
      "#  @  #",
      "#######",
    ],
  },
];
