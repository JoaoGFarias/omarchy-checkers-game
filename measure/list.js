// Every sound of this game, for the page that page.mjs makes. Runs inside the game's page: see render.js.
const forgetSounds = () => {};
const before = (noises, tones) => () => {
  for (const given of noises) noise(...given);
  for (const given of tones) sound(...given);
};
const notes = (list, gap, length, volume) => () =>
  list.forEach((f, i) => setTimeout(() => sound(f, length, 'triangle', f, volume), i * gap));

// The squares and the trays are seen from Red's side.
const asRed = play => () => {
  game = { two: 0, me: 0 };
  play();
};
const SOUND_LIST = [
  { name: 'A man steps', says: 'On the left', play: asRed(() => clop(41, false)) },
  { name: 'A king steps', says: 'Two discs, on the right', play: asRed(() => clop(46, true)) },
  {
    name: 'Before: a step',
    says: 'Version 1.1.0, every piece the same',
    play: before([[0.05, 0.3, 1500]], [[170, 0.07, 'triangle', 110, 0.2]]),
  },
  { name: 'A third jump', says: 'Higher with every jump', play: asRed(() => clop(27, false, 2)) },
  { name: 'A piece lands in the tray', says: 'Taken', play: asRed(() => land({ position: { x: 5.5 } })) },
  {
    name: 'Crowned',
    says: 'A disc on a disc, then the notes',
    play: asRed(() => {
      stack(4);
      notes([660, 880, 1100], 70, 0.16, 0.12)();
    }),
  },
  { name: 'Looking back: a small mistake', play: () => slide(0.08) },
  { name: 'Looking back: a costly one', play: () => slide(0.6) },
  {
    name: 'Won',
    play: () => {
      closing = null;
      endSound(1);
    },
  },
  {
    name: 'Lost',
    play: () => {
      closing = null;
      endSound(-1);
    },
  },
  {
    name: 'Drawn',
    says: 'Two equal knocks',
    play: () => {
      closing = null;
      endSound(0);
    },
  },
  {
    name: 'Given up',
    says: 'A hand sweeps the board',
    play: () => {
      closing = { why: 'resigned' };
      endSound(-1);
    },
  },
  {
    name: 'Before: lost, drawn or given up',
    says: 'Version 1.1.0, one tone for all three',
    play: before([], [[330, 0.5, 'triangle', 220, 0.14]]),
  },
  { name: 'Room with a stove', says: 'Surroundings, all the time', each: () => ambience('stove', STOVE, 1), seconds: 12 },
  { name: 'Music', each: () => music(110, [0, 2, 3, 5, 7, 9, 10], false, true), seconds: 14 },
  {
    name: 'Music and room together',
    each: () => {
      ambience('stove', STOVE, 1);
      music(110, [0, 2, 3, 5, 7, 9, 10], false, true);
    },
    seconds: 14,
  },
];
