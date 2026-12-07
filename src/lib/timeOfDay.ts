import { useEffect, useState } from 'react';

/**
 * The meadow follows the clock: sunset in the late afternoon, and at night
 * the sky turns dark blue, the moon comes out, fireflies blink and the
 * campfire glows.
 */
export type TimeOfDay = 'day' | 'sunset' | 'night';

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours();
  if (h >= 19 || h < 6) return 'night';
  if (h >= 17) return 'sunset';
  return 'day';
}

/** The time of day, checked once a minute */
export function useTimeOfDay(): TimeOfDay {
  const [t, setT] = useState<TimeOfDay>(() => timeOfDay());
  useEffect(() => {
    const id = setInterval(() => setT(timeOfDay()), 60000);
    return () => clearInterval(id);
  }, []);
  return t;
}

/** Sky band colors behind the top buttons */
export const SKY: Record<TimeOfDay, string> = {
  day: '#BDEBFF',
  sunset: '#FFC48A',
  night: '#1E2A5A',
};

/** A tint laid over the meadow */
export const TINT: Record<TimeOfDay, string | null> = {
  day: null,
  sunset: 'rgba(255, 120, 40, 0.14)',
  night: 'rgba(16, 24, 80, 0.36)',
};
