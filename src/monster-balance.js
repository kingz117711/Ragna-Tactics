// Individually authored first-pass encounter values. Values are provisional and
// retain each species' identity rather than deriving HP or ATK from its level.
// oldHp is used ONLY to migrate living v1 encounters proportionally once.
// Original drops, elements, movement, ranges and attack delays are preserved.
export const FIELD_MONSTER_TUNING = {
  poring:          {oldHp:35,  hp:35,  atk:5,  def:0, exp:10, jobExp:7},
  fabre:           {oldHp:43,  hp:52,  atk:6,  def:1, exp:16, jobExp:10},
  lunatic:         {oldHp:105, hp:70,  atk:8,  def:1, exp:18, jobExp:12},
  rocker:          {oldHp:177, hp:160, atk:14, def:1, exp:28, jobExp:20},
  willow:          {oldHp:120, hp:130, atk:13, def:3, exp:30, jobExp:18},
  spore:           {oldHp:223, hp:195, atk:16, def:2, exp:38, jobExp:27},
  savageBabe:      {oldHp:163, hp:150, atk:14, def:1, exp:25, jobExp:18},
  zombie:          {oldHp:320, hp:300, atk:28, def:4, exp:75, jobExp:40},
  skeleton:        {oldHp:185, hp:180, atk:22, def:2, exp:72, jobExp:43},
  skeletonSoldier: {oldHp:289, hp:265, atk:21, def:3, exp:78, jobExp:54},
  scorpion:        {oldHp:175, hp:210, atk:20, def:8, exp:55, jobExp:32},
  peco:            {oldHp:210, hp:220, atk:15, def:2, exp:52, jobExp:32},
  drops:           {oldHp:223, hp:160, atk:14, def:2, exp:34, jobExp:24},
  thiefBug:        {oldHp:92,  hp:110, atk:12, def:2, exp:25, jobExp:16},
  tarou:           {oldHp:137, hp:150, atk:16, def:2, exp:35, jobExp:22},
  familiar:        {oldHp:177, hp:160, atk:14, def:2, exp:32, jobExp:24},
  elderWillow:     {oldHp:208, hp:215, atk:17, def:2, exp:40, jobExp:28},
  bigfoot:         {oldHp:239, hp:310, atk:21, def:2, exp:65, jobExp:46},
  wolf:            {oldHp:539, hp:360, atk:28, def:4, exp:70, jobExp:42},
  dokebi:          {oldHp:339, hp:300, atk:24, def:4, exp:78, jobExp:52},
};
