# Voice lines for the janitor

Put recordings into this folder. The game finds them by their name when it is built, nothing else has to be changed.

- Name: occasion and number of the line, for example `sweep-1.mp3`. All lines are in `../voices.ts`.
- Format: mp3, ogg, wav or m4a. mp3 at 64 to 96 kbit/s, mono, is plenty.
- Length: one to four seconds. Cut the silence at the start.

| File | When | Line now |
|---|---|---|
| `hired-1`, `hired-2` | he has just been hired | "I was told there would be a chair." / "Fine. But I do not do ceilings." |
| `sweep-1` to `sweep-5` | he starts sweeping something | "Again?" / "I cleaned this yesterday." / "They do this on purpose." / "Nobody look at me." / "It is always this one." |
| `nest-1`, `nest-2` | he clears a nest | "That is a nest. That costs extra. It does not, but it should." / "Eggs. Of course there are eggs." |
| `break-1` (recorded) | every time his break starts | "Ehne roochen." |
| `back-1`, `back-2` | his break is over | "Right." / "It did not clean itself, then." |
| `closet-1`, `closet-2` | his own closet is dirty | "My closet. My own closet." / "This is personal now." |
| `flock-1`, `flock-2` | a flock arrives | "I hear wings. I hear overtime." / "I am not paid enough for this one." |
| `won-1`, `won-2` | the level is won | "Clean. Take a picture, it will not last." / "I am going home." |
| `lost-1`, `lost-2` | the level is lost | "I would like it noted that I warned you." / "I am keeping the broom." |

The words are only suggestions: change or add lines in `../voices.ts`, in the same order as the numbers.
