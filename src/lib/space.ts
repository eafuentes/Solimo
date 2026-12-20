import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AgeBand } from '@/types';

/**
 * Space: the finished rocket at Kaiten's camp flies here. The solar system is
 * a map of places to land (every planet, and our Moon); landing on one opens
 * the Planet Explorer game about it, and finishing it stamps the place in the
 * space passport.
 *
 * Every fact here is kept simple but true. Numbers are rounded the way
 * NASA's kids pages round them (sunlight takes about 8 minutes, Mercury's
 * year is 88 days).
 */

export type BodyId = 'sun' | 'mercury' | 'venus' | 'earth' | 'moon' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';

export interface Body {
  id: BodyId;
  name: string;
  /** Size on the map and in games: not to scale (Jupiter would hide the rest), but in the right order */
  size: number;
  /** Said on landing, by age: the youngest get one short, vivid fact */
  hello: Record<'young' | 'old', string>;
}

/** In order from the Sun (the Moon after Earth) */
export const BODIES: Body[] = [
  {
    id: 'sun',
    name: 'Sun',
    size: 1.5,
    hello: {
      young: "That's the Sun! It's way too hot to land there.",
      old: 'The Sun is a star! It is too hot to land on, so we just wave from here.',
    },
  },
  {
    id: 'mercury',
    name: 'Mercury',
    size: 0.5,
    hello: {
      young: 'We landed on Mercury! It is the smallest planet.',
      old: 'We landed on Mercury! It is the closest planet to the Sun, and the smallest.',
    },
  },
  {
    id: 'venus',
    name: 'Venus',
    size: 0.68,
    hello: {
      young: 'We landed on Venus! It is the hottest planet.',
      old: 'We landed on Venus! Its thick clouds trap heat, so it is the hottest planet of all.',
    },
  },
  {
    id: 'earth',
    name: 'Earth',
    size: 0.72,
    hello: {
      young: "We're home on Earth! It has blue oceans and green land.",
      old: 'Home sweet Earth! It is the only planet we know that has life.',
    },
  },
  {
    id: 'moon',
    name: 'Moon',
    size: 0.4,
    hello: {
      young: 'We landed on the Moon! Boing, boing, we can jump so high here!',
      old: 'We landed on the Moon! Astronauts walked here, and their footprints are still here.',
    },
  },
  {
    id: 'mars',
    name: 'Mars',
    size: 0.6,
    hello: {
      young: 'We landed on Mars! It is red, like rusty dirt.',
      old: 'We landed on Mars! Rusty dust makes it red, and robot rovers drive around here.',
    },
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    size: 1.25,
    hello: {
      young: 'Here is Jupiter! It is the biggest planet.',
      old: 'Here is Jupiter, the biggest planet! That red spot is a giant storm, bigger than Earth.',
    },
  },
  {
    id: 'saturn',
    name: 'Saturn',
    size: 1.1,
    hello: {
      young: 'Here is Saturn! Look at its pretty rings!',
      old: "Here is Saturn! Its rings are made of ice and rock.",
    },
  },
  {
    id: 'uranus',
    name: 'Uranus',
    size: 0.85,
    hello: {
      young: 'Here is Uranus! It rolls around the Sun on its side.',
      old: 'Here is Uranus! It is tipped over, so it spins on its side. It is an ice giant.',
    },
  },
  {
    id: 'neptune',
    name: 'Neptune',
    size: 0.82,
    hello: {
      young: 'Here is Neptune! It is blue, cold and very windy.',
      old: 'Here is Neptune, the farthest planet from the Sun! It has the fastest winds of all.',
    },
  },
];

export const bodyById = (id: string | undefined) => BODIES.find((b) => b.id === id);
/** The places the rocket can land (not the Sun) */
export const LANDING_SPOTS = BODIES.filter((b) => b.id !== 'sun').map((b) => b.id);

export const helloFor = (b: Body, ageBand: AgeBand) => (ageBand === '3-4' || ageBand === '5-6' ? b.hello.young : b.hello.old);

// ── The space passport ──────────────────────────────────────────

const KEY = 'solimo_spacePassport';

export interface SpacePassport {
  /** Places where the child finished a game: one stamp each */
  stamps: BodyId[];
  /** Where the rocket is parked */
  at: BodyId;
}

export async function getPassport(): Promise<SpacePassport> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SpacePassport>;
      return {
        stamps: Array.isArray(p.stamps) ? p.stamps.filter((s) => LANDING_SPOTS.includes(s)) : [],
        at: p.at && LANDING_SPOTS.includes(p.at) ? p.at : 'earth',
      };
    }
  } catch {
    // start fresh
  }
  return { stamps: [], at: 'earth' };
}

async function savePassport(p: SpacePassport) {
  await AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {});
}

export async function parkRocket(at: BodyId): Promise<void> {
  const p = await getPassport();
  await savePassport({ ...p, at });
}

/** Stamp a place; true if it's a new stamp */
export async function stampPassport(at: BodyId): Promise<boolean> {
  const p = await getPassport();
  if (p.stamps.includes(at)) return false;
  await savePassport({ ...p, stamps: [...p.stamps, at] });
  return true;
}

// ── Planet Explorer questions ───────────────────────────────────

export interface SpaceOption {
  id: string;
  label: string;
  /** Drawn as the planet itself */
  body?: BodyId;
  emoji?: string;
  correct: boolean;
}

export interface SpaceChoice {
  kind: 'choice';
  /** Shown and said */
  text: string;
  options: SpaceOption[];
  /** Said after the right answer: the thing to learn */
  fact: string;
  /** Planet pictures drawn in their (rough) relative sizes: for "biggest" questions */
  sized?: boolean;
  /** "Which planet is Mars?": the names show only once it's answered (else it's a reading game) */
  hideNames?: boolean;
  /** The places this question is about: asked first when landing there */
  about: BodyId[];
}

export interface SpaceOrder {
  kind: 'order';
  text: string;
  /** The right order */
  order: BodyId[];
  /** Said when the child taps the wrong one */
  hint: string;
  fact: string;
  sized?: boolean;
  about: BodyId[];
}

export type SpaceQuestion = SpaceChoice | SpaceOrder;

const nameOf = (b: BodyId) => bodyById(b)!.name;

/** "Tap the planet" question: the right body and the wrong ones, as pictures */
function pick(text: string, right: BodyId, wrong: BodyId[], fact: string, extra: Partial<SpaceChoice> = {}): SpaceChoice {
  return {
    kind: 'choice',
    text,
    options: [right, ...wrong].map((b, i) => ({ id: String(i + 1), label: nameOf(b), body: b, correct: b === right })),
    fact,
    about: [right],
    ...extra,
  };
}

/** Question with word answers: the first one is right */
function words(text: string, answers: Array<[string, string]>, fact: string, about: BodyId[]): SpaceChoice {
  return {
    kind: 'choice',
    text,
    options: answers.map(([emoji, label], i) => ({ id: String(i + 1), label, emoji, correct: i === 0 })),
    fact,
    about,
  };
}

const order = (text: string, o: BodyId[], hint: string, fact: string, sized = false): SpaceOrder => ({
  kind: 'order',
  text,
  order: o,
  hint,
  fact,
  sized,
  about: o,
});

export const SPACE_QUESTIONS: Record<AgeBand, SpaceQuestion[]> = {
  // Pictures to tap: colors, sizes, the Sun and the Moon, day and night
  '3-4': [
    pick('Find the red planet!', 'mars', ['neptune', 'saturn'], 'Mars is red, like rusty dirt!'),
    pick('Tap the planet with rings!', 'saturn', ['mars', 'earth'], 'Saturn has big, pretty rings!'),
    pick('Which one is the Sun?', 'sun', ['moon', 'earth'], 'The Sun keeps us warm!'),
    pick('Tap our home, Earth!', 'earth', ['mars', 'jupiter'], 'Earth has blue oceans and green land!', { hideNames: true }),
    pick('Which one is the Moon?', 'moon', ['sun', 'mars'], 'We can see the Moon at night!'),
    pick('Tap the biggest planet!', 'jupiter', ['mercury', 'mars'], 'Jupiter is the biggest planet!', { sized: true }),
    pick('Tap the smallest planet!', 'mercury', ['jupiter', 'saturn'], 'Mercury is the smallest planet!', { sized: true }),
    pick('Find the blue planet!', 'neptune', ['mars', 'saturn'], 'Neptune is blue and very cold!'),
    words('What do we see in the sky at night?', [['🌙', 'The Moon and stars'], ['☀️', 'The Sun'], ['🌈', 'A rainbow']], 'At night we see the Moon and the stars!', ['moon']),
    words('Who flies to space in a rocket?', [['🧑‍🚀', 'An astronaut'], ['🐟', 'A fish'], ['🐄', 'A cow']], 'Astronauts fly to space in rockets!', ['earth', 'moon']),
  ],
  // Planet names, the Sun is a star, the Moon goes around Earth, biggest to smallest
  '5-6': [
    pick('Which planet is Mars?', 'mars', ['jupiter', 'neptune'], 'Mars is called the red planet!', { hideNames: true }),
    pick('Which planet is Saturn?', 'saturn', ['earth', 'mars'], 'Saturn is famous for its rings!', { hideNames: true }),
    pick('Which planet is Jupiter?', 'jupiter', ['mercury', 'venus'], 'Jupiter is the biggest planet of all!', { sized: true, hideNames: true }),
    pick('Which planet do we live on?', 'earth', ['mars', 'venus'], 'We live on Earth! It is the only planet we know with life.', { hideNames: true }),
    pick('Which planet has big rings?', 'saturn', ['mars', 'earth', 'venus'], "Saturn's rings are made of ice and rock!"),
    pick('Which planet is closest to the Sun?', 'mercury', ['neptune', 'jupiter'], 'Mercury is the closest planet to the Sun!'),
    words('What is the Sun?', [['⭐', 'A star'], ['🪐', 'A planet'], ['🌙', 'A moon']], 'The Sun is a star! It is the closest star to us.', ['sun']),
    pick('Where did astronauts walk?', 'moon', ['sun', 'jupiter'], 'Astronauts walked on the Moon!'),
    pick('What goes around the Earth?', 'moon', ['sun', 'mars'], 'The Moon goes around the Earth!'),
    words('How many planets go around the Sun?', [['8️⃣', 'Eight'], ['3️⃣', 'Three'], ['5️⃣', 'Five']], 'There are eight planets going around the Sun!', ['sun']),
    order('Tap them from biggest to smallest!', ['jupiter', 'earth', 'moon'], 'Which one is the biggest?', 'Jupiter is way bigger than Earth, and Earth is bigger than the Moon!', true),
  ],
  // Order from the Sun, why things are the way they are
  '7-8': [
    order('Tap the planets in order, starting next to the Sun!', ['mercury', 'venus', 'earth', 'mars'], 'Which one is closest to the Sun?', 'Mercury, Venus, Earth, Mars! These four are the rocky planets.'),
    order('Tap them in order, going away from the Sun!', ['earth', 'mars', 'jupiter', 'saturn'], 'Which one is closest to the Sun?', 'Earth, Mars, Jupiter, Saturn! Saturn is sixth from the Sun.'),
    pick('Which planet comes right after Earth?', 'mars', ['venus', 'jupiter'], 'Mars is the fourth planet from the Sun!'),
    pick('Which planet is third from the Sun?', 'earth', ['mars', 'venus'], 'Mercury, Venus, then Earth! We are third.'),
    words('Why is Mars red?', [['🟤', 'Rusty dust'], ['🔥', 'It is on fire'], ['🎨', 'Someone painted it']], 'Mars is covered in dust with rust in it!', ['mars']),
    pick('Which planet is the hottest?', 'venus', ['mercury', 'mars'], 'Venus! Its thick clouds trap the heat, so it is even hotter than Mercury.'),
    pick('Which planet is farthest from the Sun?', 'neptune', ['saturn', 'mars'], 'Neptune is the farthest planet from the Sun!'),
    pick('Which planet has a giant storm called the Great Red Spot?', 'jupiter', ['mars', 'saturn'], 'The Great Red Spot is a storm bigger than the whole Earth!'),
    words("What are Saturn's rings made of?", [['🧊', 'Ice and rock'], ['🍬', 'Candy'], ['🌈', 'Rainbows']], "Saturn's rings are billions of pieces of ice and rock!", ['saturn']),
    pick('What does the Moon go around?', 'earth', ['mars', 'jupiter'], 'The Moon goes around the Earth about once a month!'),
    pick('Which planet has two tiny moons?', 'mars', ['earth', 'mercury'], 'Mars has two tiny moons, called Phobos and Deimos!'),
    pick('Which planet has the biggest volcano?', 'mars', ['earth', 'venus'], 'Olympus Mons on Mars is the biggest volcano in the solar system!'),
  ],
  // Rocky and giant planets, years and days, light, why Venus is so hot
  '9-10': [
    order('Tap the outer planets in order, going away from the Sun!', ['jupiter', 'saturn', 'uranus', 'neptune'], 'Which one is closest to the Sun?', 'Jupiter, Saturn, Uranus, Neptune: the four giant planets!'),
    order('Tap them from biggest to smallest!', ['jupiter', 'saturn', 'earth', 'mercury'], 'Which one is the biggest?', 'Jupiter is the biggest planet, and Mercury is the smallest!', true),
    pick('Which of these is a rocky planet?', 'mars', ['jupiter', 'saturn'], 'Mercury, Venus, Earth and Mars are the rocky planets!'),
    pick('Which of these is a gas giant?', 'jupiter', ['mars', 'mercury'], 'Jupiter and Saturn are gas giants. They have no solid ground!'),
    pick('Which planet spins on its side?', 'uranus', ['neptune', 'saturn'], 'Uranus is tipped over, so it rolls around the Sun on its side!'),
    pick('Which planet has the shortest year?', 'mercury', ['earth', 'neptune'], 'Mercury goes around the Sun in just 88 days!'),
    words('How long does Earth take to go around the Sun?', [['📅', 'One year'], ['🌞', 'One day'], ['🌙', 'One month']], 'About 365 days! That is one year.', ['earth', 'sun']),
    words('What makes day and night?', [['🌍', 'Earth spinning'], ['💡', 'The Sun turning off'], ['🌙', 'The Moon hiding the Sun']], 'Earth spins around once a day. When our side faces the Sun, it is daytime!', ['earth']),
    pick('Which planet is the windiest?', 'neptune', ['earth', 'mars'], 'Neptune has the fastest winds in the solar system!'),
    words('Why is Venus hotter than Mercury?', [['☁️', 'Thick clouds trap the heat'], ['☀️', 'It is closer to the Sun'], ['📏', 'It is bigger']], 'Mercury is closer to the Sun, but Venus has thick clouds that trap the heat like a blanket!', ['venus', 'mercury']),
    words('About how long does sunlight take to reach Earth?', [['⏱️', 'About 8 minutes'], ['⚡', 'About 8 seconds'], ['📆', 'About 8 days']], 'Sunlight zooms to Earth in about 8 minutes!', ['sun', 'earth']),
    pick('Which planet is about the same size as Earth?', 'venus', ['jupiter', 'mercury'], 'Venus is almost the same size as Earth. People call them twins!'),
    words('How does the Moon shine?', [['🪞', 'It reflects sunlight'], ['💡', 'It makes its own light'], ['🔥', 'It is on fire']], 'The Moon has no light of its own. It shines with light from the Sun!', ['moon']),
    pick('Which of these is an ice giant?', 'neptune', ['mars', 'jupiter'], 'Uranus and Neptune are ice giants, full of icy water and gas!'),
  ],
};
