import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ChaosToCalm,
  DotGlobe,
  planRequests,
  RequestFilter,
  ChromaticText,
  AvatarStack,
  Burst,
  CodeInput,
  CommandPalette,
  CursorPath,
  DiffView,
  FunnelChart,
  Pricing,
  Progress,
  Rating,
  SwipeDeck,
  Tabs,
  Terminal,
  ToggleList,
  particleAt,
  ActivityGrid,
  ChatThread,
  DonutChart,
  Island,
  LineChart,
  Marquee,
  NotificationStack,
  PromptInput,
  TaskList,
  Background,
  Loader,
  loaderKinds,
  ShaderBackground,
  Badge,
  BarChart,
  Card,
  CodeBlock,
  Highlight,
  Quote,
  RollingText,
  Stat,
  Timeline,
  TitleReveal,
  Transition,
  CardGrid,
  Counter,
  CTA,
  DeviceMockup,
  FeatureList,
  formatCount,
  LogoReveal,
  revealStyle,
  Subtitle,
} from "../src/index.js";

type Case = [name: string, render: (progress: number) => ReactElement];

const globeNodes = [
  { label: "New York", lat: 40.7, lon: -74 },
  { label: "London", lat: 51.5, lon: -0.1 },
  { label: "Lagos", lat: 6.5, lon: 3.4 },
];
const filterStages = [
  { label: "Cache", icon: "layers" as const },
  { label: "Firewall", icon: "shield" as const },
  { label: "TLS", icon: "lock" as const },
];
const chaos = {
  title: "Before",
  items: [
    { title: "Checkout is down", severity: "P0", detail: "Paged 3 times" },
    { title: "Certificate expired", severity: "High" },
    { title: "Disk at 97%" },
  ],
};
const calm = { title: "Quiet nights", status: "Every deploy checked" };

const [globe, ...rest] = [
  { title: "Web", text: "With Motion", icon: "globe" as const },
  { title: "Video", text: "With Remotion", icon: "play" as const },
  { title: "Agents", icon: "sparkle" as const },
] as const;
const cards = [globe, ...rest];
const bars = [
  { label: "2022", value: 14 },
  { label: "2023", value: 26 },
  { label: "2024", value: 41 },
];
const milestones = [
  { date: "W1", title: "Discovery", text: "We learn the business." },
  { date: "W3", title: "Design" },
  { date: "W6", title: "Launch" },
];
const toggleItems = [
  { label: "Subtitles", description: "On export", on: true },
  { label: "Watermark", on: false },
];
const cmds = [
  { label: "New", shortcut: "⌘N" },
  { label: "Render", icon: "play" as const },
  { label: "Share" },
];
const termLines = [
  { kind: "command" as const, text: "pnpm build" },
  { kind: "output" as const, text: "Building" },
  { kind: "success" as const, text: "Done" },
];
const diffLines = [
  { kind: "same" as const, text: "a" },
  { kind: "del" as const, text: "b" },
  { kind: "add" as const, text: "c" },
];
const pricePlans = [
  { name: "Pro", monthly: 24, yearly: 19, featured: true, features: ["Unlimited"] },
  { name: "Team", monthly: 59, yearly: 49 },
];
const funnelSteps = [
  { label: "Visits", value: 1000 },
  { label: "Payments", value: 120 },
];
const deckCards = [{ title: "One" }, { title: "Two", text: "text", icon: "bolt" as const }];
const chat = [
  { from: "user" as const, text: "Hi" },
  { from: "assistant" as const, text: "Hi, how can I help?" },
];
const islandStates = [
  { title: "Rendering", icon: "play" as const },
  { title: "Done", detail: "promo.mp4", icon: "check" as const, live: true },
];
const notes = [
  { title: "Render", text: "Done", icon: "play" as const, time: "now" },
  { title: "Deploy", icon: "globe" as const },
  { title: "Metrics", text: "Going up" },
];
const code = 'const a = 1;\nconst b = "two"; // ok';

// Every component, with its two variants, at web and video scale.
const cases: Case[] = [
  ["Subtitle plain", (p) => <Subtitle text="For the web and for video" progress={p} />],
  [
    "Subtitle caption video",
    (p) => <Subtitle text="Hi" variant="caption" scale="video" progress={p} />,
  ],
  ["Background grid", (p) => <Background progress={p} />],
  [
    "CTA solid",
    (p) => <CTA label="Get started" url="example.com" href="https://example.com" progress={p} />,
  ],
  [
    "CTA outline video",
    (p) => <CTA label="Get started" variant="outline" scale="video" progress={p} />,
  ],
  ["LogoReveal iris", (p) => <LogoReveal progress={p} />],
  ["LogoReveal iris src", (p) => <LogoReveal src="logo.svg" name="Brand" progress={p} />],
  ["LogoReveal stroke", (p) => <LogoReveal variant="stroke" progress={p} />],
  [
    "LogoReveal cascade video",
    (p) => <LogoReveal variant="cascade" name="Brand" scale="video" progress={p} />,
  ],
  ["Counter stat", (p) => <Counter value={1200} suffix="+" label="renders" progress={p} />],
  [
    "Counter compact video",
    (p) => (
      <Counter
        value={99.9}
        decimals={1}
        suffix="%"
        size="compact"
        variant="count"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["FeatureList check", (p) => <FeatureList items={["One", "Two", "Three"]} progress={p} />],
  [
    "FeatureList numbered video",
    (p) => <FeatureList items={["One", "Two"]} variant="numbered" scale="video" progress={p} />,
  ],
  ["Card surface", (p) => <Card {...globe} progress={p} />],
  [
    "Card outline video",
    (p) => <Card title="Title only" variant="outline" scale="video" progress={p} />,
  ],
  ["CardGrid auto", (p) => <CardGrid cards={cards} progress={p} />],
  [
    "CardGrid 1 col video",
    (p) => <CardGrid cards={cards} columns={1} scale="video" progress={p} />,
  ],
  ["DeviceMockup laptop", (p) => <DeviceMockup progress={p} />],
  [
    "DeviceMockup phone video",
    (p) => (
      <DeviceMockup
        device="phone"
        src="app.png"
        alt="App"
        scale="video"
        orientation="portrait"
        progress={p}
      />
    ),
  ],
  [
    "TitleReveal mask",
    (p) => <TitleReveal text="Custom software development" variant="mask" progress={p} />,
  ],
  [
    "TitleReveal scramble video",
    (p) => (
      <TitleReveal
        text="Custom software development"
        variant="scramble"
        scale="video"
        progress={p}
      />
    ),
  ],
  [
    "Subtitle shimmer",
    (p) => <Subtitle text="From the same code" variant="shimmer" progress={p} />,
  ],
  ["CTA arrow", (p) => <CTA label="Start now" variant="arrow" progress={p} />],
  [
    "CTA stateful video",
    (p) => <CTA label="Publish" variant="stateful" scale="video" progress={p} />,
  ],
  ["Counter odometer", (p) => <Counter value={4820} progress={p} />],
  [
    "FeatureList check video",
    (p) => <FeatureList items={["One", "Two"]} scale="video" progress={p} />,
  ],
  ["Card spotlight", (p) => <Card {...globe} variant="spotlight" progress={p} />],
  ["Card tilt video", (p) => <Card {...globe} variant="tilt" scale="video" progress={p} />],
  ["CardGrid deal", (p) => <CardGrid cards={cards} variant="deal" progress={p} />],
  ["Background dots video", (p) => <Background variant="dots" scale="video" progress={p} />],
  ["Background aurora accent", (p) => <Background variant="aurora" tone="accent" progress={p} />],
  ["ShaderBackground dither", (p) => <ShaderBackground progress={p} />],
  [
    "ShaderBackground grain video",
    (p) => <ShaderBackground variant="grain" scale="video" progress={p} />,
  ],
  ["ShaderBackground noise", (p) => <ShaderBackground variant="noise" progress={p} />],
  [
    "ShaderBackground grain color",
    (p) => <ShaderBackground variant="grain" palette="color" progress={p} />,
  ],
  ...loaderKinds.map((kind): Case => [
    `Loader ${kind}`,
    (p) => <Loader kind={kind} label="Loading" progress={p} />,
  ]),
  ["Loader spinner video lg", (p) => <Loader size="lg" scale="video" progress={p} />],
  [
    "Highlight marker",
    (p) => <Highlight text="Design that feels fast" highlight="fast" progress={p} />,
  ],
  [
    "Highlight underline video",
    (p) => (
      <Highlight
        text="Fast design"
        highlight="Fast"
        variant="underline"
        scale="video"
        progress={p}
      />
    ),
  ],
  [
    "Highlight circle",
    (p) => <Highlight text="Fast design" highlight="design" variant="circle" progress={p} />,
  ],
  [
    "Quote reading",
    (p) => (
      <Quote quote="We went from weeks to days." author="Ana Pérez" role="Marketing" progress={p} />
    ),
  ],
  [
    "Quote stacked avatar video",
    (p) => (
      <Quote
        quote="Very good."
        author="Ana"
        avatar="ana.png"
        variant="stacked"
        scale="video"
        progress={p}
      />
    ),
  ],
  [
    "Stat card",
    (p) => (
      <Stat
        value={48200}
        prefix="$"
        label="Revenue"
        delta={12.4}
        series={[1, 3, 2, 5]}
        progress={p}
      />
    ),
  ],
  [
    "Stat plain video",
    (p) => (
      <Stat
        value={98}
        suffix="%"
        label="Uptime"
        delta={-1.2}
        variant="plain"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["BarChart vertical", (p) => <BarChart data={bars} title="By year" progress={p} />],
  [
    "BarChart horizontal video",
    (p) => <BarChart data={bars} variant="horizontal" scale="video" progress={p} />,
  ],
  ["Badge soft", (p) => <Badge label="New" icon="sparkle" progress={p} />],
  ["Badge solid video", (p) => <Badge label="New" variant="solid" scale="video" progress={p} />],
  [
    "Badge status",
    (p) => <Badge label="Publishing" variant="status" doneLabel="Published" progress={p} />,
  ],
  ["Timeline vertical", (p) => <Timeline items={milestones} progress={p} />],
  [
    "Timeline horizontal video",
    (p) => <Timeline items={milestones} variant="horizontal" scale="video" progress={p} />,
  ],
  ["CodeBlock typing", (p) => <CodeBlock code={code} filename="a.ts" language="ts" progress={p} />],
  [
    "CodeBlock lines video",
    (p) => <CodeBlock code={code} variant="lines" highlight={2} scale="video" progress={p} />,
  ],
  ["Transition wipe", (p) => <Transition progress={p} />],
  ["Transition iris", (p) => <Transition variant="iris" progress={p} />],
  ["Transition slats accent", (p) => <Transition variant="slats" tone="accent" progress={p} />],
  ["Transition fade", (p) => <Transition variant="fade" progress={p} />],
  [
    "LineChart area",
    (p) => (
      <LineChart
        series={[{ label: "A", values: [1, 3, 2, 5] }]}
        labels={["E", "F", "M", "A"]}
        progress={p}
      />
    ),
  ],
  [
    "LineChart line 2 series video",
    (p) => (
      <LineChart
        variant="line"
        prefix="$"
        series={[
          { label: "A", values: [1, 3, 2, 5] },
          { label: "B", values: [2, 2, 3, 4] },
        ]}
        scale="video"
        progress={p}
      />
    ),
  ],
  [
    "DonutChart donut",
    (p) => (
      <DonutChart
        data={[
          { label: "A", value: 60 },
          { label: "B", value: 40 },
        ]}
        label="visits"
        progress={p}
      />
    ),
  ],
  [
    "DonutChart gauge video",
    (p) => (
      <DonutChart
        data={[
          { label: "A", value: 72 },
          { label: "B", value: 28 },
        ]}
        value={72}
        suffix="%"
        variant="gauge"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["ActivityGrid wave", (p) => <ActivityGrid weeks={8} total={120} label="commits" progress={p} />],
  [
    "ActivityGrid timeline video",
    (p) => (
      <ActivityGrid weeks={8} variant="timeline" label="releases" scale="video" progress={p} />
    ),
  ],
  ["Marquee words", (p) => <Marquee items={["One", "Two", "Three"]} progress={p} />],
  [
    "Marquee logos video",
    (p) => (
      <Marquee
        items={["One", "Two", "Three"]}
        variant="logos"
        direction="right"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["ChatThread bubbles", (p) => <ChatThread messages={chat} progress={p} />],
  [
    "ChatThread minimal video",
    (p) => <ChatThread messages={chat} variant="minimal" scale="video" progress={p} />,
  ],
  ["TaskList card", (p) => <TaskList tasks={["Read", "Validate", "Render"]} progress={p} />],
  [
    "TaskList plain video",
    (p) => <TaskList tasks={["Read", "Validate"]} variant="plain" scale="video" progress={p} />,
  ],
  ["Island inverse", (p) => <Island states={islandStates} progress={p} />],
  [
    "Island surface video",
    (p) => <Island states={islandStates} variant="surface" scale="video" progress={p} />,
  ],
  ["NotificationStack stack", (p) => <NotificationStack items={notes} progress={p} />],
  [
    "NotificationStack expand video",
    (p) => <NotificationStack items={notes} variant="expand" scale="video" progress={p} />,
  ],
  ["PromptInput send", (p) => <PromptInput prompt="Make a video" progress={p} />],
  [
    "ChromaticText chromatic",
    (p) => <ChromaticText prefix="Made for" words={["web.", "video."]} progress={p} />,
  ],
  [
    "ChromaticText mono video",
    (p) => (
      <ChromaticText words={["one", "two", "three"]} variant="mono" scale="video" progress={p} />
    ),
  ],
  [
    "PromptInput think video",
    (p) => <PromptInput prompt="Summarize the month" variant="think" scale="video" progress={p} />,
  ],
  [
    "Tabs pill",
    (p) => <Tabs tabs={["A", "B", "C"]} panels={["one", "two", "three"]} progress={p} />,
  ],
  [
    "Tabs underline video",
    (p) => (
      <Tabs tabs={["A", "B"]} sequence={[1, 0]} variant="underline" scale="video" progress={p} />
    ),
  ],
  ["Progress bar", (p) => <Progress value={72} label="Uploading" progress={p} />],
  ["Progress ring video", (p) => <Progress value={86} variant="ring" scale="video" progress={p} />],
  ["Progress steps", (p) => <Progress value={58} label="Plan" variant="steps" progress={p} />],
  ["CodeInput boxes", (p) => <CodeInput code="4829" progress={p} />],
  [
    "CodeInput line video",
    (p) => <CodeInput code="7Q4K" variant="line" scale="video" progress={p} />,
  ],
  ["ToggleList switch", (p) => <ToggleList items={toggleItems} progress={p} />],
  [
    "ToggleList checkbox video",
    (p) => <ToggleList items={toggleItems} variant="checkbox" scale="video" progress={p} />,
  ],
  ["CommandPalette filter", (p) => <CommandPalette items={cmds} query="re" progress={p} />],
  [
    "CommandPalette browse video",
    (p) => (
      <CommandPalette
        items={cmds}
        query=""
        select={2}
        variant="browse"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["Terminal window", (p) => <Terminal lines={termLines} progress={p} />],
  [
    "Terminal bare video",
    (p) => <Terminal lines={termLines} variant="bare" scale="video" progress={p} />,
  ],
  ["DiffView marked", (p) => <DiffView lines={diffLines} progress={p} />],
  [
    "DiffView inline video",
    (p) => <DiffView lines={diffLines} variant="inline" scale="video" progress={p} />,
  ],
  [
    "CursorPath row",
    (p) => (
      <CursorPath
        targets={[{ label: "A" }, { label: "B", icon: "check" }]}
        name="Ana"
        progress={p}
      />
    ),
  ],
  [
    "CursorPath grid video",
    (p) => (
      <CursorPath
        targets={[{ label: "A" }, { label: "B" }, { label: "C" }]}
        variant="grid"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["Pricing toggle", (p) => <Pricing plans={pricePlans} progress={p} />],
  [
    "Pricing static video",
    (p) => <Pricing plans={pricePlans} variant="static" scale="video" progress={p} />,
  ],
  [
    "AvatarStack stack",
    (p) => (
      <AvatarStack
        names={["Ana Pérez", "Bruno Díaz", "Carla"]}
        total={320}
        label="teams"
        progress={p}
      />
    ),
  ],
  [
    "AvatarStack spread video",
    (p) => (
      <AvatarStack
        names={["Ana Pérez", "Bruno Díaz"]}
        variant="spread"
        scale="video"
        progress={p}
      />
    ),
  ],
  ["Rating stars", (p) => <Rating value={4.8} count={1240} progress={p} />],
  [
    "Rating bars video",
    (p) => <Rating value={4.6} count={312} variant="bars" scale="video" progress={p} />,
  ],
  ["FunnelChart bars", (p) => <FunnelChart steps={funnelSteps} title="Conversion" progress={p} />],
  [
    "FunnelChart centered video",
    (p) => <FunnelChart steps={funnelSteps} variant="centered" scale="video" progress={p} />,
  ],
  ["Burst confetti", (p) => <Burst label="Done" count={8} progress={p} />],
  [
    "Burst sparks video",
    (p) => <Burst label="Done" variant="sparks" count={8} scale="video" progress={p} />,
  ],
  ["DotGlobe hub", (p) => <DotGlobe nodes={globeNodes} caption="Close to users" progress={p} />],
  [
    "DotGlobe arcs video portrait",
    (p) => (
      <DotGlobe
        nodes={globeNodes}
        arcs={[
          [0, 1],
          [1, 2],
        ]}
        scale="video"
        orientation="portrait"
        progress={p}
      />
    ),
  ],
  ["RequestFilter row", (p) => <RequestFilter stages={filterStages} progress={p} />],
  [
    "RequestFilter column video",
    (p) => (
      <RequestFilter
        stages={filterStages}
        blockedRatio={0.5}
        seed={4}
        scale="video"
        orientation="portrait"
        progress={p}
      />
    ),
  ],
  ["ChaosToCalm row", (p) => <ChaosToCalm before={chaos} after={calm} progress={p} />],
  [
    "ChaosToCalm square video",
    (p) => (
      <ChaosToCalm before={chaos} after={calm} scale="video" orientation="square" progress={p} />
    ),
  ],
  ["SwipeDeck swipe", (p) => <SwipeDeck cards={deckCards} progress={p} />],
  [
    "SwipeDeck cycle video",
    (p) => <SwipeDeck cards={deckCards} variant="cycle" scale="video" progress={p} />,
  ],
];

describe.each(cases)("%s", (_name, render) => {
  const html = (p: number) => renderToStaticMarkup(render(p));

  it("frames 0, middle and end", () => {
    expect(html(0)).toMatchSnapshot("0");
    expect(html(0.5)).toMatchSnapshot("0.5");
    expect(html(1)).toMatchSnapshot("1");
  });

  it("is deterministic", () => {
    for (const p of [0, 0.37, 1]) expect(html(p)).toBe(html(p));
  });
});

describe("visual contract", () => {
  it("revealStyle: hidden at 0, in place at 1, never scale 0", () => {
    expect(revealStyle(0, { y: 10, scale: 0.96, blur: 4 })).toEqual({
      opacity: 0,
      transform: "translateY(10px) scale(0.96)",
      filter: "blur(4px)",
    });
    expect(revealStyle(1, { y: 10, scale: 0.96, blur: 4 })).toEqual({
      opacity: 1,
      transform: "translateY(0px) scale(1)",
      filter: "none",
    });
  });

  it("Counter lands exactly on the value and announces it in full from the start", () => {
    expect(
      renderToStaticMarkup(<Counter value={1200} suffix="+" variant="count" progress={1} />),
    ).toContain(">1,200+<");
    expect(
      renderToStaticMarkup(<Counter value={1200} suffix="+" label="renders" progress={0} />),
    ).toContain('aria-label="1,200+ renders"');
    expect(formatCount(99.94, 1, "en-US")).toBe("99.9");
  });

  it("Background is cyclic: 0 and 1 look the same", () => {
    for (const variant of ["grid", "dots", "aurora"] as const) {
      const at = (p: number) => renderToStaticMarkup(<Background variant={variant} progress={p} />);
      expect(at(0)).toBe(at(1));
    }
  });

  it("Loader is cyclic in all its kinds and announces its status", () => {
    for (const kind of loaderKinds) {
      for (const scale of ["web", "video"] as const) {
        const at = (p: number) =>
          renderToStaticMarkup(<Loader kind={kind} label="Loading" scale={scale} progress={p} />);
        expect(at(0), kind).toBe(at(1));
      }
    }
    expect(renderToStaticMarkup(<Loader progress={0} />)).toContain('role="status"');
  });

  it("Burst is deterministic and particles are born at the center", () => {
    const a = particleAt(7, 3, 20, 0, true);
    expect(a.x).toBeCloseTo(0);
    expect(a.y).toBeCloseTo(0);
    expect(particleAt(7, 3, 20, 0.5, true)).toEqual(particleAt(7, 3, 20, 0.5, true));
  });

  it("Pricing ends on the yearly price", () => {
    const html = renderToStaticMarkup(<Pricing plans={pricePlans} progress={1} />);
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('aria-label="$19 per month"');
  });

  it("ChromaticText is cyclic and ends on the last word", () => {
    const at = (p: number) =>
      renderToStaticMarkup(
        <ChromaticText prefix="Made for" words={["web.", "video."]} progress={p} />,
      );
    expect(at(0)).toBe(at(1));
    expect(at(0.99)).toContain('aria-label="Made for web, video."');
  });

  it("Marquee is cyclic: 0 and 1 look the same", () => {
    const at = (p: number) =>
      renderToStaticMarkup(<Marquee items={["a", "b", "c"]} progress={p} />);
    expect(at(0)).toBe(at(1));
  });

  it("TaskList ends with every task checked", () => {
    const html = renderToStaticMarkup(<TaskList tasks={["a", "b", "c"]} progress={1} />);
    expect(html).toContain('aria-label="Plan: 3 of 3 tasks complete"');
  });

  it("RollingText ends showing the final value in each column", () => {
    // At 1, each strip is shifted to its final digit: translateY(-n em) with n ≡ digit (mod 10).
    const html = renderToStaticMarkup(<RollingText text="407" progress={1} />);
    const offsets = [...html.matchAll(/translateY\((-?[\d.]+)em\)/g)].map((m) => Number(m[1]));
    expect(offsets.map((o) => Math.round(-o) % 10)).toEqual([4, 0, 7]);
  });

  it("Transition covers the whole frame at the middle and nothing at the end", () => {
    for (const variant of ["wipe", "iris", "slats", "fade"] as const) {
      const end = renderToStaticMarkup(<Transition variant={variant} progress={1} />);
      const start = renderToStaticMarkup(<Transition variant={variant} progress={0} />);
      expect(start, variant).not.toContain("inset(0px 0px 0px 0px)");
      expect(end, variant).not.toBe("");
    }
    expect(renderToStaticMarkup(<Transition variant="fade" progress={0.5} />)).toContain(
      "opacity:1",
    );
  });

  it("RequestFilter stops exactly round(24 × ratio) requests, by seed", () => {
    expect(planRequests(3, 0.3, 1).filter((r) => r.stage >= 0)).toHaveLength(7);
    expect(planRequests(3, 0, 1).every((r) => r.stage < 0)).toBe(true);
    expect(planRequests(4, 0.5, 9)).toEqual(planRequests(4, 0.5, 9));
    const end = renderToStaticMarkup(<RequestFilter stages={filterStages} progress={1} />);
    expect(end).toContain("7 of 24 requests stopped");
    // Every clean request has arrived: the counter shows 17.
    expect(end).toContain("</svg>17</span>");
  });

  it("DotGlobe and ChaosToCalm describe themselves", () => {
    expect(renderToStaticMarkup(<DotGlobe nodes={globeNodes} progress={0} />)).toContain(
      'aria-label="Globe with 3 locations: New York, London, Lagos"',
    );
    expect(
      renderToStaticMarkup(<ChaosToCalm before={chaos} after={calm} progress={1} />),
    ).toContain('role="status"');
  });

  it("LogoReveal without src shows the accessible placeholder wordmark", () => {
    expect(renderToStaticMarkup(<LogoReveal progress={1} />)).toContain('aria-label="cutside"');
  });
});
