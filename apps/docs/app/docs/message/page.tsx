import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, List, Note, P } from "../_parts/ui";

export const metadata: Metadata = {
  title: "What it says",
  description: "The readings of a page a person picks from, and the brief every film carries.",
};

export default function Message() {
  return (
    <Doc
      href="/docs/message"
      title="What it says"
      lead="First you answer what the film goes by. Then, before anything is drawn, the agent lays out two or three things the film could say, from your page or from what you asked, and you pick the one that is right. An edit of your video skips the readings: you already said what you want."
      parts={[
        {
          id: "basics",
          title: "Before it starts",
          body: (
            <>
              <P>
                <C>ask_basics</C> opens a page with one question at a time, already answered with
                what the agent understood. What you had said in your request isn&apos;t asked again.
              </P>
              <List
                items={[
                  "Where you publish it: it gives the shape of the video, and keeps its words out of what each app covers. Pick several and the other shapes are made from the first one, once you approve it.",
                  "How long it is: any length from three seconds to ten minutes, or a range. The story has as many beats as it holds.",
                  "How it is heard: with no sound, with a voice that narrates it, or with your video's own. Music only if you have a track.",
                  "Its language, who it is for, how it feels, what can't be left out, what the viewer should do, and what you don't want to see.",
                ]}
              />
              <P>
                At the end you read it all, change what you like and start. Go back to it at any
                time: only what depended on your change is made again.
              </P>
            </>
          ),
        },
        {
          id: "readings",
          title: "The readings",
          body: (
            <>
              <P>
                <C>propose_angles</C> takes two or three. Each one has:
              </P>
              <Defs
                items={[
                  ["message", "What the film says, in one sentence of the agent's."],
                  ["audience", "Who it speaks to."],
                  [
                    "remember",
                    "The one thing the viewer takes away, as something that can be seen: a figure, a moment, a change.",
                  ],
                  ["ask", "What the page wants its visitor to do, when it says."],
                  ["evidence", "Two or three of the page's own words it stands on."],
                ]}
              />
              <P>
                A quote your page doesn&apos;t have is refused. So are two readings that say the
                same thing in other words.
              </P>
            </>
          ),
        },
        {
          id: "pick",
          title: "Your pick",
          body: (
            <List
              items={[
                "Pick one, and rewrite its sentence if you would say it another way. Your sentence is the one the film carries.",
                "Nothing is written or drawn until you do.",
                "If none is right, ask for others: they replace these.",
              ]}
            />
          ),
        },
        {
          id: "brief",
          title: "The brief",
          body: (
            <>
              <P>
                With your pick, the agent writes down what it understood of the brand with{" "}
                <C>write_brief</C>, and tells you so you can correct it. What it makes later is
                looked at against this.
              </P>
              <Block label="brief.json" lang="json">{`{
  "message": "The booking page that fills a rental's empty weekdays.",
  "audience": "People who rent out a few boats",
  "promise": "The week fills without them answering messages.",
  "tone": ["warm", "precise"],
  "evidence": [
    { "quote": "Your boats, booked by breakfast",
      "shows": "It sells the result, not the calendar." },
    …
  ],
  "attention": ["The week filling up by itself", "The figure of nights booked"],
  "avoid": ["A tour of every setting"]
}`}</Block>
              <P>
                Its message and audience have to be the ones you picked, and what the viewer
                remembers has to lead its attention. It needs three to six quotes, all of them words
                on the page.
              </P>
            </>
          ),
        },
        {
          id: "tones",
          title: "The tones",
          body: (
            <>
              <P>
                One to three, the strongest first. The brief comes back with how each one moves: how
                long entrances take, how close the film goes, what to avoid.
              </P>
              <Defs
                items={[
                  ["calm", "The page reassures: few words, room around them, nothing in a hurry."],
                  [
                    "precise",
                    "It sells control and exactness, to people who care how it is built.",
                  ],
                  ["playful", "It jokes, shows off or plays: bright color, round shapes."],
                  ["bold", "It makes one loud claim in large type."],
                  ["technical", "It speaks to builders: code, commands, numbers with units."],
                  ["warm", "It is about people: faces, names, their words."],
                  ["premium", "It shows little: lots of ground, one detail at a time."],
                  ["fast", "It sells speed or momentum."],
                  ["serious", "It asks for trust: money, health, security."],
                ]}
              />
              <Note>Nothing checks a film against its tone. You do, when you watch the draft.</Note>
            </>
          ),
        },
      ]}
    />
  );
}
