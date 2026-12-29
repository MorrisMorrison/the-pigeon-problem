import { DAY } from './sprites';

/** The day palette, plus colours for people, cats, coins and cloth. */
export const COLOURS = {
  ...DAY,
  h: '#5a3a2c', f: '#f0c3a0', F: '#d9a27e', u: '#4a6fa5', U: '#365581',
  y: '#ffd45e', Y: '#c98f2a', c: '#e8a04c', C: '#c97f33', e: '#2f9f8c', v: '#d8dbe6', R: '#d9452c',
};
export type Colours = typeof COLOURS;

/** Hair and clothes of the guests. */
export const OUTFITS: Colours[] = [
  COLOURS,
  { ...COLOURS, h: '#e0b45c', u: '#c25b78', U: '#96425b' },
  { ...COLOURS, h: '#2b2b3a', f: '#a8714f', u: '#4f8a5f', U: '#3a6a48' },
  { ...COLOURS, h: '#b9b7c4', u: '#e4dac8', U: '#a89f92' },
  { ...COLOURS, h: '#8c4a37', u: '#8a63b0', U: '#684788' },
  { ...COLOURS, h: '#3a2a22', f: '#c98f68', u: '#e0a03c', U: '#a8742a' },
];

/** Small enough that two hundred of them still read as a crowd. */
export const LOCAL = {
  walkA: ['.....kk..', '....kddk.', '.k..kdroo', 'kdkkkttk.', '.kdgggtk.', '..kgddgk.', '...kggk..', '...o..o..'],
  walkB: ['.....kk..', '....kddk.', '.k..kdroo', 'kdkkkttk.', '.kdgggtk.', '..kgddgk.', '...kggk..', '....oo...'],
  flyA: ['..kk.......', '..kggk.....', '.k.kggkkk..', 'kdkkgggdrk.', '.kdggggtkoo', '...kkkkk...'],
  flyB: ['.k.....kkk.', 'kdkkkkkddrk', '.kdgggggtoo', '..kgddkkk..', '..kdk......', '...k.......'],
  breakfast: [
    '...s..s.......', '..s..s........', '...s..s..nnn..', '.wwwwww.nbnbn.', '.wbbbbwwnnnnn.', '.wwwwwww.nnn..',
    '.wwwwww.......', '..wwww..wwwww.', 'kkkkkkkkkkkkkk', 'krwrwrwrwrwrwk', 'kwrwrwrwrwrwrk', 'kkkkkkkkkkkkkk', '.kb........bk.', '.kk........kk.',
  ],
  planter: [
    '...t...t..t...', '.t.tt.tt.tt.t.', '.tttttttttttt.', 'tttktttttkttt.', '.tttttktttttt.', 'kkkkkkkkkkkkkk',
    'knnnnnnnnnnnnk', 'kbbbbbbbbbbbbk', 'kbbbbbbbbbbbbk', 'kkkkkkkkkkkkkk',
  ],
  sprinkler: [
    '....sssss...', '...s..s..s..', '......k.....', '...kkkkkkk..', '..koooooook.', '...kkkkkkk..', '.....kk.....',
    '.....kk.....', '....kttk....', '...kttttk...', '..kttttttk..', '..kkkkkkkk..',
  ],
  radio: [
    '..........s...', '.........s....', '........s.....', '.kkkkkkkkkkkk.', 'krrrrrrrrrrrrk', 'krkkkkrrwwwwrk',
    'krkddkrrwkwwrk', 'krkddkrrrrrrrk', 'krkkkkrrorrork', 'krrrrrrrrrrrrk', '.kkkkkkkkkkkk.', '..kk......kk..',
  ],
  twigs: ['...n....b.....', '.b..bn.n..n...', '..nbbnbbnbb.b.', 'bbnnbbnnbbnnb.'],
  eggs: [
    '..ww..........', '.wwww..ww..ww.', '.wwwwlwwwwlwww', 'wwwwwlwwwwlwww', 'bwwwwlwwwwlwwb', 'nbnnbbnnbbnnbn', 'bnbbnnbbnnbbnb',
    'nbnnbbnnbbnnbn', '.nbbnnbbnnbbn.', '..bnbbnbbnbb..',
  ],
  hatched: [
    '..kk......kk..', '.kllk....kllk.', '.klrloo..klrlo', '.kllk.....kllk', '.kllkk...kkllk', 'nbnnbbnnbbnnbn', 'bnbbnnbbnnbbnb',
    'nbnnbbnnbbnnbn', '.nbbnnbbnnbbn.', '..bnbbnbbnbb..',
  ],
  /** Seen from the front and from behind. The one from the side is in SPRITES. */
  chairFront: ['.kkkkkkkk.', '.knnnnnnk.', '.kbnnnnbk.', '.knnnnnnk.', '.kkkkkkkk.', 'knnnnnnnnk', 'knnnnnnnnk', 'kbbbbbbbbk', 'kkkkkkkkkk', 'kbk....kbk', 'kkk....kkk'],
  chairBack: ['.kkkkkkkk.', '.knnnnnnk.', '.kbbbbbbk.', '.knnnnnnk.', '.kbbbbbbk.', '.knnnnnnk.', '.kkkkkkkk.', '.kbk..kbk.', '.kkk..kkk.'],
  table: [
    '....kkkkkk....', '..kkwwwwwwkk..', '.kwwwkkwwwwwk.', 'kwwwkobowwwwwk', 'kwwwwkkwwwkwwk', '.kvwwwwwwwwvk.', '..kkvvvvvvkk..',
    '....kkkkkk....', '......kk......', '......kk......', '....kkkkkk....',
  ],
  cafe: [
    '.kkkkkkkkkkkkkk.', 'krrwwrrwwrrwwrrk', 'krrwwrrwwrrwwrrk', 'krrwwrrwwrrwwrrk', 'kRRvvRRvvRRvvRRk', '.kkkkkkkkkkkkkk.', '.knnnnnnnnnnnnk.', '.knkkkknnkkkknk.',
    '.knkssknnkyyknk.', '.knkssknnkyyknk.', '.knksoknnkkkknk.', '.knkssknnnnnnnk.', '.kbkssktttttbbk.', '.kkkkkkkkkkkkkk.',
  ],
  /** Three spaces. The cars are drawn on top. */
  lot: ['kkkkkkkkkkkkkkkk', ...Array<string>(12).fill('kddddwddddwddddk'), 'kkkkkkkkkkkkkkkk'],
  gullA: ['.kk........kk.', 'kwwk......kwwk', '.kwwk.kk.kwwk.', '..kwwkwwkwwk..', '...kwwwwwwkYY.', '....kwwwwwk...', '.....kkkkk....'],
  gullB: ['......kk......', '.kkk.kwwk.kkk.', 'kvwwkwwwwkwwvk', '.kvwwwwwwwwYY.', '..kkwwwwwkk...', '....kkkkk.....', '..............'],
  kite: ['.......kk.......', '......kbbk......', '.....kbnnbk.....', '.kkkkbnnnnbkkkk.', 'kbbbbnnkknnbbbbk', '.kkbnnnnnnnnbkk.', '...kkbnnnnbkk...', '.....kbnnbk.....', '......kbbk......', '.......kk.......', '.......r........', '........r.......', '.......k........', '......kkk.......'],
  parasol: ['.......k........', '....kkkkkkk.....', '..kkrrwwwrrkk...', '.krrrwwwwwrrrk..', 'kwrrrwwwwwrrrwk.', 'kwwkkkkkkkkkwwk.', '.kk....k....kk..', '.......k........', '.......k........', '.......k........', '.......k........', '.......k........', '.....kkkkk......'],
  cake: ['......rr......', '.....krrk.....', '...kkwwwwkk...', '..kwwwwwwwwk..', '..krrrrrrrrk..', '..kyyyyyyyyk..', '.kkkkkkkkkkkk.', 'kwwwwwwwwwwwwk', 'kkkkkkkkkkkkkk', '.knbnnnnnnbnk.', '.knbnnnnnnbnk.', '.knbnnnnnnbnk.', '.kkkkkkkkkkkk.'],
  bin: ['...kkkk...', '.kkeeeekk.', 'keeeeeeeek', 'kkkkkkkkkk', '.keteetek.', '.keteetek.', '.keteetek.', '.keteetek.', '.keteetek.', '.keteetek.', '.kkkkkkkk.'],
  binFull: ['....w.....', '..w.nn.w..', '.wnkwwyknw', 'kwynwwnwyk', 'kkkkkkkkkk', '.keteetek.', '.keteetek.', '.keteetek.', '.keteetek.', '.keteetek.', '.kkkkkkkk.'],
  happy: ['........kk..', '.......kr...', '.kkkkkkrkkk.', '.kyyyyyryyk.', '..kyyyryyk..', '...kyyyyk...', '....kyyk....', '.....kk.....', '.....kk.....', '.....kk.....', '...kkkkkk...'],
  // His closet: a narrow door, a bucket and a broom.
  janitor: ['kkkkkkkkkk......', 'kbbbbbbbbk..kk..', 'kbnnnnnnbk..kn..', 'kbnkkkknbk..kn..', 'kbnkwwknbk..kn..', 'kbnkkkknbk..kn..', 'kbnnnnnnbk..kn..', 'kbnnnnnybk..kn..', 'kbnnnnnnbk.kknk.', 'kbnnnnnnbkkyyyyk', 'kbnnnnnnbkkyYyYk', 'kbbbbbbbbkkYyYyk', 'kkkkkkkkkk.kkkk.'],
  broom: ['..k', '..n', '..n', '..n', '..n', '..n', '.kn', 'kyy', 'kyY', 'kYy'],
  cup: ['kkkk.', 'kwwkk', 'kwwkk', 'kkkk.'],
  hose: ['...kkkkkkk...', '..keeeeeeek..', '.keekkkkkeek.', '.kek.....kek.', '.kek.....kek.', '.keekkkkkeek.', '..keeeeeeek..', '...kkkkkkk...', '..kk.....kk..'],
  cushion: ['.kkkkkkkkkkkk.', 'krrrrrrrrrrrrk', 'krrRrrrrrRrrrk', '.kkkkkkkkkkkk.'],
  catNap: ['..k..k........', '.kckkck.......', '.kccccck......', '.kkcckck..kk..', '.kcoocckkkkCk.', '..kccccccccCCk', '..kcCccCccCcck', '..kccccccccck.'],
  catRunA: ['...........k.k.', 'k..........kckk', 'kk.kkkkkkkkcccc', '.kkccCccCcccokk', '..kcccccccccck.', '..kckkkkkkkck..', '.kck......kck..'],
  catRunB: ['...........k.k.', '.k.........kckk', 'kk.kkkkkkkkcccc', 'k.kccCccCcccokk', '..kcccccccccck.', '...kckk.kkck...', '....kck.kck....'],
  guestA: ['...kkkk...', '..khhhhk..', '..khffhk..', '..kffffk..', '...kffk...', '..kuuuuk..', '.kuuuuuuk.', '.kfuuuufk.', '..kUUUUk..', '..kbkkbk..', '..kbkkkk..', '..kk......'],
  guestB: ['...kkkk...', '..khhhhk..', '..khffhk..', '..kffffk..', '...kffk...', '..kuuuuk..', '.kuuuuuuk.', '.kfuuuufk.', '..kUUUUk..', '..kbkkbk..', '..kkkkbk..', '......kk..'],
  guestSide: ['...kkkk....', '..khhhhk...', '..khhffk...', '..khffff...', '...kffk....', '..kuuuk....', '..kuuuukk..', '..kuuuuffk.', '..kUUUUUUk.', '...kkkkUUk.', '......kbbk.', '......kkkk.'],
  guestFront: ['...kkkk...', '..khhhhk..', '..khffhk..', '..kffffk..', '...kffk...', '..kuuuuk..', '.kfuuuufk.', '.kUUUUUUk.', '.kUUkkUUk.', '.kbbkkbbk.', '.kkk..kkk.'],
  guestBack: ['...kkkk...', '..khhhhk..', '..khhhhk..', '..khhhhk..', '...kffk...', '..kuuuuk..', '.kuuuuuuk.', '.kuuuuuuk.'],
  coin: ['..kkkkk..', '.kyyyyyk.', 'kyywwyyYk', 'kywyyyyYk', 'kywyyyyYk', 'kyyyyyyYk', 'kyyyyyYYk', '.kYYYYYk.', '..kkkkk..'],
  clap: ['.....k..k.....', '..w.kfkkfk.w..', '...kfkffkfk...', '.wkfkffffkfkw.', '..kfffffffffk.', '..kffffffffFk.', '..kfffffffFk..', '...kffffFFk...', '....kkkkkk....', '....kuuuuk....', '....kkkkkk....'],
  scrub: ['..........kk..', '.........knnk.', '........knnk..', '.......knnk...', '......knnk....', '..kkkknnk.....', '.kbnnnnk......', '.kkkkkkkk.....', '.kwwswwswk....', '..kwswwswwk...', '..kwwkwwkwk...', '...kk.kk.kk...'],
  sell: ['.kkkkkk.......', '.kyyyyykk.....', '.kykkyyyYk....', '.kykkyyyyYk...', '.kyyyykkyyYk..', '.kyyykyyyyyYk.', '..kyyykkyyyyYk', '...kyyyykyyYk.', '....kykkyyYk..', '.....kyyyYk...', '......kyYk....', '.......kk.....'],
  disinfect: ['.....kkkk...', '.....kwwk...', '...kkkkkk...', '..kyk.......', '..kkkkkkkk..', '.kvvvvvvvvk.', '.kvwwwwwwvk.', '.kvwttttwvk.', '.kvwtwwtwvk.', '.kvwttttwvk.', '.kvwwwwwwvk.', '.kvvvvvvvvk.', '..kkkkkkkk..'],
  turn: ['....kkkkk..k..', '...kwwwwwkkwk.', '..kwwkkkwwwwk.', '.kwwk...kwwwk.', '.kwk...kwwwwk.', '.kwk....kkkkk.', '.kwk..........', '.kwwk....kwk..', '..kwwkkkkwwk..', '...kwwwwwwk...', '....kkkkkk....'],
} as const;
