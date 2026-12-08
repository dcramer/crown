# r13: the Company of Zeroes' buildings, the spec's moves only (branch r13-bld-coin, against main c0464393)

The Company stays the reference. Only the rows of DISTINCTNESS ("Buildings: what each must show at 1×") that asked for something changed, all in `src/pixel/hero/coin.ts`:
- **Bolt Yard (range):** a pale target butt (13 px, straw rim, team ring, madder bull, bolts in it) on a splayed trestle, standing clear of the shed. The shed is 5 px narrower to make room. The old butt was 11 px of straw behind the home stake, invisible at 1×. The crossbow sign went with the stake, and the chain pennant flies from a pike behind the butt.
- **Powder Store (siege):** a hooped iron bombard (a narrow chamber, a flared mouth with the bore dark) on chocks in a team-painted trough, cocked up past the bank's east foot. The kegs move to the west side. The bank's flanks run out less far, so the gun stands clear.
- **Muster Post (barracks):** the crossbar standard (the HQ's mark, on a pole nearly as tall) is replaced by the chain pennant that every camp building flies, on the east corner pole. Its drawn height goes from 66 to 60 px, so the HQ (96) is 1.6× it (main: 1.45×).
- **Counting House (hall tier):** the strongroom on wheels: an iron-strapped oak box with a barred slit and a brass padlock, in place of chests heaped in a cart. The Fortified Camp's stockade was already there.
- **Kept:** HQ Camp, Tallyhouse, Remount Lines, Drake Pens, Armourer's Wagon, Watch Wagon, Cook Tent and Pavise. The construction and strike frames are drawn from the same painters.

Plates (main above or left, the branch below or right):
- `flat-black-1x.png`, `flat-black-3x.png`: every building in flat black, labelled by role.
- `sprites-1x.png`, `sprites-3x.png`: the built frames in raw colour.
- `colour-1x-{day,night}.png`, `colour-3x-{day,night}.png`: every building spawned round the HQ in game, through the game's grade, zoomed out and at the default zoom.
- `base-{day,night}.png`: an AI base at 14 minutes (`land-shot.mjs`, coin vs horn, seed 7). These are live runs, so the two bases differ.

Stature is unchanged: no canvas `top` moved. teamcheck and `--cb` flag 0 of 25 (the Powder Store's team share is 3%, carried by the gun's trough).
