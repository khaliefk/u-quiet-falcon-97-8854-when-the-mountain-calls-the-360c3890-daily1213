// The things that live in the pass. Every beast telegraphs its next move:
// the tiles it will hit glow red and the panel names the answer, so an
// ordinary encounter is a tactical choice, never a dice roll in the dark.

export const BEASTS = {
  wolf:   { kind: 'wolf',   glyph: 'w', name: 'Wolf',         hp: 3, dmg: 2, home: [2, 4, 7] },
  goat:   { kind: 'goat',   glyph: 'G', name: 'Crag Goat',    hp: 4, dmg: 2, home: [3, 8] },
  archer: { kind: 'archer', glyph: 'A', name: 'Bandit Archer', hp: 2, dmg: 2, home: [3, 5, 8] },
  wraith: { kind: 'wraith', glyph: 'W', name: 'Ice Wraith',   hp: 3, dmg: 1, home: [3, 6, 9] },
  bat:    { kind: 'bat',    glyph: 'b', name: 'Cave Bat',     hp: 1, dmg: 1, home: [6] },
  golem:  { kind: 'golem',  glyph: 'O', name: 'Stone Golem',  hp: 6, dmg: 3, home: [8, 9] },
  beast:  { kind: 'beast',  glyph: 'B', name: 'The Beast',    hp: 9, dmg: 3, home: [9] },
};

export function makeBeast(kind, region, x, y) {
  const base = BEASTS[kind];
  return {
    kind, glyph: base.glyph, name: base.name,
    region, x, y, hp: base.hp, maxHp: base.hp, dmg: base.dmg,
    stunned: 0, intent: null,
  };
}
