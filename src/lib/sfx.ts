import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { isSoundEnabled } from './storage';

let correctPlayer: ReturnType<typeof createAudioPlayer> | null = null;
let wrongPlayer: ReturnType<typeof createAudioPlayer> | null = null;
let audioModeReady = false;

/**
 * iOS: by default a player switches the app's audio session off ~100ms after
 * it finishes. The narrator's voice shares that session, so every ding or pop
 * cut off whatever Kaiten was saying and could leave the next line silent.
 * Keep the session on for the whole app.
 */
export const KEEP_SESSION = { keepAudioSessionActive: true };

async function ensureAudioMode() {
  if (audioModeReady) return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: 'duckOthers',
  });
  audioModeReady = true;
}

async function play(player: ReturnType<typeof createAudioPlayer> | null) {
  if (!player) return;
  try {
    await player.seekTo(0);
  } catch {
    // ignore seek errors
  }
  player.play();
}

export async function playCorrectSfx(): Promise<void> {
  const enabled = await isSoundEnabled();
  if (!enabled) return;
  await ensureAudioMode();
  if (!correctPlayer) {
    correctPlayer = createAudioPlayer(require('../../assets/sfx/correct.wav'), KEEP_SESSION);
  }
  await play(correctPlayer);
}

export async function playWrongSfx(): Promise<void> {
  const enabled = await isSoundEnabled();
  if (!enabled) return;
  await ensureAudioMode();
  if (!wrongPlayer) {
    wrongPlayer = createAudioPlayer(require('../../assets/sfx/wrong.wav'), KEEP_SESSION);
  }
  await play(wrongPlayer);
}

/** Little effect sounds for things that move: a ticket landing in the jar, a star popping in */
const EFFECTS = {
  clink: () => require('../../assets/sfx/clink.wav'),
  pop: () => require('../../assets/sfx/pop.wav'),
  whoosh: () => require('../../assets/sfx/whoosh.wav'),
  /** Landing on an island */
  chime: () => require('../../assets/sfx/chime.wav'),
  /** Kaiten hopping */
  hop: () => require('../../assets/sfx/hop.wav'),
  /** A soft tick for buttons */
  tap: () => require('../../assets/sfx/tap.wav'),
  /** Hammer knocks: a camp piece being built */
  bonk: () => require('../../assets/sfx/bonk.wav'),
  /** Fish and frogs in the pond */
  splash: () => require('../../assets/sfx/splash.wav'),
  ribbit: () => require('../../assets/sfx/ribbit.wav'),
  /** A build finished */
  fanfare: () => require('../../assets/sfx/fanfare.wav'),
  /** The campfire */
  crackle: () => require('../../assets/sfx/crackle.wav'),
  /** The rocket taking off */
  whee: () => require('../../assets/sfx/whee.wav'),
  /** Sailing across the sea */
  waves: () => require('../../assets/sfx/waves.wav'),
  /** Parrots on Palm Island */
  squawk: () => require('../../assets/sfx/squawk.wav'),
  /** The volcano grumbling */
  rumble: () => require('../../assets/sfx/rumble.wav'),
};
export type Effect = keyof typeof EFFECTS;
const effectPlayers: Partial<Record<Effect, ReturnType<typeof createAudioPlayer>>> = {};

export async function playEffect(effect: Effect, volume = 0.7): Promise<void> {
  try {
    if (!(await isSoundEnabled())) return;
    await ensureAudioMode();
    let player = effectPlayers[effect];
    if (!player) {
      player = createAudioPlayer(EFFECTS[effect](), KEEP_SESSION);
      effectPlayers[effect] = player;
    }
    player.volume = volume;
    await play(player);
  } catch {
    // a missing sound never breaks the game
  }
}
