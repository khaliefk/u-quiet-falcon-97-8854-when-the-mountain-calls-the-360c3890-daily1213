// One seed, one quest. The seed hash picks exactly one of the three deeds,
// and the shrine stone in Region 2 always tells the truth about it: the
// target, the region, and the gear that answers the danger on the way.

import { hashSeed } from './rng.js';

export const QUESTS = {
  relic: {
    id: 'relic',
    title: 'Recover the First Bell Relic',
    short: 'take the First Bell Relic & (Region 9)',
    deed: 'The First Bell Relic sleeps on the summit in Region 9. Take it (&), then carry it down to the exit gate > in Region 1.',
    clue: '"The First Bell Relic — Region 9, the Summit. Crampons bite on the summit ice; the rope answers the chasm below."',
    answerGear: 'crampons',
    targetRegion: 9,
  },
  curse: {
    id: 'curse',
    title: 'Break the Curse of the Three Totems',
    short: 'smash 3 curse totems Y (Regions 7, 8, 9)',
    deed: 'Three curse totems (Y) stand in Regions 7, 8 and 9. Smash all three, then return to the exit gate > in Region 1.',
    clue: '"Three totems Y — Regions 7, 8, 9. The Iron Hammer fells each in one blow; bare hands need three."',
    answerGear: 'hammer',
    targetRegion: 9,
  },
  beast: {
    id: 'beast',
    title: 'Drive Out the Beast of the Summit',
    short: 'drive the Beast B out (Region 9)',
    deed: 'The Beast (B) dens on the summit in Region 9. Ring the Bell of Calling twice beside it, or wound it to 2 HP, and it flees. Then return to the exit gate > in Region 1.',
    clue: '"The Beast B dens in Region 9. It cannot abide the Bell of Calling — ring it twice at its side."',
    answerGear: 'bell',
    targetRegion: 9,
  },
};

export function questForSeed(seedText) {
  const ids = ['relic', 'curse', 'beast'];
  return QUESTS[ids[hashSeed(seedText) % 3]];
}
