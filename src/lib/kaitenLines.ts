/**
 * Everything Kaiten says that is always the same words. Kept in one place so
 * the games and the Parent Corner's voice recorder share them: a line the
 * child records here is played instead of the computer voice.
 */

/** What the explorers say and show when the child answers */
export const CHEERS: Array<[string, string]> = [
  ['🎉', 'Yes! You got it!'],
  ['⭐', 'Wow, super!'],
  ['🙌', 'High five!'],
  ['👏', 'Great job, explorer!'],
  ['💯', 'Nailed it!'],
];

export const NUDGES: Array<[string, string]> = [
  ['🤔', 'Hmm… try again!'],
  ['💪', 'You can do it!'],
  ['🧭', 'Almost! Look again.'],
];

/** Tap the explorers: they play back. Some lines are Little Buddy's. */
export const TAP_LINES: Array<[string, string]> = [
  ['😆', 'Hehe, that tickles!'],
  ['👶', 'Goo goo! Little Buddy says hi!'],
  ['🙌', 'High five, explorer!'],
  ['🧭', "Let's find treasure!"],
  ['🤸', 'Boing boing!'],
  ['👶', 'Ba-ba! Little Buddy wants to play!'],
  ['🎒', 'My backpack is full of snacks!'],
  ['🐸', 'Ribbit! Just kidding, I am not a frog.'],
  ['⭐', 'You are my favorite explorer!'],
  ['👶', 'Hee hee! Do it again!'],
];

/** Answers in a row: the explorers get more and more excited */
export const STREAK_LINES: Record<number, [string, string]> = {
  3: ['🔥', "Three in a row! You're on fire!"],
  5: ['🤩', 'Five in a row! Super explorer!'],
  8: ['🏆', 'Eight in a row! Unstoppable!'],
};

export const IDLE_LINE: [string, string] = ['🐢', 'Take your time!'];

/** Pattern-style encouragement (no label context needed) */
export const GENERIC_ENCOURAGEMENT = [
  'Nice try! You can do it!',
  'So close! Keep going!',
  'Great effort! Try again!',
  "You've got this!",
  'Almost there! Give it another go!',
  'Boop! Let’s try again!',
  'Ooh, close! Try once more!',
  'Keep going! You’re doing great!',
  'Let’s give it another go!',
  'Nice effort! Try again!',
];

export const GENERIC_SUCCESS = [
  'Yes! Correct!',
  'Nice! You got it!',
  'Yay! Perfect!',
  'Awesome job!',
  'Cool! You did it!',
  'Wow! Great job!',
  'Amazing! Nailed it!',
  'Fantastic! Keep going!',
];

/** Said when the child made mistakes but kept going — praise the persistence */
export const PERSISTENCE_MESSAGES = [
  'You kept trying, and you did it! That is how explorers learn!',
  'Some were tricky, but you never gave up! Amazing!',
  'Wow, you worked hard! Your brain is growing!',
];

/** Varied celebration messages so every session feels fresh */
export const CELEBRATION_MESSAGES = [
  'Wonderful! Great job! You are a star!',
  'Amazing work! You did fantastic today!',
  'Incredible! You are so smart!',
  'Brilliant! You nailed it!',
  'Super job! You are a champion!',
  'Wow! That was awesome!',
  'You rock! What a great session!',
];

export interface RecordableGroup {
  title: string;
  emoji: string;
  lines: string[];
}

/** For the recorder, in the order a family is most likely to hear them */
export const RECORDABLE_GROUPS: RecordableGroup[] = [
  { title: 'When you tap Kaiten', emoji: '😆', lines: TAP_LINES.map((l) => l[1]) },
  { title: 'Right answers', emoji: '🎉', lines: [...CHEERS.map((l) => l[1]), ...GENERIC_SUCCESS] },
  { title: 'In a row', emoji: '🔥', lines: Object.values(STREAK_LINES).map((l) => l[1]) },
  {
    title: 'Try again',
    emoji: '💪',
    lines: [...NUDGES.map((l) => l[1]), ...GENERIC_ENCOURAGEMENT, IDLE_LINE[1]],
  },
  { title: 'Quest done', emoji: '🏆', lines: [...CELEBRATION_MESSAGES, ...PERSISTENCE_MESSAGES] },
];
