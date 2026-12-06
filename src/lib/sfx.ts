import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { isSoundEnabled } from './storage';

let correctPlayer: ReturnType<typeof createAudioPlayer> | null = null;
let wrongPlayer: ReturnType<typeof createAudioPlayer> | null = null;
let audioModeReady = false;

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
    correctPlayer = createAudioPlayer(require('../../assets/sfx/correct.wav'));
  }
  await play(correctPlayer);
}

export async function playWrongSfx(): Promise<void> {
  const enabled = await isSoundEnabled();
  if (!enabled) return;
  await ensureAudioMode();
  if (!wrongPlayer) {
    wrongPlayer = createAudioPlayer(require('../../assets/sfx/wrong.wav'));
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
};
export type Effect = keyof typeof EFFECTS;
const effectPlayers: Partial<Record<Effect, ReturnType<typeof createAudioPlayer>>> = {};

export async function playEffect(effect: Effect, volume = 0.7): Promise<void> {
  try {
    if (!(await isSoundEnabled())) return;
    await ensureAudioMode();
    let player = effectPlayers[effect];
    if (!player) {
      player = createAudioPlayer(EFFECTS[effect]());
      effectPlayers[effect] = player;
    }
    player.volume = volume;
    await play(player);
  } catch {
    // a missing sound never breaks the game
  }
}
