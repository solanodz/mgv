---
"@repo/agent": minor
"@repo/render": minor
---

A small fix is small for the agent too. It changes a film by sending only the pieces of code that change, and fixes a sketch without sending the others again, which aren't played again either: before, a note about one scene made it write the whole film once more. If film.tsx is changed by hand, the next draft is made from it as it is, where it used to render the version before without a word.
