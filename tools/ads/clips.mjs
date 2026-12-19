// Ad clip definitions for capture.mjs. `shire` and `t` are the dev jump (`?shire=&t=`:
// the expert bot plays the reign up to that second before the first frame), `pre` the
// seconds played unrecorded after it, `len` the seconds recorded (a reign that ends
// sooner stops the clip). `seed` defaults to 'moment', the seed the Dev moments in
// docs/design.md are tuned to. `cues` run in the page at `at` seconds after the skip with
// the `__ad` handle (world, pin): e.g.
//   cues: [{ at: 3, run: '(ad) => { ad.world().commands.push({ type: "doom", id: "fyrd" }); }' }]
// The five game clips are the five Dev moments.
export const CLIPS = {
  // The first winter falling on a young burh.
  winter: { shire: 'meadowham', t: 44, pre: 0, len: 10 },
  // A grown street of crofts in summer.
  street: { shire: 'meadowham', t: 200, pre: 1, len: 10 },
  // A summer raid landing.
  raid: { shire: 'saltmere', t: 140, pre: 0, len: 12 },
  // Skarde Redsail ashore.
  skarde: { shire: 'saltmere', t: 336, pre: 0, len: 14 },
  // Hrimfang over the burh.
  wyrm: { shire: 'wyrmfell', t: 336, pre: 0, len: 14 },
  // The title screen from its first frame, for the end card (frames only).
  title: { scene: 'TitleScene', len: 6 },
  // Music bed: one song from its first beat, no game sounds (`audio.wav` only).
  bed: { song: 'theme', len: 30 },
};
