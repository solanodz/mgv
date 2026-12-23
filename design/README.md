# The workspace's design rules

The page where a person watches a draft and asks their agent for changes. Everything in it comes
from one thing that already works: the floating card a note is written in.

`node design/serve.mjs` serves the demo at http://localhost:4180.

## The idea

**The film lies on the table, and everything around it is a card.** There are no bars, sidebars or
dividing lines. A note, the player and the agent are the same object in different sizes, so
learning one is learning all of them. Only the film's name is written on the table itself.

## Rules

1. **One object.** Anything you act on, other than the film, is a card. The film's name isn't: it
   is text on the table, with nothing around it. A card never touches the window's edge
   or another card: 12px of table shows between them, 8px between the notes of the stack. If something needs a line to be told apart,
   it needs its own card.

2. **One anatomy.** From top to bottom: a _head_ (its mark, its subject in full ink, one detail in
   soft ink, one action at the end), a _well_ (where you write, or where an answer is), and its
   _feet_ (small keys on the left, the white key on the right). A card can leave parts out. It
   can't reorder them.

3. **Darker is in, lighter is out.** Table `#0e0e0c`, card `#1c1c19`. A well sinks into the card:
   `#111110`. A key rises from it: `#2a2a26`. Nothing else gets a background.

4. **Two corners.** 14px outside, 9px for all that is inside. Pins keep their pointed corner,
   since they point at something.

5. **Resting or in hand.** A resting card has its edge and a short shadow. Only the card being
   written has the deep one, so there is never more than one.

6. **A card opens next to its subject and never covers it.** It takes the side that hides the least
   of what else could be picked. A note on a scene or a moment is about time, not a place: it opens
   over the agent's card, so all of the film can be seen while it is written.

7. **A saved card folds, it doesn't disappear.** It travels to its place in the stack, and goes
   back to its subject when it is opened again. It is one card in two places.

8. **Blue is the person.** What they picked, wrote or marked, on the film, on the scenes and in the
   stack. The interface never uses it to decorate or to ask for a click.

9. **Green is the agent's word.** Only on something it has already done. While it works it has no
   color, and red is only for what failed.

10. **One white key on screen.** It is the next step. While a note is open it is _Save_; when it
    closes it is _Send_. The other one waits as a common key.

11. **Movement answers the hand.** Opening takes 130ms, from 0.97. Folding takes 320ms, because it
    says where the card went. Nothing moves by itself but the film. With reduced motion, cards
    appear in place.

12. **Few words, and the film's own.** 13px for what labels, 15px for what is written. The film's
    name is the only thing in the display face. Things are called what they say on screen ("6,000+"),
    never by their id. Sentence case, no colons, seconds with one decimal.

## Tokens

| Token     | Value                                              | For                            |
| --------- | -------------------------------------------------- | ------------------------------ |
| `--table` | `#0e0e0c`                                          | What everything lies on        |
| `--card`  | `#1c1c19`                                          | Every card                     |
| `--well`  | `#111110`                                          | Writing, answers, the timeline |
| `--key`   | `#2a2a26`                                          | Keys, and scenes in their well |
| `--edge`  | `#3a3a35`                                          | A card's 1px edge              |
| `--ink`   | `#f2f1ec`                                          | Subjects, text, the white key  |
| `--soft`  | `#a3a29b`                                          | Details                        |
| `--you`   | `#1a6dff`, `#5b95ff` for lines                     | The person                     |
| `--done`  | `#5fe08f`                                          | The agent, once it is done     |
| Inside    | 10px of padding, 8px between parts, keys 34px high | 44px high by touch             |
| Resting   | `0 0 0 1px --edge, 0 2px 6px rgb(0 0 0 / .25)`     | Cards on the table             |
| In hand   | the same, and `0 18px 48px rgb(0 0 0 / .42)`       | The card being written         |

## On a phone

The film stays at the top and the cards stack under it, with the same anatomy. The card in hand
rises from the bottom edge, the one place where a card touches the window.
