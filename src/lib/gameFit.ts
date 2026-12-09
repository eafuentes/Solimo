import { createContext, useContext } from 'react';

/**
 * How much GameScrollContainer shrank the game to fit the screen (1 = not
 * at all). Anything that moves by screen distances (a dragged piece, a piece
 * gliding to its zone) divides by it, or it lands short inside the scaled view.
 */
export const GameFitContext = createContext(1);

export const useGameFit = () => useContext(GameFitContext);
