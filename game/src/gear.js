// The seven pieces of gear hidden in the pass. The pack holds four, so every
// pickup is a decision: each piece answers one named danger, and leaving one
// behind means crossing its danger the hard way.

export const PACK_SIZE = 4;

export const GEAR = {
  crampons: { id: 'crampons', name: 'Crampons', mark: 'C', answers: 'ice * — no slide on the Frozen Shelf or summit ice' },
  rope:     { id: 'rope',     name: 'Climbing Rope', mark: 'R', answers: 'chasm : — lays a bridge = you can cross' },
  lantern:  { id: 'lantern',  name: 'Storm Lantern', mark: 'L', answers: 'dark — full sight in the Hollow and on the night return' },
  cloak:    { id: 'cloak',    name: 'Warm Cloak', mark: 'K', answers: 'gust fronts — the mountain cannot shove you' },
  hammer:   { id: 'hammer',   name: 'Iron Hammer', mark: 'H', answers: 'rubble X, curse totems Y, golem armour O' },
  bell:     { id: 'bell',     name: 'Bell of Calling', mark: 'B', answers: 'wolves w and bats b scatter; drives out the Beast' },
  shield:   { id: 'shield',   name: 'Oak Shield', mark: 'S', answers: 'guard 2 blocks all damage and refunds stamina' },
};

export const GEAR_IDS = Object.keys(GEAR);

// Where each piece can lie: early enough to matter, late enough to force a
// choice. The seeded shuffle picks one home region per piece from its list.
export const GEAR_HOMES = {
  crampons: [1, 2], // before the Frozen Shelf, as the clue promises
  rope: [4, 5],
  lantern: [4, 5],
  cloak: [5, 6],
  hammer: [6, 7],
  bell: [3, 6],
  shield: [1, 3],
};

export function hasGear(state, id) {
  return state.pack.includes(id);
}
