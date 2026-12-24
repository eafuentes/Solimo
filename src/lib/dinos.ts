import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AgeBand } from '@/types';

/**
 * Dinosaur Valley: through the gate of the finished castle at Kaiten's camp.
 * Every dig site hides a fossil; the child digs it up, it comes to life, and
 * a short Dino Explorer game about it starts. Finishing the game puts the
 * dinosaur's bone stamp in the fossil book.
 *
 * Facts are kept simple but true (sizes and dates rounded the way museums
 * round them for children). Pteranodon is here on purpose: it lived with the
 * dinosaurs but was a flying reptile, not a dinosaur, a favorite surprise.
 */

export type DinoId =
  | 'trex'
  | 'triceratops'
  | 'stegosaurus'
  | 'brachiosaurus'
  | 'velociraptor'
  | 'ankylosaurus'
  | 'pteranodon'
  | 'parasaurolophus';

export interface Dino {
  id: DinoId;
  name: string;
  /** Rough size for "biggest" questions and the valley (not to scale: Brachiosaurus would fill the screen) */
  size: number;
  /** Said when it comes to life, by age */
  hello: Record<'young' | 'old', string>;
}

export const DINOS: Dino[] = [
  {
    id: 'trex',
    name: 'T. rex',
    size: 1.2,
    hello: {
      young: 'It is a T. rex! Roar! It had big teeth and tiny arms.',
      old: 'It is Tyrannosaurus rex! One of the biggest meat eaters ever, with teeth as big as bananas.',
    },
  },
  {
    id: 'triceratops',
    name: 'Triceratops',
    size: 1,
    hello: {
      young: 'It is a Triceratops! It has three horns, and it ate plants.',
      old: 'It is Triceratops! Its name means three-horned face, and it munched on plants.',
    },
  },
  {
    id: 'stegosaurus',
    name: 'Stegosaurus',
    size: 0.95,
    hello: {
      young: 'It is a Stegosaurus! Look at the plates on its back!',
      old: 'It is Stegosaurus! It had big plates on its back and sharp spikes on its tail.',
    },
  },
  {
    id: 'brachiosaurus',
    name: 'Brachiosaurus',
    size: 1.5,
    hello: {
      young: 'It is a Brachiosaurus! Its long neck reaches the treetops!',
      old: 'It is Brachiosaurus! It was as tall as a four-story building, and it ate leaves from the treetops.',
    },
  },
  {
    id: 'velociraptor',
    name: 'Velociraptor',
    size: 0.45,
    hello: {
      young: 'It is a Velociraptor! It was small, fast, and had feathers!',
      old: 'It is Velociraptor! It was about as big as a turkey, with feathers and a big curved claw on each foot.',
    },
  },
  {
    id: 'ankylosaurus',
    name: 'Ankylosaurus',
    size: 0.85,
    hello: {
      young: 'It is an Ankylosaurus! It had armor, like a tank!',
      old: 'It is Ankylosaurus! It was covered in bony armor, and its tail had a heavy club.',
    },
  },
  {
    id: 'pteranodon',
    name: 'Pteranodon',
    size: 0.75,
    hello: {
      young: 'It is a Pteranodon! It could fly, and it ate fish.',
      old: 'It is Pteranodon! It flew over the sea catching fish. It was a flying reptile, not a dinosaur!',
    },
  },
  {
    id: 'parasaurolophus',
    name: 'Parasaurolophus',
    size: 0.95,
    hello: {
      young: 'It is a Parasaurolophus! It had a long crest on its head.',
      old: 'It is Parasaurolophus! It had a duck bill, and its hollow crest may have honked like a trumpet.',
    },
  },
];

export const dinoById = (id: string | undefined) => DINOS.find((d) => d.id === id);
export const DINO_IDS = DINOS.map((d) => d.id);

export const dinoHello = (d: Dino, ageBand: AgeBand) => (ageBand === '3-4' || ageBand === '5-6' ? d.hello.young : d.hello.old);

// ── The fossil book ─────────────────────────────────────────────

const KEY = 'solimo_fossilBook';

export interface FossilBook {
  /** Dug up: they stand in the valley, alive */
  found: DinoId[];
  /** Finished the game about it: one bone stamp each */
  stamps: DinoId[];
}

export async function getFossilBook(): Promise<FossilBook> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const b = JSON.parse(raw) as Partial<FossilBook>;
      const clean = (list: unknown) => (Array.isArray(list) ? list.filter((d): d is DinoId => DINO_IDS.includes(d)) : []);
      return { found: clean(b.found), stamps: clean(b.stamps) };
    }
  } catch {
    // start fresh
  }
  return { found: [], stamps: [] };
}

async function saveBook(b: FossilBook) {
  await AsyncStorage.setItem(KEY, JSON.stringify(b)).catch(() => {});
}

export async function markFound(d: DinoId): Promise<void> {
  const b = await getFossilBook();
  if (!b.found.includes(d)) await saveBook({ ...b, found: [...b.found, d] });
}

/** Stamp a dinosaur; true if it's a new stamp */
export async function stampFossil(d: DinoId): Promise<boolean> {
  const b = await getFossilBook();
  if (b.stamps.includes(d)) return false;
  await saveBook({ found: b.found.includes(d) ? b.found : [...b.found, d], stamps: [...b.stamps, d] });
  return true;
}

// ── Dino Explorer questions ─────────────────────────────────────

export interface DinoOption {
  id: string;
  label: string;
  /** Drawn as the dinosaur itself */
  dino?: DinoId;
  emoji?: string;
  correct: boolean;
}

export interface DinoChoice {
  kind: 'choice';
  text: string;
  options: DinoOption[];
  /** Said after the right answer: the thing to learn */
  fact: string;
  /** Pictures drawn in their rough relative sizes: for "biggest" questions */
  sized?: boolean;
  /** "Which one is Stegosaurus?": names show only once answered (else it's a reading game) */
  hideNames?: boolean;
  /** The dinosaurs this question is about: asked first after digging one up */
  about: DinoId[];
}

export interface DinoOrder {
  kind: 'order';
  text: string;
  order: DinoId[];
  /** Said when the child taps the wrong one */
  hint: string;
  fact: string;
  sized?: boolean;
  about: DinoId[];
}

export type DinoQuestion = DinoChoice | DinoOrder;

const nameOf = (d: DinoId) => dinoById(d)!.name;

function pick(text: string, right: DinoId, wrong: DinoId[], fact: string, extra: Partial<DinoChoice> = {}): DinoChoice {
  return {
    kind: 'choice',
    text,
    options: [right, ...wrong].map((d, i) => ({ id: String(i + 1), label: nameOf(d), dino: d, correct: d === right })),
    fact,
    about: [right],
    ...extra,
  };
}

/** Word answers: the first one is right */
function words(text: string, answers: Array<[string, string]>, fact: string, about: DinoId[]): DinoChoice {
  return {
    kind: 'choice',
    text,
    options: answers.map(([emoji, label], i) => ({ id: String(i + 1), label, emoji, correct: i === 0 })),
    fact,
    about,
  };
}

const order = (text: string, o: DinoId[], hint: string, fact: string, sized = false): DinoOrder => ({
  kind: 'order',
  text,
  order: o,
  hint,
  fact,
  sized,
  about: o,
});

export const DINO_QUESTIONS: Record<AgeBand, DinoQuestion[]> = {
  // Pictures to tap: horns, plates, long necks, wings, biggest and smallest
  '3-4': [
    pick('Find the one with three horns!', 'triceratops', ['stegosaurus', 'brachiosaurus'], 'Triceratops has three horns on its face!'),
    pick('Tap the one with a long, long neck!', 'brachiosaurus', ['trex', 'ankylosaurus'], 'Brachiosaurus stretched its long neck to eat leaves!'),
    pick('Which one can fly?', 'pteranodon', ['trex', 'triceratops'], 'Pteranodon flew in the sky with big wings!'),
    pick('Find the one with plates on its back!', 'stegosaurus', ['triceratops', 'velociraptor'], 'Stegosaurus had big plates all along its back!'),
    pick('Tap the T. rex!', 'trex', ['brachiosaurus', 'stegosaurus'], 'T. rex had a big head and tiny arms!', { hideNames: true }),
    pick('Tap the biggest dinosaur!', 'brachiosaurus', ['velociraptor', 'ankylosaurus'], 'Brachiosaurus was super big, taller than a house!', { sized: true }),
    pick('Tap the smallest one!', 'velociraptor', ['brachiosaurus', 'triceratops'], 'Velociraptor was small, about as big as a turkey!', { sized: true }),
    pick('Which one has armor, like a tank?', 'ankylosaurus', ['brachiosaurus', 'pteranodon'], 'Ankylosaurus had hard armor to keep it safe!'),
    words('Where do baby dinosaurs come from?', [['🥚', 'Eggs'], ['🌳', 'Trees'], ['☁️', 'Clouds']], 'Baby dinosaurs hatched out of eggs, like baby birds!', ['brachiosaurus', 'triceratops']),
    words('What did Brachiosaurus eat?', [['🌿', 'Leaves'], ['🍕', 'Pizza'], ['🐟', 'Fish']], 'Brachiosaurus ate leaves from the tops of tall trees!', ['brachiosaurus']),
  ],
  // Names, plant eaters and meat eaters, eggs, fossils
  '5-6': [
    pick('Which one is Stegosaurus?', 'stegosaurus', ['triceratops', 'ankylosaurus'], 'Stegosaurus had plates on its back and spikes on its tail!', { hideNames: true }),
    pick('Which one is Triceratops?', 'triceratops', ['trex', 'parasaurolophus'], 'Triceratops means three-horned face!', { hideNames: true }),
    pick('Which one is Parasaurolophus?', 'parasaurolophus', ['velociraptor', 'stegosaurus'], 'Parasaurolophus had a long crest on its head!', { hideNames: true }),
    pick('Which one was a big meat eater?', 'trex', ['triceratops', 'brachiosaurus'], 'T. rex ate meat. Its teeth were as big as bananas!'),
    pick('Which one had a club on its tail?', 'ankylosaurus', ['stegosaurus', 'parasaurolophus'], 'Ankylosaurus could swing its heavy tail club!'),
    pick('Which one had feathers?', 'velociraptor', ['ankylosaurus', 'triceratops'], 'Velociraptor had feathers, like a bird!'),
    words('What did Triceratops eat?', [['🌿', 'Plants'], ['🍖', 'Meat'], ['🐟', 'Fish']], 'Triceratops was a plant eater. It used its beak to snip plants!', ['triceratops']),
    words('What do we call dinosaur bones that turned to stone?', [['🦴', 'Fossils'], ['💎', 'Jewels'], ['🪨', 'Pebbles']], 'Fossils! We learn about dinosaurs by digging them up.', ['trex', 'stegosaurus']),
    words('Who digs up dinosaur fossils?', [['🧑‍🔬', 'A paleontologist'], ['👨‍🚒', 'A firefighter'], ['👩‍🍳', 'A chef']], 'A paleontologist is a scientist who studies fossils!', ['triceratops']),
    words('What did Pteranodon eat?', [['🐟', 'Fish'], ['🌿', 'Leaves'], ['🍎', 'Apples']], 'Pteranodon swooped over the sea to catch fish!', ['pteranodon']),
    order('Tap them from biggest to smallest!', ['brachiosaurus', 'triceratops', 'velociraptor'], 'Which one is the biggest?', 'Brachiosaurus was huge, and Velociraptor was small!', true),
  ],
  // Teeth and diet, armor and defense, sizes, what happened to them
  '7-8': [
    pick('Which one was NOT a dinosaur?', 'pteranodon', ['trex', 'stegosaurus'], 'Pteranodon was a flying reptile. It lived with the dinosaurs, but it was not one!'),
    pick('Which dinosaur had front legs longer than its back legs?', 'brachiosaurus', ['trex', 'stegosaurus'], 'Brachiosaurus had long front legs, like a giraffe!'),
    pick('Which one had a big curved claw on each foot?', 'velociraptor', ['triceratops', 'ankylosaurus'], 'Velociraptor held its big toe claw up off the ground to keep it sharp!'),
    pick('Which one had a hollow crest that may have made sounds?', 'parasaurolophus', ['triceratops', 'trex'], 'Air moved through its crest, maybe making a honk like a trumpet!'),
    words('What did plant eaters use to stay safe?', [['🛡️', 'Horns, spikes and armor'], ['🎈', 'Balloons'], ['🔦', 'Flashlights']], 'Horns, plates, spikes and armor helped them stay safe from meat eaters!', ['triceratops', 'ankylosaurus', 'stegosaurus']),
    words('How can scientists tell what a dinosaur ate?', [['🦷', 'From its teeth'], ['🎨', 'From its color'], ['👣', 'From its name']], 'Sharp teeth were for meat, and flat or peg teeth were for plants!', ['trex']),
    words('What probably made the dinosaurs die out?', [['☄️', 'A giant asteroid'], ['🌧️', 'Too much rain'], ['🦖', 'They got bored']], 'About 66 million years ago, a giant asteroid hit Earth and changed the weather everywhere.', ['trex', 'triceratops']),
    words('Did people live at the same time as dinosaurs?', [['❌', 'No, never'], ['✅', 'Yes, they did'], ['🤷', 'Only on weekends']], 'No! Dinosaurs were gone millions of years before the first people.', ['trex']),
    words('About how long was a T. rex?', [['🚌', 'As long as a school bus'], ['🚗', 'As long as a car'], ['🐕', 'As long as a dog']], 'T. rex was about 12 meters long, like a school bus!', ['trex']),
    order('Tap them from biggest to smallest!', ['brachiosaurus', 'trex', 'ankylosaurus', 'velociraptor'], 'Which one is the biggest?', 'Brachiosaurus was the giant here, and little Velociraptor was the size of a turkey!', true),
    pick('Which dinosaur lived at the same time as T. rex?', 'triceratops', ['stegosaurus', 'brachiosaurus'], 'T. rex and Triceratops lived at the same time, and in the same places!'),
  ],
  // Time periods, birds are dinosaurs, how fossils form, evidence
  '9-10': [
    words('Which animals alive today are dinosaurs?', [['🐦', 'Birds'], ['🐊', 'Crocodiles'], ['🦎', 'Lizards']], 'Birds are living dinosaurs! They come from small, feathered meat eaters.', ['velociraptor']),
    words('What are the three periods of the age of dinosaurs?', [['📜', 'Triassic, Jurassic, Cretaceous'], ['🧊', 'Ice Age, Stone Age, Iron Age'], ['🌅', 'Morning, noon and night']], 'Triassic, Jurassic, then Cretaceous. Together they are called the Mesozoic Era.', ['stegosaurus', 'trex']),
    pick('Which of these lived in the Jurassic, before the others?', 'stegosaurus', ['trex', 'triceratops'], 'Stegosaurus lived about 150 million years ago. T. rex came about 80 million years later!'),
    words('Who lived closer in time to T. rex?', [['🧒', 'Us, today'], ['🦕', 'Stegosaurus'], ['⚖️', 'Exactly the same']], 'Surprise! T. rex lived closer in time to us than to Stegosaurus.', ['trex', 'stegosaurus']),
    words('How does a bone become a fossil?', [['🪨', 'Minerals slowly turn it to stone'], ['🔥', 'Lava melts it'], ['❄️', 'It freezes forever']], 'Buried bones slowly fill with minerals from water and turn to stone, over millions of years.', ['trex', 'triceratops']),
    words('When did the last big dinosaurs die out?', [['⏳', 'About 66 million years ago'], ['📅', 'About 1,000 years ago'], ['🏛️', 'About 5,000 years ago']], 'About 66 million years ago, at the end of the Cretaceous.', ['trex']),
    words('Which continent had dinosaurs?', [['🌍', 'Every one, even Antarctica'], ['🇺🇸', 'Only North America'], ['🏝️', 'Only on islands']], 'Dinosaur fossils have been found on every continent, even icy Antarctica!', ['ankylosaurus']),
    words('Besides bones, which of these is a fossil too?', [['👣', 'Footprints'], ['🪶', 'A new feather'], ['🧸', 'A toy dinosaur']], 'Footprints, eggs and even dinosaur poop can become fossils, called trace fossils!', ['brachiosaurus']),
    pick('Which one was a sauropod, a giant long-necked plant eater?', 'brachiosaurus', ['parasaurolophus', 'ankylosaurus'], 'Sauropods were the biggest animals ever to walk on land!'),
    pick('Which one belonged to the duck-billed dinosaurs?', 'parasaurolophus', ['triceratops', 'velociraptor'], 'Duck-billed dinosaurs had hundreds of teeth for grinding plants!'),
    order('Tap them from oldest to youngest!', ['stegosaurus', 'trex'], 'Which one lived first?', 'Stegosaurus lived in the Jurassic, and T. rex near the end of the Cretaceous!'),
    words('Why do scientists think T. rex had a great sense of smell?', [['🧠', 'Its skull has big smell areas'], ['👃', 'We found its nose'], ['📷', 'Old photos']], 'Scans of T. rex skulls show huge parts of the brain for smelling!', ['trex']),
  ],
};
