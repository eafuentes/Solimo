import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The child's own artwork from the Coloring Studio, kept per picture so a
 * half-finished drawing is waiting for them next time.
 */
const KEY = 'solimo_studio';

export interface StudioArt {
  fills: Record<string, string>;
  /** They tapped "I'm done!" at least once: shows a star in the gallery */
  done?: boolean;
}

export type StudioGallery = Record<string, StudioArt>;

export async function getStudioGallery(): Promise<StudioGallery> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StudioGallery) : {};
  } catch {
    return {};
  }
}

export async function saveStudioArt(pictureId: string, art: StudioArt): Promise<void> {
  const gallery = await getStudioGallery();
  gallery[pictureId] = art;
  await AsyncStorage.setItem(KEY, JSON.stringify(gallery));
}

export async function clearStudio(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
