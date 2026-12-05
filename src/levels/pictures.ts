import type { Picture } from '../core/levelgen';

/**
 * Hand-drawn pictures for chapter 1 (Varanasi Ghats). All original.
 * Keys: M magenta, P pink, S saffron, Y turmeric, G green, I indigo, B sky, R red,
 * K brown, D charcoal, F cream, W silver. '.' = empty.
 */
export interface PictureSpec extends Picture {
  lanes: number;
  slots: number;
  minShots: number;
  maxShots: number;
  /** Target random-player fail rate range for this slot in the curve. */
  target: [number, number];
}

export const CHAPTER_1: PictureSpec[] = [
  {
    // Tutorial level: one colour, one lane, so nothing can block and the track never fills.
    id: 'c1-00', name: 'Laddoo', lanes: 1, slots: 3, minShots: 14, maxShots: 18, target: [0, 0.05],
    rows: [
      '..YYYY..',
      '.YYYYYY.',
      'YYYYYYYY',
      'YYYYYYYY',
      'YYYYYYYY',
      'YYYYYYYY',
      '.YYYYYY.',
      '..YYYY..',
    ],
  },
  {
    // Teaches blocking: the saffron ring hides the yellow centre until it is painted.
    id: 'c1-01', name: 'Besan laddoo', lanes: 2, slots: 3, minShots: 6, maxShots: 12, target: [0.05, 0.3],
    rows: [
      '..YYYY..',
      '.YYSSYY.',
      'YYSYYSYY',
      'YSYYYYSY',
      'YSYYYYSY',
      'YYSYYSYY',
      '.YYSSYY.',
      '..YYYY..',
    ],
  },
  {
    id: 'c1-02', name: 'Patang', lanes: 2, slots: 3, minShots: 5, maxShots: 10, target: [0, 0.3],
    rows: [
      '....M.....',
      '...MMS....',
      '..MMMSS...',
      '.MMMMSSS..',
      'MMMMMSSSS.',
      '.IIIIYYY..',
      '..IIIYY...',
      '...IIY....',
      '....K.....',
      '...K.K....',
      '....K.....',
    ],
  },
  {
    id: 'c1-03', name: 'Cutting chai', lanes: 2, slots: 3, minShots: 5, maxShots: 10, target: [0.05, 0.4],
    rows: [
      '...B..B...',
      '..B..B....',
      '..........',
      '.WWWWWWWW.',
      '.WFFFFFFW.',
      '.WKKKKKKW.',
      '.WKKKKKKW.',
      '..WKKKKW..',
      '..WKKKKW..',
      '..WKKKKW..',
      '...WWWW...',
    ],
  },
  {
    id: 'c1-04', name: 'Aam', lanes: 3, slots: 3, minShots: 5, maxShots: 10, target: [0.1, 0.5],
    rows: [
      '......KG....',
      '.....KGGG...',
      '....K..GG...',
      '..SSSSSS....',
      '.SSYYYYSS...',
      'SSYYYYYYSS..',
      'SYYYYYYYYS..',
      'SYYYYYYYRS..',
      'SYYYYYYRRS..',
      '.SYYYYRRS...',
      '..SSSSSS....',
    ],
  },
  {
    id: 'c1-05', name: 'Diya', lanes: 2, slots: 4, minShots: 6, maxShots: 12, target: [0, 0.25],
    rows: [
      '......YY......',
      '.....YSSY.....',
      '.....YSSY.....',
      '......SS......',
      '..............',
      '.KKKKKKKKKKKK.',
      '..KSSSSSSSSK..',
      '...KKKKKKKK...',
      '....KKKKKK....',
    ],
  },
  {
    id: 'c1-06', name: 'Kamal', lanes: 3, slots: 3, minShots: 6, maxShots: 12, target: [0.15, 0.6],
    rows: [
      '.......M.......',
      '......MPM......',
      '......MPM......',
      '...M..MPM..M...',
      '...MM.MPM.MM...',
      '....MMMPMMM....',
      '.MM..MMPMM..MM.',
      '.MPMM.MPM.MMPM.',
      '..MPPMMPMMPPM..',
      '...MMPPPPPMM...',
      '....MMMMMMM....',
      '.GGGGGGGGGGGGG.',
      '..GGIIIIIIIGG..',
      '....IIIIIII....',
    ],
  },
  {
    id: 'c1-08', name: 'Mor pankh', lanes: 3, slots: 3, minShots: 6, maxShots: 12, target: [0.25, 0.7],
    rows: [
      '......GG......',
      '.....GBBG.....',
      '....GBIIBG....',
      '...GBIYYIBG...',
      '...GBIYYIBG...',
      '...GBIIIIBG...',
      '....GBBBBG....',
      '.....GGGG.....',
      '......GG......',
      '......KK......',
      '.....G.KG.....',
      '....G..K.G....',
      '...G...K..G...',
      '.......K......',
      '.......K......',
    ],
  },
  {
    id: 'c1-09', name: 'Rocket', lanes: 3, slots: 3, minShots: 6, maxShots: 12, target: [0.3, 0.75],
    rows: [
      '......RR......',
      '.....RRRR.....',
      '....RWWWWR....',
      '....WWWWWW....',
      '....WWBBWW....',
      '....WBIIBW....',
      '....WBIIBW....',
      '....WWBBWW....',
      '....WWWWWW....',
      '....WWWWWW....',
      '...RWWWWWWR...',
      '..RRWWWWWWRR..',
      '..RR.SSSS.RR..',
      '.....YSSY.....',
      '......YY......',
    ],
  },
  {
    id: 'c1-10', name: 'Billi', lanes: 3, slots: 3, minShots: 6, maxShots: 12, target: [0.3, 0.8],
    rows: [
      '.D..........D.',
      '.DD........DD.',
      '.DSD......DSD.',
      '.DSSDDDDDDSSD.',
      '.DSSSSSSSSSSD.',
      'DSSGGSSSSGGSSD',
      'DSSGDSSSSGDSSD',
      'DSSSSSSPSSSSSD',
      'DSSSSSDDDSSSSD',
      '.DSSSSSSSSSSD.',
      '..DDSSSSSSDD..',
      '....DDDDDD....',
    ],
  },
];
