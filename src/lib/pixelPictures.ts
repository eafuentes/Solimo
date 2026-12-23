/**
 * The pictures hidden in Picture Puzzles, drawn square by square.
 *
 * Each row is a string: '.' is an empty square, a letter is a filled square
 * in that color. Every picture is checked by scripts/pixels/check.ts: same
 * row lengths, known colors, and (for the number puzzles of ages 7+) that it
 * can be solved by thinking alone, without guessing.
 */

export const PIXEL_COLORS: Record<string, string> = {
  R: '#EF4444', // red
  O: '#F97316', // orange
  Y: '#FACC15', // yellow
  G: '#22C55E', // green
  D: '#15803D', // dark green
  B: '#3B82F6', // blue
  L: '#7DD3FC', // light blue
  P: '#F472B6', // pink
  V: '#8B5CF6', // violet
  N: '#92400E', // brown
  T: '#D6A56B', // tan
  K: '#334155', // dark
  C: '#FDE68A', // cream
  S: '#94A3B8', // gray
};

export interface PixelPicture {
  id: string;
  /** Said when it appears: "It's a heart!" */
  said: string;
  rows: string[];
  /** One short true thing about it, said after the picture appears (ages 5+) */
  fact: string;
}

const pic = (id: string, said: string, fact: string, rows: string[]): PixelPicture => ({ id, said, rows, fact });

/** 5 by 5: the little ones' glowing squares, copying, and the first number puzzles */
export const PICTURES_5: PixelPicture[] = [
  pic('heart', 'a heart', 'Your heart beats about one hundred thousand times every day!', [
    '.R.R.',
    'RRRRR',
    'RRRRR',
    '.RRR.',
    '..R..',
  ]),
  pic('tree', 'a tree', 'Trees make the fresh air we breathe!', [
    '..D..',
    '.DGD.',
    'DGGGD',
    '..N..',
    '..N..',
  ]),
  pic('fish', 'a fish', 'Fish breathe underwater with their gills!', [
    '.....',
    '.OO.O',
    'OOOOO',
    '.OO.O',
    '.....',
  ]),
  pic('mushroom', 'a mushroom', 'Mushrooms are not plants. They are fungi!', [
    '.RRR.',
    'RYRYR',
    'RRRRR',
    '.TTT.',
    '.TTT.',
  ]),
  pic('star', 'a star', 'Our Sun is a star too. It is the closest one to us!', [
    '..Y..',
    '.YYY.',
    'YYYYY',
    '.YYY.',
    '.Y.Y.',
  ]),
  pic('sailboat', 'a sailboat', 'Sailboats move with the wind, no engine needed!', [
    '..RR.',
    '..RRR',
    '..N..',
    'NNNNN',
    '.NNN.',
  ]),
  pic('umbrella', 'an umbrella', 'Umbrellas were first made to block the sun, not the rain!', [
    '.VVV.',
    'VVVVV',
    '..N..',
    '..N..',
    '.NN..',
  ]),
  pic('apple', 'an apple', 'Apples float in water, because they are part air!', [
    '..D..',
    '.RRR.',
    'RRRRR',
    'RRRRR',
    '.RRR.',
  ]),
  pic('flower', 'a flower', 'Bees visit flowers to drink their sweet nectar!', [
    '.PPP.',
    'PPYPP',
    '.PPP.',
    '..G..',
    '.GGG.',
  ]),
  pic('icecream', 'an ice cream', 'Ice cream melts fast, so eat it quick!', [
    '.PPP.',
    'PPPPP',
    '.TTT.',
    '..T..',
    '..T..',
  ]),
  pic('mug', 'a mug', 'Hot cocoa is made from cocoa beans, the same beans as chocolate!', [
    'BBB..',
    'BBBBB',
    'BBB.B',
    'BBBBB',
    'BBB..',
  ]),
  pic('rocket5', 'a rocket', 'Rockets go so fast they can fly all the way to space!', [
    '..R..',
    '.LLL.',
    '.LBL.',
    '.LLL.',
    'R.O.R',
  ]),
  pic('cherries', 'cherries', 'Cherries grow on trees, two by two!', [
    '...D.',
    '..D.D',
    '.D..D',
    'RR.RR',
    'RR.RR',
  ]),
  pic('house', 'a house', 'Some houses are made of wood, and some of bricks!', [
    '..R..',
    '.RRR.',
    'RRRRR',
    '.YNY.',
    '.YNY.',
  ]),
  pic('duck', 'a duck', 'Ducks have waterproof feathers, so they stay dry in the pond!', [
    '.YY..',
    'YYYO.',
    '.YYYY',
    '.YYYY',
    '..YY.',
  ]),
  pic('car', 'a car', 'The first cars were slower than a bicycle!', [
    '.....',
    '.BB..',
    'BBBBB',
    'BBBBB',
    '.K.K.',
  ]),
  pic('cactus', 'a cactus', 'A cactus stores water inside, so it can live in the desert!', [
    '..G..',
    'G.G.G',
    'GGGGG',
    '..G..',
    '.TTT.',
  ]),
  pic('sun', 'the sun', 'The Sun is so big that a million Earths could fit inside it!', [
    'Y.Y.Y',
    '.YYY.',
    'YYYYY',
    '.YYY.',
    'Y.Y.Y',
  ]),
];

/** 7 by 7 */
export const PICTURES_7: PixelPicture[] = [
  pic('cat', 'a cat', 'Cats sleep for most of the day, up to sixteen hours!', [
    '.K...K.',
    '.KK.KK.',
    '.KKKKK.',
    'KYKKKYK',
    'KKKKKKK',
    '.KKPKK.',
    '..KKK..',
  ]),
  pic('butterfly', 'a butterfly', 'Butterflies taste with their feet!', [
    'VV...VV',
    'VVV.VVV',
    'VPVKVPV',
    '.VVKVV.',
    'VVVKVVV',
    'VV.K.VV',
    '.......',
  ]),
  pic('house7', 'a house', 'Long ago, some people built houses out of snow, called igloos!', [
    '...R...',
    '..RRR..',
    '.RRRRR.',
    'RRRRRRR',
    '.TTTTT.',
    '.TLTNT.',
    '.TTTNT.',
  ]),
  pic('owl', 'an owl', 'Owls can turn their heads almost all the way around!', [
    '.N...N.',
    'NNNNNNN',
    'NYYNYYN',
    'NNNONNN',
    'NTTTTTN',
    '.NTTTN.',
    '..N.N..',
  ]),
  pic('tulip', 'a tulip', 'Tulips keep growing even after they are picked!', [
    '.P.P.P.',
    '.PPPPP.',
    '.PPPPP.',
    '..PPP..',
    '...G...',
    'GG.G.GG',
    '.GGGGG.',
  ]),
  pic('whale', 'a whale', 'The blue whale is the biggest animal that ever lived!', [
    '.......',
    '...L...',
    '..L.L..',
    '.BBBB.B',
    'BBBBBBB',
    'BKBBBB.',
    '.BBBB..',
  ]),
  pic('crown', 'a crown', 'Crowns are worn by kings and queens!', [
    '.......',
    'Y..Y..Y',
    'YY.Y.YY',
    'YYYYYYY',
    'YRYBYRY',
    'YYYYYYY',
    '.......',
  ]),
  pic('strawberry', 'a strawberry', 'Strawberries wear their seeds on the outside!', [
    '..D.D..',
    '...D...',
    '.RRRRR.',
    'RRYRYRR',
    'RRRRRRR',
    '.RYRRR.',
    '..RRR..',
  ]),
  pic('rocket7', 'a rocket', 'Astronauts float inside a rocket, because there is no gravity pulling them down!', [
    '...R...',
    '..LLL..',
    '..LBL..',
    '..LLL..',
    '.RLLLR.',
    'RR.O.RR',
    '...O...',
  ]),
  pic('snowman', 'a snowman', 'No two snowflakes are ever exactly the same!', [
    '..KKK..',
    '.KKKKK.',
    '..LLL..',
    '..LOL..',
    '.LLLLL.',
    'LLLLLLL',
    '.LLLLL.',
  ]),
  pic('pine', 'a pine tree', 'Pine trees stay green all winter long!', [
    '...Y...',
    '..GGG..',
    '.GGRGG.',
    '..GGG..',
    '.GGGBG.',
    'GGGGGGG',
    '...N...',
  ]),
  pic('anchor', 'an anchor', 'An anchor holds a ship still, so the waves can not carry it away!', [
    '...K...',
    '..K.K..',
    '...K...',
    '.KKKKK.',
    '...K...',
    'K..K..K',
    '.KKKKK.',
  ]),
];

/** 10 by 10: the big puzzles */
export const PICTURES_10: PixelPicture[] = [
  pic('heart10', 'a big heart', 'A hummingbird heart beats more than one thousand times a minute!', [
    '..........',
    '.RRR..RRR.',
    'RRPRRRRRRR',
    'RPRRRRRRRR',
    'RRRRRRRRRR',
    '.RRRRRRRR.',
    '..RRRRRR..',
    '...RRRR...',
    '....RR....',
    '..........',
  ]),
  pic('cat10', 'a cat', 'A group of kittens is called a kindle!', [
    '.K......K.',
    '.KK....KK.',
    '.KKKKKKKK.',
    'KKKKKKKKKK',
    'KKYKKKKYKK',
    'KKKKKKKKKK',
    'KKKKPPKKKK',
    '.KKKKKKKK.',
    '..KKKKKK..',
    '...K..K...',
  ]),
  pic('penguin', 'a penguin', 'Penguins can not fly, but they swim super fast!', [
    '...KKKK...',
    '..KKKKKK..',
    '..KYKKYK..',
    '..KKOOKK..',
    '.KKCCCCKK.',
    'KKCCCCCCKK',
    'K.CCCCCC.K',
    '..CCCCCC..',
    '..KCCCCK..',
    '..OO..OO..',
  ]),
  pic('rocket10', 'a rocket', 'The first person to go to space was Yuri Gagarin, in 1961!', [
    '....RR....',
    '...RLLR...',
    '...LLLL...',
    '...LBBL...',
    '...LBBL...',
    '...LLLL...',
    '..RLLLLR..',
    '.RRLLLLRR.',
    '.R..OO..R.',
    '....OO....',
  ]),
  pic('mushroom10', 'a mushroom', 'The biggest living thing on Earth is a giant mushroom underground!', [
    '...RRRR...',
    '.RRYRRRRR.',
    'RRRRRRYRRR',
    'RYRRRRRRYR',
    'RRRRRRRRRR',
    '...TTTT...',
    '...TTTT...',
    '...TTTT...',
    '..TTTTTT..',
    'GGGGGGGGGG',
  ]),
  pic('butterfly10', 'a butterfly', 'A caterpillar turns into a butterfly inside a chrysalis!', [
    '.VV....VV.',
    'VVVV..VVVV',
    'VPPV..VPPV',
    'VVVVKKVVVV',
    '.VVVKKVVV.',
    '..VVKKVV..',
    '.VVVKKVVV.',
    'VPPVKKVPPV',
    'VVVV..VVVV',
    '.VV....VV.',
  ]),
  pic('xmastree', 'a holiday tree', 'People have decorated trees for winter holidays for hundreds of years!', [
    '....YY....',
    '...GGGG...',
    '..GGRGGG..',
    '...GGGG...',
    '..GGGGBG..',
    '.GGGGGGGG.',
    '..GGGGGG..',
    '.GGYGGGGG.',
    'GGGGGGGRGG',
    '....NN....',
  ]),
  pic('sailboat10', 'a sailboat', 'The oceans cover most of our planet!', [
    '....R.....',
    '....RR....',
    '....RRR...',
    '....RRRR..',
    '....RRRRR.',
    '....N.....',
    'NNNNNNNNNN',
    '.NNNNNNNN.',
    '..NNNNNN..',
    'LLLLLLLLLL',
  ]),
  pic('owl10', 'an owl', 'Owls fly without a sound, so they can sneak up on mice!', [
    '.N......N.',
    '.NN....NN.',
    '.NNNNNNNN.',
    'NNCCNNCCNN',
    'NCKCNNCKCN',
    'NNCCNNCCNN',
    'NNNNOONNNN',
    '.NTTTTTTN.',
    '.NTTTTTTN.',
    '..OO..OO..',
  ]),
  pic('snowman10', 'a snowman', 'Snow is made of tiny ice crystals!', [
    '....KK....',
    '...KKKK...',
    '..KKKKKK..',
    '...LLLL...',
    '...LOLL...',
    '..RRRRRR..',
    '.LLLLLLLL.',
    '.LLLKLLLL.',
    '.LLLLLLLL.',
    '..LLLLLL..',
  ]),
  pic('car10', 'a car', 'Electric cars run on batteries, like a giant toy!', [
    '..........',
    '...BBBBB..',
    '..BLLBLLB.',
    '.BBBBBBBBB',
    'BBBBBBBBBB',
    'BBBBBBBBBB',
    '.KK....KK.',
    '.KK....KK.',
    '..........',
    '..........',
  ]),
  pic('fish10', 'a fish', 'Some fish can glow in the dark, deep in the ocean!', [
    '..........',
    '....YYY...',
    '..OOOOOO.O',
    '.OKOOOOOOO',
    'OOOOOOOOO.',
    '.OOOOOOOOO',
    '..OOOOOO.O',
    '....YYY...',
    '..........',
    '..........',
  ]),
];

export const solutionOf = (p: PixelPicture): boolean[][] => p.rows.map((row) => [...row].map((ch) => ch !== '.'));
export const colorAt = (p: PixelPicture, r: number, c: number): string | null => {
  const ch = p.rows[r][c];
  return ch === '.' ? null : PIXEL_COLORS[ch] ?? '#334155';
};
