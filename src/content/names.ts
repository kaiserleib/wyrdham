/** Hero names, drawn without repeats within a reign. Each fits in 10 characters. */
export const HERO_NAMES = {
  huscarl: [
    'Wulfgar',
    'Hild',
    'Godric',
    'Osgar',
    'Leofric',
    'Beorn',
    'Eadwulf',
    'Burghild',
    'Aldhelm',
    'Ceolwyn',
    'Oswin',
    'Wynflaed',
  ],
  hunter: [
    'Eadgyth',
    'Aelfwyn',
    'Cyneric',
    'Mildrith',
    'Wyn',
    'Tata',
    'Leofrun',
    'Wigmund',
    'Sunngifu',
    'Eadric',
    'Tola',
    'Hunfrith',
  ],
} as const;

/** Bynames a hero earns at level 3, e.g. "Hild the Bold". */
export const BYNAMES = [
  'the Bold',
  'Wolfsbane',
  'Ironside',
  'the Unburnt',
  'Wightbane',
  'Ettinsbane',
  'Twice-Bitten',
  'the Unhurried',
] as const;
