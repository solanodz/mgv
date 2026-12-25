import { soundCatalog } from "@repo/schema";

// How a film is written as code: what get_film_craft gives the agent before it sketches. The
// style is motion graphics: the page's own type, shapes, colors and components, designed to
// move, one continuous piece. Kept in step with @repo/video's code-kit and the brand module.

export const CRAFT = `# Writing a film as motion graphics

A film here is motion graphics made of one web page's material: its words set in its own faces, its colors, its components redrawn to act, its pictures and videos. Or of what the person gave: see With no page, and Editing their video. It is designed to move. It is not a slideshow of screenshots, and not a template.

The bar: a film as good as one a skilled motion designer would write by hand in Remotion from the same page. Write it the way they would.

## With no page

Where this guide says the page, read what the person asked and gave. \`colors\` and \`type\` are the look the film was started with, in plain faces; \`components\` and \`radius\` are empty. The film is made of their videos, their pictures and the words of the story they kept. With nothing but words, it is type, shapes and drawings of your own in inline SVG that act out what is said. Never bring in a brand, a logo or a figure nobody gave.

## Editing their video

The video is the film. Its \`meta\` takes the frame and the length they asked for (the video's own, unless they said otherwise), and it plays from the first frame to the last, with its sound, in one \`OffthreadVideo\` at the root of the film that no beat interrupts. Beats are stretches of that video: a sketch plays its own stretch, with \`trimBefore\` at the frame it starts.

What you add serves what is seen: look_at_video says when and where each thing appears. Put words where the picture is empty, never over a face or over what is being shown, and give them an ink that reads on that part of the picture (a soft shade under them if it needs one). To put a word behind someone or something, see Behind the person. Add only what they asked for: no title, logo or closing of your own.

## The file

One TSX module, film.tsx (a sketch has the same shape, only shorter):

\`\`\`tsx
import { AbsoluteFill, useCurrentFrame, interpolate, Img, OffthreadVideo, Sequence } from "remotion";
import { EXPO, MOVE, progress, mix, Rise, pop } from "cutside:kit";
import { colors, type, asset, files, components } from "cutside:brand";

export const meta = { durationInFrames: 750, fps: 30, width: 1920, height: 1080 };
// The person's story, beat by beat, then the ending: the ids of their beats, in order.
export const beats = [
  { id: "the-promise", from: 0, to: 128 },
  { id: "the-week", from: 128, to: 336 },
  // …
  { id: "ending", from: 680, to: 750 },
];

export default function Film() {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ background: colors.ground }}>{/* … */}</AbsoluteFill>;
}
\`\`\`

It may import only these modules:
- \`react\`;
- \`remotion\`: AbsoluteFill, Sequence, Img, OffthreadVideo, Loop, interpolate, interpolateColors, Easing, spring, useCurrentFrame, useVideoConfig;
- \`cutside:kit\`;
- \`cutside:brand\`.

Anything else is refused. Draw everything else yourself: with divs, CSS and inline SVG.

Every frame is a pure function of \`useCurrentFrame()\`. Don't use timers, state that changes over time, Math.random or fetch.

### cutside:brand

The page you are making the film of:
- \`colors\`: \`{ ground, ink, headingInk, accent, grounds[], inks[] }\`. Use \`grounds\` and \`inks\` exactly as the page pairs them: text on a ground takes the ink the page sets on it.
- \`type\`: \`{ heading, headingWeight, text }\`. These are the page's families, already loaded. Set every word in them.
- \`radius\`: the page's corners.
- \`components\`: each one's \`{ id, kind, text, png, html }\`. Its words are \`text\`. read_component gives its parts, its HTML file and its picture, to redraw it.
- \`files\`: \`{ images[], videos[], components[], footage[] }\`, what the extraction holds; \`footage\` is what the person gave.
- \`layers\`: the videos separate_video took apart, by their file: \`layers["footage/talk-1a2b3c4d.mp4"]\`. See Behind the person.
- \`captions\`: what is said in the videos with a transcript (add_transcript), by their file: \`captions["footage/talk-1a2b3c4d.mp4"]\`, with its \`lines\`, each a list of words \`{ text, from, to }\` in seconds of the video. See Captions.
- \`cuts\`: what the person cut out of those same videos, by their file: \`cuts["footage/talk-1a2b3c4d.mp4"]\`. With nothing cut it is there too. See Cuts.
- \`asset(path)\`: the address of a file of the extraction, such as \`asset("videos/abc.webm")\`, \`asset("footage/talk-1a2b3c4d.mp4")\` (a video the person gave), \`asset("components/card-ax6.png")\` or \`asset("logo.svg")\`. Every picture and video goes through \`asset\`.

### cutside:kit

Helpers, none required:
- Easings: \`EXPO\` (arriving), \`MOVE\` (crossing the frame), \`INOUT\`, \`OUT\`, \`IN\`, \`BACK\` (a small overshoot) and \`LINEAR\`.
- \`progress(frame, from, to, easing = EXPO)\`: a number from 0 to 1, clamped.
- \`mix(a, b, t)\`: the number between two.
- \`lerpRect(a, b, t)\`: the box between two, each \`{ x, y, w, h, r }\` (r is its corners). \`place(rect)\` gives that box as a style: \`{ position: "absolute", left, top, width, height, borderRadius }\`.
- \`useEnter(from, duration = 30, rise = 28)\`: a style, \`{ opacity, transform, filter }\`: rises in out of a slight blur.
- \`<Rise text="…" from={0} stagger={4} duration={28} style={…} />\`: an inline span, its words rising out of their own line one after another.
- \`pop(frame, from, origin = "left bottom")\`: a style, \`{ opacity, transform, transformOrigin }\`: a message arriving over 18 frames.
- \`<Sound id="whoosh-medium-soft" from={96} volume={0.5} rate={1} />\`: a sound effect from a frame. See Sound.
- \`<Layered video={layers["…"]}>…</Layered>\`: a video with what you put between its background and who is in it. See Behind the person.
- \`<Captions of={captions["…"]} />\`: what is said, written as it is said. See Captions.
- \`cutting(cuts["…"], { durationInFrames, fps })\` and \`<WithCuts by={talk}>…</WithCuts>\`: a video of someone talking, without what the person cut. See Cuts.
- \`<Zoom of={layers["…"]} look={[0.5, 0.3]} on={[[84, 170]]}>…</Zoom>\`: moves in gently on someone talking, on the phrases that matter, and back out. See Moving in.
- \`useSafeArea()\`: what the apps the person publishes on cover from each side. See Where it is published.
- \`<Drawn from="card-ax6">…</Drawn>\`: wraps a component you redrew in code, so the frames know it is that component of the page. It takes no room. Use it on every redrawn component: a beat is checked for showing its material.

## Motion graphics, the craft

### Type is the lead actor

Set the page's own sentences big, in its faces, and give each line a way of arriving:
- words rising out of a mask;
- a highlight drawn under the key words, in the accent;
- a word swapped in place;
- a line that writes itself.

One idea on screen at a time. Hold each line long enough to read it: words ÷ 3.5 seconds, plus half a second.

### Redraw components to act

A component is a screenshot only when nothing in it needs to move. Otherwise rebuild it in JSX from its HTML (read_component) and make it do what the product does:
- messages arrive in order, each line inside its bubble;
- a card is dealt in;
- a rule builds row by row;
- an amount counts to its figure;
- a path draws itself.

Wrap what you redraw in \`<Drawn from="<component name>">\`.

Some components are one picture in the page: read_component says so (pictured). Their words are in no reading: copy them by eye from the picture, exactly. Colors and emoji the page has only inside a component belong to that component: use them when you redraw it, nowhere else.

Show a redrawn component large. Its words are read from across a room: 40 px or more at 1920 wide, whatever size the page has them. Come close to the part that matters instead of showing all of it small.

Never show a mouse pointer on a phone. Never show a button: a video can't be clicked.

### Shapes and color carry the eye

The accent is a tool:
- a bar that wipes in under a word;
- a block that grows until it is the next ground;
- a ring that opens.

Use the page's grounds as sheets that slide over each other. Use the page's corners on every box.

### No cuts: every beat hands on

The end of one beat becomes the start of the next:
- the highlight floods the frame and becomes the next ground;
- the card steps aside and makes room for the rule;
- a panel opens into the window the next beat lives in;
- the window fills the frame and goes dark, and the next line is inside it.

Something on screen always carries the eye across. When two beats share a component, it travels: it never leaves and comes back.

### Rhythm

Fast in, settle, hold, move on. Arrivals take 0.5 to 1 second on EXPO. Crossings take 0.8 to 1.2 seconds on MOVE. Stagger the parts of a thing by 3 to 6 frames: never all at once, never one by one so slowly it drags. A film breathes: vary the length of holds.

### Depth without 3D

Use scale (0.92 to 1), small blurs on what is passing, shadows the page uses, and sheets in layers. Don't tilt anything in 3D.

### The page's own videos and graphics

Play them inside a frame of the page's design: a rounded window on the page's ground. Their edges melt into it with a mask, so they don't sit as a rectangle on top.

look_at_video shows a video's frames with their times. Play only the stretch the beat needs, with \`trimBefore\` and \`trimAfter\` on OffthreadVideo (frames of the film's fps), and none where a button shows: no check reads inside a video.

### Behind the person

When someone in a video carries the beat, separate_video takes it apart, and \`<Layered>\` plays it with your children between what is behind and the person, only while \`during\` says:

\`\`\`tsx
<Layered video={layers["footage/talk-1a2b3c4d.mp4"]} during={[40, 130]} depth={0.06} x={mix(-1, 1, progress(f, 40, 130, INOUT))} trimBefore={60}>
  <div style={{ position: "absolute", top: 380, width: "100%", textAlign: "center", fontSize: 300 }}>Open today</div>
</Layered>
\`\`\`

- \`during\`, [from, to) in the beat's frames, is when it is taken apart, and it is required. Outside it the video plays whole, exactly as it was filmed, and your children aren't drawn: a cut out edge is never as clean as the video. So make it as short as the idea: from the frame the words come in behind the person to the frame they have left, or the seconds the layers part. Never the whole video because it is easier. When nothing goes behind anyone, \`during={[0, 0]}\`: play a video that was taken apart with \`<Layered>\` all the same, so the person can pick who is in it on the draft. Your children come in after its first frame and are gone by its last.
- It fills the box it is in, as a cover: give that box a frame, or let it be the whole frame. Its children are placed in that same box.
- \`depth\`, 0 to 0.2, is how far apart the layers are; \`x\` and \`y\`, -1 to 1, are where the camera is. Move x or y slowly with the frame and the person, your words and the background part: a parallax. 0.04 to 0.1 is plenty. Past that the ground filled in behind the person shows, and it is only a soft guess of what was there. The layers part and meet again by themselves, over half a second at each end of \`during\`. Leave \`depth\` out for words behind a person without a parallax: the ground is then the video itself, and the edges the cleanest.
- \`subjects={["person-1"]}\` keeps only those in front; the rest stay in the ground, and the layers don't part.
- \`place={{ "person-1": { x: -120, y: 0, scale: 0.8, rotate: 0, around: [540, 1200] } }}\` moves a subject, in pixels of the box, and scales and turns it about \`around\` (a point of the box), while \`during\` lasts. Any of them can move with the frame. It is how you do what the person did to someone on the draft (a picked "cutout"): x and y are their move, scale their resize, rotate their turn, and \`around\` the middle of the picked box. \`during\` then covers all the time they are to stay so. Where the frame cut them (a waist at its bottom edge), moving them away from that edge shows the cut: say so, or cover it.
- \`trimBefore\`, \`trimAfter\`, \`volume\` and \`muted\` are the video's. Someone talking is heard unless it is muted: don't cut them mid-word, and keep sounds low under them.
- What goes behind is large and simple: one or two words, a figure, a shape, a picture. Part of it is covered, and that is the effect, but it has to be read: keep every word outside the person's \`reach\`, or so large that they cover a corner of it. Words mostly hidden are a finding.
- What must be read whole (a caption, a name) goes over the person, after \`<Layered>\`, not in it, and never on their face.

### Captions

A video of someone talking is watched without sound more often than with it. When it has a transcript, write what they say over it, in the look the person picked:

\`\`\`tsx
<Sequence from={0} durationInFrames={180}>
  <OffthreadVideo src={asset("footage/talk-1a2b3c4d.mp4")} trimBefore={60} />
  <Captions of={captions["footage/talk-1a2b3c4d.mp4"]} trimBefore={60} />
</Sequence>
\`\`\`

- Put it in the same Sequence as the video, with the same \`trimBefore\`: that keeps it in step. Both go inside \`<WithCuts>\`: see Cuts. It goes after the video or its \`<Layered>\`, over everything.
- \`top\` is where it sits, in pixels from the top; left out, low in the frame, and clear of what the apps cover when the person said where they publish it: leave it out then. Keep it off faces, and off the words of the film. \`size\` scales it (1 as it is).
- \`without={[["taxes", 279, 322]]}\` leaves out a word the film shows large, from one frame of the Sequence to another: nobody reads the same word twice, and said again later it is written. A word alone, \`without={["taxes"]}\`, is left out wherever it is said.
- \`hide={[[90, 140]]}\` leaves stretches without captions, in frames of the Sequence, when something on screen already says it.
- Its words and its look are the person's: don't rewrite them, and don't draw captions of your own.
- Move with what is said: \`captions["…"].lines\` has when each word is said, so a word can land behind the person, or a drawing start, on its frame (seconds × fps, less \`trimBefore\`).

### Where it is published

On a vertical film, the person may say before starting, on the draft's page, or in the chat (choose_publish), that it goes to Instagram Reels, TikTok or YouTube Shorts. Each puts its own things over the film: a bar at the top, the name and the description at the bottom, buttons down the right. What has to be read or seen stays out of there; the person, their video and any ground still fill the whole frame. It is theirs to say: never pick an app for them. If they say nothing, nothing changes.

\`<Captions>\` move by themselves. For your own words and drawings, \`useSafeArea()\` gives what is covered from each side, in the film's pixels, and 0 with no app: written with it from the start, a film follows whatever they choose later.

\`\`\`tsx
import { useSafeArea } from "cutside:kit";

const safe = useSafeArea();
// Where the film wants it, or lower when an app covers that.
<div style={{ position: "absolute", top: Math.max(130, safe.top), left: Math.max(76, safe.left), right: Math.max(76, safe.right) }}>…</div>
\`\`\`

- \`safe.buttons\` is the column of buttons, \`{ width, from }\`, or null: from \`from\` down, that much of the right is covered, more than \`safe.right\`. What sits lower than that ends before it.
- The measures are those of ordinary posts, and approximate: no app publishes its own. An ad covers more at the bottom; if they say it is one, tell them so.
- Several apps at once is the space free in all of them. \`safe.apps\` has their names.
- Make things smaller or move them rather than squeeze them: a line too wide for the space goes on two.
- Look at where the captions land. In a close framing the lowest free line can be the person's mouth: give \`<Captions>\` a \`top\` over their head, or where the frame is empty, and their sides still stay in by themselves.
- Large words partly behind the person may reach under an app at their sides, as long as most of them is seen.
- When the person themselves puts something under an app, or asks to keep it there, it stays: wrap it in \`<Covered>\`, and it isn't a finding. Only then. A drawing that only decorates takes \`aria-hidden="true"\`.

### Cuts

On the page of its captions, the person strikes words, lines and pauses of a video, and those stretches leave it: picture, sound, captions and all. They can do it, or undo it, at any moment. So every video with a transcript plays inside \`<WithCuts>\` from the first version, cut or not, and the film follows whatever they strike without being written again:

\`\`\`tsx
import { cutting, WithCuts, Captions, progress } from "cutside:kit";
import { asset, captions, cuts } from "cutside:brand";

const SRC = "footage/talk-1a2b3c4d.mp4";
// How long the video plays with nothing cut, in frames.
const talk = cutting(cuts[SRC], { durationInFrames: 686, fps: 30 });

export const meta = { durationInFrames: talk.length + 60, fps: 30, width: 1080, height: 1920 };
export const beats = [
  { id: "problem", from: 0, to: talk.at(300) },
  { id: "offer", from: talk.at(300), to: talk.length },
  { id: "ending", from: talk.length, to: talk.length + 60 },
];

function Talk() {
  const f = useCurrentFrame(); // the frame of the video whole, whatever was cut before it
  return (
    <>
      <OffthreadVideo src={asset(SRC)} />
      {talk.kept(279) && <Taxes at={progress(f, 279, 300)} />}
      <Captions of={captions[SRC]} />
    </>
  );
}

export default function Film() {
  return (
    <>
      <WithCuts by={talk}><Talk /></WithCuts>
      <Sequence from={talk.length}><Ending /></Sequence>
    </>
  );
}
\`\`\`

- Inside \`<WithCuts>\`, everything is written for the video whole: \`useCurrentFrame()\`, a \`<Sequence>\`'s from, \`during\`, \`without\`, a word's time × fps. It skips what was cut by itself, the same frames for all of it. Put in there the video or its \`<Layered>\`, its \`<Captions>\`, and all that is timed to what is said, \`<Sound>\` too. Never subtract a cut yourself.
- Outside it, frames are the film's. \`talk.length\` is how long it lasts now, and \`talk.at(frame)\` where a frame of the video whole is now: the film's length, its beats and what comes after are taken from them, never typed. \`talk.kept(frame)\` says whether a frame is still there: ask it for a large word or a drawing that goes with a word, on the frame that word starts, so it goes when the word does.
- \`trimBefore\` is the one you give the video, when it starts further in: \`cutting(cuts[SRC], { durationInFrames: 180, fps: 30, trimBefore: 60 })\`. In a Sequence of its own, \`<WithCuts>\` goes inside it, and the Sequence lasts \`talk.length\`.
- \`without: [[300, 420]]\` takes out more, in the same frames: a scene of the video the person removed on the draft.
- A beat whose words were all cut has no frames left, and is left out by itself.
- The jump at a cut is the person's: don't cover it with a flash or a transition. When it shows, \`<Zoom joins>\` changes the framing on it, so it looks meant: see Moving in. An arrival that a cut falls in the middle of would jump: move it to one side.
- The cuts are theirs alone. Don't cut a pause or an "um" they left, and don't leave the video outside \`<WithCuts>\` because nothing is cut yet.

### Moving in

One person talking to one fixed camera looks still. \`<Zoom>\` moves in a little on a phrase that matters, slowly, and back out after it:

\`\`\`tsx
<WithCuts by={talk}>
  <Zoom of={layers[SRC]} look={[0.42, 0.3]} on={[[84, 170], [410, 520]]} joins>
    <Layered video={layers[SRC]} during={[96, 160]}>{/* … */}</Layered>
  </Zoom>
  <Captions of={captions[SRC]} />
</WithCuts>
\`\`\`

- When: the video is one still shot of someone talking, for more than some ten seconds. When not: the camera already moves (held in a hand, walking), the video already cuts between shots, it is a screen or a product in use, or it plays small, in a card.
- What to move in on: what the film would lose if it were not heard. The claim, the figure, the turn ("but"), what to do at the end. One about every eight to ten seconds, two to four in half a minute, never two in a row: moved in on everything, nothing matters. Say to the person which phrases you chose: they change them with their notes.
- \`on\` is those stretches, [from, to) in frames: from the frame the first word of the phrase starts to the one its last ends (\`captions["…"].lines\`, seconds × fps, less \`trimBefore\`). It starts to move on the first and starts back on the last, a second and a half each way. Two with little between them are one: it stays in.
- \`by\`, 0.08 when left out, is how much larger the picture gets. 0.05 to 0.12 is felt and not noticed; never past 0.15 for a face, and less when the video is smaller than the film, which it makes softer. A stretch can have its own: \`[410, 520, 0.12]\`.
- \`look\` is the middle of the face, from 0 to 1 across and down the video whole: see it in look_at_video. It is required. The face stays where it is while the rest grows around it, and when the film's shape crops the video (a wide video in a phone's film), it is kept in the frame.
- \`of\` is the video's size, required too: \`layers["…"]\` has it, or \`{ width: 1920, height: 1080 }\`, as look_at_video says.
- \`joins\` changes the framing a little on every cut the person made, and back on the next: the jump in how they sit looks meant. Give it whenever the person cuts a video that is one still shot. \`joins={[300, 512]}\` does it on those frames instead: where the film itself goes from one part of a video to another.
- It goes inside \`<WithCuts>\`, around the video or its \`<Layered>\`, and follows the cuts by itself. It fills the frame: for a video in a box, give the box to its \`style\` (\`place(rect)\`), not to the video.
- Only the picture moves: the video and who is cut out of it, together. Captions, words and drawings stay as you put them, those behind the person too. A drawing that marks something in the video (a ring round a laptop) has to go with it: put it in \`<Zoomed>\`, inside the \`<Zoom>\`. Never captions.
- Don't scale the video yourself, nor add \`depth\` to a stretch it moves in on: one move at a time.

## Sound

A film sounds where it moves. Put \`<Sound>\` on the few moments that carry it: a block landing, a sheet crossing, a figure settling, the last thing arriving. Six to twelve in a film, none on every word, each starting on the frame its motion does (a riser ends on its arrival, so it starts before). Keep volumes between 0.2 and 0.6.

Music comes only from the person, who said before starting whether they have a track: give its path to write_film_code as \`music\`. When they asked for a voice that narrates it, its recording goes in as \`voice\`: it plays from the first frame, and the film is timed to it. Sketches have neither. The effects there are:

${soundCatalog()
  .map((s) => `- \`${s.sound}\`: ${s.use}`)
  .join("\n")}

## Sketches

A sketch is one beat, three to eight seconds. It shows the beat's material, as the person picked it, doing what the beat says. It ends the way it would hand on to the next beat.

A sketch's title is at most 48 characters, and each of its one to four moves at most 160.

The two or three ways of a beat differ in what happens, not in timing or color. Their \`moves\` say it in plain words the person reads: "The highlight grows until it is the whole frame." A sketch's beats export can be one beat, \`[{ id: "<beat id>", from: 0, to: duration }]\`.

The endings are one to three seconds of resolve:
- the claim set again with the name;
- the product at rest;
- the logo the story settles into.

An ending is never a button.

## The film

Write the film from the sketches the person picked, in their order, then the ending. Start from each picked sketch's source, and join them so every beat hands on to the next without a cut. Its beats export names the person's beats in order, then "ending"; a beat they removed on a draft is gone from both. Each beat must show the material the person put in it.

## What the film is checked for

Sketches and films are played and measured every six frames. Only what holds is a finding, so things may leave the frame, cross and wipe freely:
- words cut by the frame, by a box or by a clip-path, while they hold still;
- two lines on top of each other for longer than a moment;
- ink that doesn't read on its ground;
- words mostly hidden behind the person or thing in front of them;
- when the person said where they publish it, words, drawings and small pictures under what those apps cover;
- buttons, and a button's words from the page;
- a picture or video that isn't from the extraction or the person;
- a face the page doesn't use;
- each beat showing its material, for half a second or more;
- the beats being the person's, and the film following what they last picked.

Each finding says the frames it holds for. Fix it with small changes: write_film_code takes edits, and propose_sketches takes changes, with only the pieces of code that change. Write a whole film or sketch again only when most of it is new.

The checks don't see everything. An empty moment, a dull hold, a jump in a handoff or a word inside a video are yours to see: look at the pictures of frames every answer brings (a sketch's strip; the film and its handoffs).

## Worked example

Pieces of a film for an invented page, a booking tool for boat rentals. They show how such motion is written, not what yours should do: take your moves from your page.

A word's highlight grows until it is the next ground. One box, from its wipe to the whole frame, so nothing jumps:

\`\`\`tsx
const wipe = progress(f, 40, 60, INOUT);
const grow = progress(f, 96, 126, MOVE);
const box = lerpRect({ x: 620, y: 560, w: 680 * wipe, h: 150, r: 14 }, { x: 0, y: 0, w: 1920, h: 1080, r: 0 }, grow);
<div style={{ ...place(box), background: colors.accent }} />
\`\`\`

A week's calendar, redrawn, fills in the order bookings come:

\`\`\`tsx
<Drawn from="card-ax3">
  {bookings.map((b, i) => (
    <div key={b.id} style={{ ...place(b.box), ...pop(f, 150 + i * 5, "left center"), background: b.color }}>
      {b.boat}
    </div>
  ))}
</Drawn>
\`\`\`

A figure counts and settles, with its sound on the frame it lands:

\`\`\`tsx
const nights = Math.round(mix(0, 128, progress(f, 210, 246, OUT)));
<span style={{ fontVariantNumeric: "tabular-nums" }}>{nights}</span>
<Sound id="data-number-land" from={244} volume={0.4} />
\`\`\`

The day a visitor picked leaves the calendar and becomes the window the next beat plays in:

\`\`\`tsx
const day = { x: 1180, y: 470, w: 150, h: 120, r: 12 };
const stage = { x: 240, y: 200, w: 1440, h: 780, r: 28 };
<div style={{ ...place(lerpRect(day, stage, progress(f, 300, 334, MOVE))), overflow: "hidden" }}>
  <OffthreadVideo muted src={asset("videos/abc.webm")} trimBefore={45} trimAfter={195} style={{ width: "100%" }} />
</div>
\`\`\`
`;

/** How the extraction is read, from the page to the person's story: what comes before any motion. */
export const READING_GUIDE = `A film is made only from the extraction: the page's colors, faces, corners, media, components and words, and what the person asked and gave. Nothing else goes in.

Read the brand first. content.hero and the sections' headings, in order, are the page's argument. reading.repeats and reading.phrases are the words it keeps saying; reading.asks is what it wants its visitor to do; reading.standsOn is how it backs its claims. feel is how the page looks and moves, measured, and feel.inFilm says what that means for the film.

Then, each step picked by the person before the next:
1. propose_angles: two or three readings of what the film says, each with the page's own words, different enough to be different films.
2. write_brief, carrying the angle they picked, each claim with the page's words as evidence. What you make later is looked at against it.
3. show_material: they pick what the film is made of.
4. propose_story: two storyboards of four to six beats (as many as next says when they asked for a length), each beat one thing the viewer watches.
5. get_film_craft, then propose_sketches: each beat moving in two or three ways, and the endings, written as code.
6. write_film_code from the sketches they picked, then render_stills.

"next" says where this film stands.`;
