// @ts-nocheck: a Node build script, not app code
// Inventory of everything Kaiten can say, in sentences. Mirrors the games'
// speech logic: when a game's wording changes, change it here too.
// Run: node scripts/voice/inventory.mjs  (writes scripts/voice/lines.json)
import * as Num from '@/components/games/NumbersGame';
import * as Pat from '@/components/games/PatternsGame';
import * as Logic from '@/components/games/LogicGame';
import * as Sort from '@/components/games/SortingGame';
import * as Shp from '@/components/games/ShapesGame';
import * as Col from '@/components/games/ColoringGame';
import { generateShapeQuestions } from '@/lib/questionGen/shapes';
import { PICTURES, MIXES, OPPOSITES, STUDIO_CRAYONS, CRAYONS } from '@/components/games/coloring/pictures';
import * as KL from '@/lib/kaitenLines';
import { SPELLING_CHALLENGES, SPELLING_CHALLENGES_78, getCharacterPool } from '@/components/games/writing/letterPaths';
import { BUILDS, CITY_BLOCKS } from '@/lib/camp';
import { STICKERS } from '@/lib/stickers';
import { PRIZES } from '@/lib/prizes';
import { ISLANDS } from '@/lib/islandMeta';
import { ISLAND_FRIENDS } from '@/lib/islandGrowth';
import { toSpeakable } from '@/lib/speech';
import { lineKey } from '@/lib/voiceLines';
import { voiceSentences } from '@/lib/kaitenVoice';
import { SPACE_QUESTIONS, BODIES, LANDING_SPOTS } from '@/lib/space';
import { DINO_QUESTIONS, DINOS } from '@/lib/dinos';
import { PICTURES_5, PICTURES_7, PICTURES_10 } from '@/lib/pixelPictures';
import { STRENGTH_LINES } from '@/lib/weekly';
import * as fs from 'fs';

type Mood = 'praise' | 'calm';
const lines: Array<[string, Mood, string]> = [];
const add = (t: string, mood: Mood = 'calm', src = '') => lines.push([t, mood, src]);
const BANDS = ['3-4', '5-6', '7-8', '9-10'] as const;
const ROUNDS = 400;
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const SUCC = ['Yay!', 'Yes!', 'Nice!', 'Awesome!', 'Cool!', 'Wow!', 'Amazing!', 'You did it!', 'Super!', 'Fantastic!'];
const correct = (label: string, src: string) => add(`${cap(label)}! ${SUCC.join(' ')}`, 'praise', src);
const wrong = (label: string, q: string, src: string) => add(`That's ${label}. ${q}`, 'calm', src);

// ── Games ──
const X = (m: any) => m.__inv;
for (const b of BANDS) {
  // Numbers
  for (let r = 1; r <= ROUNDS; r++) {
    for (const q of X(Num).buildNumbersQuestions(b, r)) {
      const spoken = q.voiceText ?? q.text;
      add(spoken, 'calm', 'numbers');
      for (const o of q.options) o.correct ? correct(o.label, 'numbers') : wrong(o.label, spoken, 'numbers');
    }
  }
  // Patterns
  for (let r = 1; r <= ROUNDS; r++) {
    for (const q of X(Pat).buildPatternQuestions(b, r)) {
      const spoken = X(Pat).spokenPattern(q.pattern, q.text);
      add(spoken, 'calm', 'patterns');
      for (const o of q.options) o.correct ? correct(o.label, 'patterns') : wrong(o.label, spoken, 'patterns');
    }
  }
  for (const q of X(Logic).QUESTIONS[b]) {
    add(q.instruction, 'calm', 'logic');
    for (const o of q.options) o.correct ? correct(o.label, 'logic') : wrong(o.label, q.instruction, 'logic');
  }
  for (const q of X(Sort).QUESTIONS[b]) {
    add(q.instruction, 'calm', 'sorting');
    for (const o of q.items) o.correct ? correct(o.label, 'sorting') : wrong(o.label, q.instruction, 'sorting');
  }
  for (const q of [...X(Shp).QUESTIONS[b], ...generateShapeQuestions(b)]) {
    add(q.text, 'calm', 'shapes');
    for (const o of q.options) o.correct ? correct(o.name, 'shapes') : wrong(o.name, q.text, 'shapes');
  }
  // Coloring
  for (const p of PICTURES) {
    for (const id of p.quest ?? []) {
      const r = p.regions.find((x: any) => x.id === id)!;
      const prompt = X(Col).promptFor(r, b);
      add(prompt, 'calm', 'coloring');
      correct(r.color, 'coloring');
      for (const c of Object.keys(CRAYONS)) if (c !== r.color) wrong(c, prompt, 'coloring');
      for (const o of p.regions) {
        if (o.id === id) continue;
        add(`You already colored ${o.name.toLowerCase()}! Now find ${r.name.toLowerCase()}.`, 'calm', 'coloring');
        add(`That's ${o.name.toLowerCase()}! Find ${r.name.toLowerCase()}.`, 'calm', 'coloring');
      }
    }
  }
  // Writing
  for (const c of getCharacterPool(b)) {
    add(c.instruction, 'calm', 'writing');
    add(c.hint, 'calm', 'writing');
  }
}
for (const s of [...SPELLING_CHALLENGES, ...SPELLING_CHALLENGES_78]) {
  add(s.instruction, 'calm', 'writing');
  add(s.word, 'calm', 'writing');
}
for (const c of Object.keys(CRAYONS)) add(c, 'calm', 'coloring');
for (const c of STUDIO_CRAYONS) add(c.name, 'calm', 'studio');
add('rainbow', 'calm', 'studio');
add('Pick a crayon first!', 'calm', 'coloring');
add("Now color the rest any way you like! When you're all done, tap the green button!", 'calm', 'coloring');
add('All done? Tap the green button!', 'calm', 'coloring');
add('Look carefully! Remember where they are.', 'calm', 'memory');
add('Find the matching pairs!', 'calm', 'memory');
add('Match the treasure chests!', 'calm', 'memory');
for (const h of [
  'Try adding the numbers together!', 'Try taking the small number away from the big one!', 'Try multiplying the numbers!',
  'Think about how many times one number fits into the other!', 'Look carefully at both numbers. Which one is more?',
  'Try splitting the big number into equal parts!', 'Try counting each one slowly!', 'Take your time and think about it!',
]) add(h, 'calm', 'numbers');
for (const l of KL.GENERIC_ENCOURAGEMENT) add(l, 'calm', 'generic');
for (const l of KL.GENERIC_SUCCESS) add(l, 'praise', 'generic');
for (const g of KL.RECORDABLE_GROUPS) for (const l of g.lines) add(l, /Right|row|Quest/.test(g.title) ? 'praise' : 'calm', 'generic');
for (let n = 1; n <= 20; n++) add(String(n), 'calm', 'count');

// Planet Explorer and space
for (const b of BANDS) {
  for (const q of SPACE_QUESTIONS[b]) {
    add(q.text, 'calm', 'planets');
    add(q.fact, 'calm', 'planets');
    if (q.kind === 'order') {
      add(q.hint, 'calm', 'planets');
      for (const id of q.order) add(BODIES.find((x) => x.id === id)!.name, 'calm', 'planets');
    } else {
      for (const o of q.options) o.correct ? correct(o.label, 'planets') : o.body ? wrong(o.label, q.text, 'planets') : add(`Hmm, not that one. ${q.text}`, 'calm', 'planets');
    }
  }
}
for (const body of BODIES) {
  for (const h of [body.hello.young, body.hello.old]) {
    add(h, 'calm', 'space');
    add(`${h} Let's explore!`, 'praise', 'space');
  }
  if (LANDING_SPOTS.includes(body.id)) add(`You got the ${body.name} stamp! Where should we fly next? Tap a planet!`, 'praise', 'space');
}
for (const l of [
  'You got every stamp! You visited the whole solar system! Here are 30 bonus tickets, space explorer!',
  'Where should we fly next? Tap a planet!',
  "Whoa, we're in space! Tap a planet, and we'll fly there in our rocket!",
  'We visited everywhere! Fly anywhere you like!',
  'Back in space! Tap a planet to fly there!',
  'Our Rocket! Win pieces on the trail, and we can fly to space!',
]) add(l, 'calm', 'space');
for (const l of ['Here we go! Up, up to space!', 'Back home to Earth!', 'Hooray! We built a Rocket! Tap it to fly to space!']) add(l, 'praise', 'space');

// ── Dinosaur Valley ──
for (const b of BANDS) {
  for (const q of DINO_QUESTIONS[b]) {
    add(q.text, 'calm', 'dinos');
    add(q.fact, 'calm', 'dinos');
    if (q.kind === 'order') {
      add(q.hint, 'calm', 'dinos');
      for (const id of q.order) add(DINOS.find((x) => x.id === id)!.name, 'calm', 'dinos');
    } else {
      for (const o of q.options) o.correct ? correct(o.label, 'dinos') : o.dino ? wrong(o.label, q.text, 'dinos') : add(`Hmm, not that one. ${q.text}`, 'calm', 'dinos');
    }
  }
}
for (const d of DINOS) {
  for (const h of [d.hello.young, d.hello.old]) add(`${h} Let's learn about it!`, 'praise', 'dinos');
}
for (const l of [
  'You got every bone stamp! You are a real paleontologist! Here are 30 bonus tickets!',
  'Which dinosaur should we visit next?',
  'Which dirt pile should we dig next?',
  'Hooray! You did it! Which dirt pile should we dig next?',
  "Welcome to Dinosaur Valley! Fossils are hiding under the dirt. Tap a dirt pile, and I'll walk there!",
  'Hello again, dinosaurs! Tap one to visit it!',
  'Back in Dinosaur Valley! Tap a dirt pile to dig, or a dinosaur to visit!',
  "Let's dig! Tap the dirt three times!",
]) add(l, 'calm', 'dinos');
for (const l of [
  "I'm the king of the castle! And look, the gate opens to Dinosaur Valley! Let's go!",
  'Hooray! We built a Castle! Tap it, and we can go through the gate to Dinosaur Valley!',
]) add(l, 'praise', 'dinos');

// ── Kaiten notices a strength (end of a quest) ──
for (const l of STRENGTH_LINES) add(l, 'praise', 'weekly');

// ── Picture Puzzles ──
for (const l of [
  'Tap the glowing squares to make a picture!',
  'Copy the little picture! Tap the squares to make the same one.',
  'Find the hidden picture! The numbers tell you how many squares in a row to fill.',
  "What's hiding here? Let's find out!",
  'Tap the glowing squares!',
  'Oops! That square stays empty. Look at the little picture!',
  'Oops! That square stays empty. Check the numbers!',
  'Stuck? Tap the light bulb for a hint!',
  'Look at this row!', 'Look at this column!', "Here's one!",
]) add(l, 'calm', 'pixels');
for (const p of [...PICTURES_5, ...PICTURES_7, ...PICTURES_10]) {
  add(`You did it! It's ${p.said}!`, 'praise', 'pixels');
  add(p.fact, 'calm', 'pixels');
}

// ── World and screens ──
const islands = ISLANDS.map((i: any) => i.islandName);
for (const name of islands) {
  add(`Let's play ${name} again!`, 'calm', 'world');
  add(`Let's go to ${name}!`, 'calm', 'world');
  add(`Let's go on an adventure! Tap a stop, and I'll walk there. How about ${name}?`, 'calm', 'home');
  add(`Bonus trail! Tap a stop, and I'll walk there. How about ${name}?`, 'calm', 'home');
  add(`We made it to Palm Island! Tap a stop, and I'll walk there. How about ${name}?`, 'calm', 'palm');
}
for (let left = 1; left <= 8; left++) {
  add(`It's locked! Finish ${left} more ${left === 1 ? 'stop' : 'stops'} to open it!`, 'calm', 'world');
  const g = left === 1 ? 'One more game' : `${left} more games`;
  add(`Yay! ${g}, and we can open the treasure chest!`, 'calm', 'home');
  add(`Yay! ${g}, and we can open the volcano treasure chest!`, 'calm', 'palm');
}
add('Bonus trail! Three new games, and one more treasure chest!', 'praise', 'home');
for (const l of [
  "We did everything today! Follow me to camp, and let's build with your new piece! Come back tomorrow for new treasure!",
  'We did everything today! Open the backpack, and put your new town piece on the meadow! Come back tomorrow for new treasure!',
  'We did everything today! You can play in our meadow. Come back tomorrow for a new adventure!',
  'Want more? Tap the treasure chest for a bonus trail!',
  "You found the treasure! Now tap the boat, and let's sail to Palm Island!",
  'You did all the games! Follow me to the treasure chest!',
  'Come back tomorrow for a new treasure!',
  "Come back tomorrow for a new treasure! Now let's sail to Palm Island!",
  "You found the Palm Island treasure! Let's tap the boat and sail home!",
  'You did all the games! Follow me to the treasure chest by the volcano!',
  "Come back tomorrow for a new treasure! Let's sail home!",
  "Psst! Let's build something! Tap the hammer at my camp!",
  "It's night time! Look, fireflies!", 'The sun is going down. So pretty!',
  "Welcome to my camp! Let's build something!", 'The pond! Tap the frog!',
  'The meadow is full! Drag something back into the backpack first.', 'Back in the backpack!',
  'Shh! This is where we sleep. Zzz!', 'So warm and toasty! Marshmallows!', 'Tap a house to build it on the meadow!',
  'The volcano! Tap it!', 'Rumble rumble! A sleepy volcano!', 'Pick any island to explore!', 'Back home we go!',
  'Tap the hammer! Bonk, bonk, bonk!',
  'Welcome to the coloring studio! Pick a picture to color.', 'Tap again to start over.',
  'Color something first! Pick a crayon and paint the picture.',
  'A rare shiny sticker is hiding here!', 'Keep exploring to find this one!',
  "Hi! I'm Kaiten, and this is Little Buddy! Let's go on an adventure, play games, and build a town together!",
  'How old are you? Pick your age so we can choose the best island quests for you!',
  "You're all set! Tap a stop on the trail, and I'll walk there with you!",
]) add(l, 'calm', 'world');
for (const l of [
  'Off to Palm Island! Hold on tight!', 'Three, two, one, blast off!', 'Hello from up here! I can see everything!',
  "I'm the king of the castle!", 'Whoa! I went all the way to space!', 'Yay! Tap the hammer to build more!',
  'Yay! Play the trail games to win more pieces!', 'Wow! You found a hidden ticket!',
  "Wow, you colored every part! Tap I'm done to show it off!", 'What a beautiful picture! Show it to a grown-up!',
]) add(l, 'praise', 'world');
for (const b of BUILDS) {
  add(`We got a new ${b.name}! Open the backpack to build it!`, 'calm', 'camp');
  for (const p of b.pieces) add(`Let's add the ${p}! Tap the hammer three times!`, 'calm', 'camp');
  add(`Hooray! We built a ${b.name}! Tap it!`, 'praise', 'camp');
  add(`Our ${b.name}! Play the trail games to win a piece for it!`, 'calm', 'camp');
  add(`A ${b.name} piece! Tap it to build!`, 'calm', 'camp');
  add(`Treasure! 15 tickets, and a ${b.name} piece for my camp!`, 'praise', 'chest');
  add(`Treasure! 15 tickets, and a ${b.name} piece! Let's sail home and build it!`, 'praise', 'chest');
}
add("Treasure! 15 tickets, and a piece for my camp! Now let's sail to Palm Island!", 'praise', 'chest');
add("Treasure! You found 15 bonus tickets! Now let's sail to Palm Island!", 'praise', 'chest');
add("Treasure! You found 15 bonus tickets! Let's sail home!", 'praise', 'chest');
const things = [...CITY_BLOCKS.map((c: any) => c.name), ...STICKERS.map((s: any) => s.name), ...PRIZES.map((p: any) => p.name)];
for (const c of CITY_BLOCKS) {
  add(`A ${c.name}! Play a game on the trail to get it!`, 'calm', 'camp');
  add(`A ${c.name}! Tap it three times to build it!`, 'calm', 'camp');
  add(`You built a ${c.name}!`, 'praise', 'camp');
}
for (const n of things) {
  add(`The ${n} is already out on the meadow!`, 'calm', 'camp');
  add(`${n}!`, 'calm', 'camp');
}
for (const s of STICKERS) {
  add(s.name, 'praise', 'stickers');
  add(`Wow! A super rare shiny ${s.name}!`, 'praise', 'stickers');
  add(`You found a new sticker! A ${s.name}!`, 'praise', 'stickers');
  for (let n = 2; n <= 9; n++) add(`Another ${s.name}! Now you have ${n}!`, 'praise', 'stickers');
  const whats = [`a super rare shiny ${s.name}`, `a new ${s.name} sticker`, `another ${s.name}`];
  for (const w of whats) {
    for (const c of CITY_BLOCKS) add(`You did it! You got ${w}! And a new ${c.name} for our town!`, 'praise', 'questEnd');
    for (const t of [2, 4, 6, 10, 15, 18, 20, 21, 23, 25, 26, 28, 31]) add(`You did it! You got ${w}! And ${t} tickets!`, 'praise', 'questEnd');
  }
}
for (const p of PRIZES) {
  const n = p.name.toLowerCase();
  add(`The ${n} is on your island!`, 'calm', 'shop');
  add(`Get the ${n} for ${p.cost} tickets? Tap again!`, 'calm', 'shop');
  add(`Hooray! The ${n} is yours! It's on your island now!`, 'praise', 'shop');
  add(`Saving for the ${n}! You need ${p.cost} more tickets. Play a quest to win more!`, 'calm', 'shop');
}
for (const p of PICTURES) {
  add(`Let's color ${p.title}! Pick a crayon, then paint with your finger!`, 'calm', 'studio');
}
for (let n = 1; n <= 10; n++) add(`Win ${n} more sticker${n === 1 ? '' : 's'} on the islands to open this picture!`, 'calm', 'studio');
for (let t = 2; t <= 40; t++) add(`You won ${t} tickets!`, 'praise', 'tickets');
for (let t = 0; t <= 300; t += 5) add(`Welcome to the explorer shop! You have ${t} tickets.`, 'calm', 'shop');
void ISLAND_FRIENDS;

// ── Sentences ──
const sentences = (t: string) => voiceSentences(toSpeakable(t));
const out = new Map<string, { text: string; mood: Mood; srcs: Set<string>; uses: number }>();
for (const [t, mood, src] of lines) {
  for (const s of sentences(t)) {
    const k = lineKey(s);
    const e = out.get(k) ?? { text: s, mood, srcs: new Set(), uses: 0 };
    if (mood === 'praise') e.mood = 'praise';
    e.srcs.add(src);
    e.uses++;
    out.set(k, e);
  }
}
const list = [...out.entries()].map(([key, e]) => ({ key, text: e.text, mood: e.mood, srcs: [...e.srcs] }));
fs.writeFileSync(process.argv[2], JSON.stringify(list.sort((a, b) => a.key.localeCompare(b.key)), null, 1));
const chars = list.reduce((a, e) => a + e.text.length, 0);
const bySrc: Record<string, [number, number]> = {};
for (const e of list) { const s = e.srcs[0]; bySrc[s] ??= [0, 0]; bySrc[s][0]++; bySrc[s][1] += e.text.length; }
console.log('sentences', list.length, 'chars', chars);
console.log(bySrc);
