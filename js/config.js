// All tunable numbers and game content live here.
export const FIELD = { halfW: 10, minZ: -13, maxZ: 13, throwZ: 7.5, noGuard: 1.9, waitX: 11.3 };

export const PHYS = {
  gravity: 11, ballRadius: 0.14, restitution: 0.62, bounceFriction: 0.82, rollDecel: 2.6,
  playerRadius: 0.36, walk: 2.4, run: 4.5, sprint: 6.2, accel: 24, decel: 30,
  carryBallSpeed: 3, carryStoneFactor: 0.9, dodgeSpeed: 8, dodgeTime: 0.34, dodgeCooldown: 1.8,
  staminaDrain: 0.26, staminaRegen: 0.2, minThrow: 8, maxThrow: 21
};

export const DEFAULT_RULES = {
  teamSize: 4, pointsToWin: 5, attempts: 3, roundTime: 90, matchTime: 0, difficulty: 'hard', chaos: 'masala'
};

export const RULE_OPTIONS = {
  teamSize: [2, 3, 4, 5, 6], pointsToWin: [1, 3, 5, 7, 10], attempts: [1, 2, 3, 4, 5],
  roundTime: [45, 60, 90, 120, 180], matchTime: [0, 5, 10, 15], difficulty: ['easy', 'normal', 'hard', 'expert'], chaos: ['off', 'masala', 'tadka']
};

export const CHAOS_NAMES = { off: 'Classic', masala: 'Masala', tadka: 'Full Tadka' };

// reaction: seconds before acting on something new. aimError: radians of throw scatter.
export const DIFFICULTY = {
  easy:   { reaction: 0.9,  aimError: 0.11,  think: 0.5,  lead: 0.0,  dodge: 0.12, pass: 0.2,  hold: 1.0,  stackError: 0.085 },
  normal: { reaction: 0.55, aimError: 0.07,  think: 0.3,  lead: 0.45, dodge: 0.3,  pass: 0.5,  hold: 0.45,  stackError: 0.06 },
  hard:   { reaction: 0.35, aimError: 0.048, think: 0.2,  lead: 0.75, dodge: 0.45, pass: 0.65, hold: 0.25,  stackError: 0.042 },
  expert: { reaction: 0.24, aimError: 0.033, think: 0.12, lead: 0.95, dodge: 0.6,  pass: 0.8,  hold: 0.1,  stackError: 0.03 }
};

export const HOME_TEAM = { name: 'Mohalla Stars', colorId: 'saffron' };

export const COLORS = [
  { id: 'saffron', name: 'Saffron', hex: 0xf5821f, level: 1 },
  { id: 'blue', name: 'Royal Blue', hex: 0x2563c9, level: 1 },
  { id: 'green', name: 'Field Green', hex: 0x2f9e44, level: 1 },
  { id: 'red', name: 'Chilli Red', hex: 0xd63031, level: 2 },
  { id: 'teal', name: 'River Teal', hex: 0x0ca6a6, level: 3 },
  { id: 'purple', name: 'Jamun', hex: 0x7b3fb5, level: 4 },
  { id: 'pink', name: 'Gulal Pink', hex: 0xe84393, level: 5 },
  { id: 'gold', name: 'Champion Gold', hex: 0xe8b100, level: 7 }
];

export const OUTFITS = [
  { id: 'jersey', name: 'Sports Jersey', level: 1 },
  { id: 'tshirt', name: 'Play T-shirt', level: 1 },
  { id: 'kurta', name: 'Village Kurta', level: 2 },
  { id: 'vest', name: 'Athlete Vest', level: 4 },
  { id: 'champion', name: 'Champion Sash', level: 6 }
];

export const BALLS = [
  { id: 'red', name: 'Red Tennis Ball', hex: 0xd8342c, stripe: 0xffffff, level: 1 },
  { id: 'lime', name: 'Lime Ball', hex: 0xbfe331, stripe: 0xffffff, level: 2 },
  { id: 'cloth', name: 'Cloth Ball', hex: 0xd9a066, stripe: 0x8a3b2e, level: 3 },
  { id: 'night', name: 'Festival Ball', hex: 0x37d6ff, stripe: 0xff4fd8, level: 5 }
];

export const MAPS = [
  { id: 'village', name: 'Village Ground', desc: 'Neem shade, a hand pump and warm afternoon sun.', level: 1 },
  { id: 'school', name: 'School Playground', desc: 'Painted lines beside the veranda.', level: 1 },
  { id: 'courtyard', name: 'Mohalla Courtyard', desc: 'Colourful houses at evening.', level: 2 },
  { id: 'riverside', name: 'Riverside Ground', desc: 'Sand, river and a golden sunset.', level: 3 },
  { id: 'festival', name: 'Festival Ground', desc: 'Lights, bunting and mela stalls.', level: 4 }
];

// skin, hair and body details for each playable character
export const CHARACTERS = [
  { id: 'arjun', name: 'Arjun', skin: 0xb9784f, hair: 'short', hairColor: 0x1b1210, legs: 0x26324a, shoe: 0xffffff, height: 1.0 },
  { id: 'meera', name: 'Meera', skin: 0xc68a62, hair: 'ponytail', hairColor: 0x1b1210, legs: 0x3a2d5c, shoe: 0xffd24a, height: 0.97 },
  { id: 'kabir', name: 'Kabir', skin: 0x9c5f3c, hair: 'spiky', hairColor: 0x2a1a12, legs: 0x4a4a4a, shoe: 0xe23b3b, height: 1.03 },
  { id: 'anaya', name: 'Anaya', skin: 0xd49a72, hair: 'braid', hairColor: 0x24150f, legs: 0x1f4f5a, shoe: 0xffffff, height: 0.95 },
  { id: 'simran', name: 'Simran', skin: 0xbf8058, hair: 'patka', hairColor: 0x20242c, legs: 0x2b3a2a, shoe: 0x333333, height: 1.02 },
  { id: 'dev', name: 'Dev', skin: 0x8a5234, hair: 'cap', hairColor: 0x161010, legs: 0x5a3a22, shoe: 0x3b82f6, height: 0.99 }
];

export const RIVALS = [
  { id: 'tigers', name: 'Village Tigers', color: 0x8a5a14, map: 'village', difficulty: 'easy',
    style: 'Bold: throws early', mod: { aggression: 1.4, passing: 0.7, caution: 0.8 }, names: ['Bablu', 'Chintu', 'Pinky', 'Raju', 'Gudiya', 'Monu'] },
  { id: 'strikers', name: 'School Strikers', color: 0x2563c9, map: 'school', difficulty: 'normal',
    style: 'Teamwork: quick passes', mod: { aggression: 0.9, passing: 1.5, caution: 1.0 }, names: ['Rohan', 'Isha', 'Aman', 'Neha', 'Vivek', 'Tara'] },
  { id: 'warriors', name: 'Riverside Warriors', color: 0x0a8f8f, map: 'riverside', difficulty: 'normal',
    style: 'Slippery: great dodgers', mod: { aggression: 1.0, passing: 1.0, caution: 1.6 }, names: ['Kiran', 'Bhola', 'Lata', 'Suraj', 'Munni', 'Jai'] },
  { id: 'falcons', name: 'Sunset Falcons', color: 0xb5307a, map: 'courtyard', difficulty: 'hard',
    style: 'Sharp: fast reactions', mod: { aggression: 1.25, passing: 1.2, caution: 1.2 }, names: ['Zoya', 'Imran', 'Ritu', 'Sahil', 'Nisha', 'Faiz'] },
  { id: 'kings', name: 'Ground Kings', color: 0x5b2bbd, map: 'festival', difficulty: 'expert',
    style: 'Masters: tactical and patient', mod: { aggression: 1.0, passing: 1.4, caution: 1.3 }, names: ['Vikram', 'Pooja', 'Balli', 'Sonu', 'Kajal', 'Lucky'] }
];

export const levelForXp = xp => 1 + Math.floor(Math.sqrt(xp / 60));
export const xpForLevel = level => 60 * (level - 1) * (level - 1);
