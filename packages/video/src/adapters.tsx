import {
  ChaosToCalm,
  chaosToCalmTiming,
  DotGlobe,
  dotGlobeTiming,
  RequestFilter,
  requestFilterTiming,
  ChromaticText,
  chromaticTextTiming,
  Tabs,
  tabsTiming,
  Progress,
  progressTiming,
  CodeInput,
  codeInputTiming,
  ToggleList,
  toggleListTiming,
  CommandPalette,
  commandPaletteTiming,
  Terminal,
  terminalTiming,
  DiffView,
  diffViewTiming,
  CursorPath,
  cursorPathTiming,
  Pricing,
  pricingTiming,
  AvatarStack,
  avatarStackTiming,
  Rating,
  ratingTiming,
  FunnelChart,
  funnelChartTiming,
  Burst,
  burstTiming,
  SwipeDeck,
  swipeDeckTiming,
  LineChart,
  lineChartTiming,
  DonutChart,
  donutChartTiming,
  ActivityGrid,
  activityGridTiming,
  Marquee,
  marqueeTiming,
  ChatThread,
  chatThreadTiming,
  TaskList,
  taskListTiming,
  Island,
  islandTiming,
  NotificationStack,
  notificationStackTiming,
  PromptInput,
  promptInputTiming,
  Background,
  Loader,
  loaderTiming,
  ShaderBackground,
  shaderBackgroundTiming,
  Badge,
  badgeTiming,
  BarChart,
  barChartTiming,
  CodeBlock,
  codeBlockTiming,
  Highlight,
  highlightTiming,
  Quote,
  quoteTiming,
  Stat,
  statTiming,
  Timeline,
  timelineTiming,
  Transition as TransitionCurtain,
  transitionTiming,
  backgroundTiming,
  Card,
  CardGrid,
  cardGridTiming,
  cardTiming,
  Counter,
  counterTiming,
  CTA,
  ctaTiming,
  DeviceMockup,
  deviceMockupTiming,
  FeatureList,
  featureListTiming,
  LogoReveal,
  logoRevealTiming,
  Subtitle,
  subtitleTiming,
  TitleReveal,
  titleRevealTiming,
  type ImageComponent,
  isVideoSrc,
  type Orientation,
  type Timing,
} from "@repo/core";
import type { ComponentName, TimelineItem } from "@repo/schema";
import type { ReactElement } from "react";
import { Img, OffthreadVideo, staticFile } from "remotion";

export type Common = { progress: number; scale: "video"; orientation: Orientation };

type PropsOf<K extends ComponentName> = Extract<TimelineItem, { component: K }>["props"];

/** Remotion's <Img> waits for the image to load before rendering the frame. */
// A recording plays muted from the start of its shot (the shot's Sequence).
const VideoImage: ImageComponent = ({ src, alt, style }) =>
  isVideoSrc(src) ? (
    <OffthreadVideo src={staticFile(src)} muted style={style} />
  ) : (
    <Img src={staticFile(src)} alt={alt} style={style} />
  );

const columnsFor = (orientation: Orientation, count: number): number =>
  orientation === "portrait"
    ? 1
    : orientation === "square"
      ? Math.min(2, count)
      : Math.min(3, count);

/** One video adapter per registry component. A missing one is a type error. */
export const adapters: {
  [K in ComponentName]: { timing: Timing; render: (props: PropsOf<K>, c: Common) => ReactElement };
} = {
  TitleReveal: { timing: titleRevealTiming, render: (p, c) => <TitleReveal {...p} {...c} /> },
  Subtitle: { timing: subtitleTiming, render: (p, c) => <Subtitle {...p} {...c} /> },
  Background: { timing: backgroundTiming, render: (p, c) => <Background {...p} {...c} /> },
  ShaderBackground: {
    timing: shaderBackgroundTiming,
    render: (p, c) => <ShaderBackground {...p} {...c} />,
  },
  Loader: { timing: loaderTiming, render: (p, c) => <Loader {...defined(p)} {...c} /> },
  CTA: { timing: ctaTiming, render: (p, c) => <CTA {...defined(p)} {...c} /> },
  LogoReveal: {
    timing: logoRevealTiming,
    render: (p, c) => <LogoReveal {...defined(p)} Image={VideoImage} {...c} />,
  },
  Counter: { timing: counterTiming, render: (p, c) => <Counter {...defined(p)} {...c} /> },
  FeatureList: { timing: featureListTiming, render: (p, c) => <FeatureList {...p} {...c} /> },
  Card: { timing: cardTiming, render: (p, c) => <Card {...defined(p)} {...c} /> },
  CardGrid: {
    timing: cardGridTiming,
    render: (p, c) => (
      <CardGrid
        cards={p.cards.map(defined)}
        variant={p.variant}
        cardVariant={p.cardVariant}
        columns={columnsFor(c.orientation, p.cards.length)}
        {...c}
      />
    ),
  },
  DeviceMockup: {
    timing: deviceMockupTiming,
    render: (p, c) => <DeviceMockup {...defined(p)} Image={VideoImage} {...c} />,
  },
  Highlight: { timing: highlightTiming, render: (p, c) => <Highlight {...p} {...c} /> },
  Quote: {
    timing: quoteTiming,
    render: (p, c) => <Quote {...defined(p)} Image={VideoImage} {...c} />,
  },
  Stat: { timing: statTiming, render: (p, c) => <Stat {...defined(p)} {...c} /> },
  BarChart: { timing: barChartTiming, render: (p, c) => <BarChart {...defined(p)} {...c} /> },
  Badge: { timing: badgeTiming, render: (p, c) => <Badge {...defined(p)} {...c} /> },
  Timeline: {
    timing: timelineTiming,
    render: (p, c) => (
      <Timeline
        items={p.items.map(defined)}
        // In 9:16 the horizontal line doesn't fit: force vertical.
        variant={c.orientation === "portrait" ? "vertical" : p.variant}
        {...c}
      />
    ),
  },
  CodeBlock: { timing: codeBlockTiming, render: (p, c) => <CodeBlock {...defined(p)} {...c} /> },
  Transition: {
    timing: transitionTiming,
    render: (p, c) => <TransitionCurtain {...p} {...c} />,
  },
  LineChart: { timing: lineChartTiming, render: (p, c) => <LineChart {...defined(p)} {...c} /> },
  DonutChart: {
    timing: donutChartTiming,
    render: (p, c) => <DonutChart {...defined(p)} {...c} />,
  },
  ActivityGrid: {
    timing: activityGridTiming,
    // In 9:16 the grid is capped at 20 weeks so it fits the safe width.
    render: (p, c) => (
      <ActivityGrid
        {...defined(p)}
        weeks={c.orientation === "portrait" ? Math.min(20, p.weeks) : p.weeks}
        {...c}
      />
    ),
  },
  Marquee: { timing: marqueeTiming, render: (p, c) => <Marquee {...p} {...c} /> },
  ChatThread: { timing: chatThreadTiming, render: (p, c) => <ChatThread {...p} {...c} /> },
  TaskList: { timing: taskListTiming, render: (p, c) => <TaskList {...p} {...c} /> },
  Island: {
    timing: islandTiming,
    render: (p, c) => <Island {...p} states={p.states.map(defined)} {...c} />,
  },
  NotificationStack: {
    timing: notificationStackTiming,
    render: (p, c) => <NotificationStack {...p} items={p.items.map(defined)} {...c} />,
  },
  PromptInput: { timing: promptInputTiming, render: (p, c) => <PromptInput {...p} {...c} /> },
  Tabs: { timing: tabsTiming, render: (p, c) => <Tabs {...defined(p)} {...c} /> },
  Progress: { timing: progressTiming, render: (p, c) => <Progress {...defined(p)} {...c} /> },
  CodeInput: { timing: codeInputTiming, render: (p, c) => <CodeInput {...p} {...c} /> },
  ToggleList: {
    timing: toggleListTiming,
    render: (p, c) => <ToggleList {...p} items={p.items.map(defined)} {...c} />,
  },
  CommandPalette: {
    timing: commandPaletteTiming,
    render: (p, c) => <CommandPalette {...defined(p)} items={p.items.map(defined)} {...c} />,
  },
  Terminal: { timing: terminalTiming, render: (p, c) => <Terminal {...p} {...c} /> },
  DiffView: { timing: diffViewTiming, render: (p, c) => <DiffView {...p} {...c} /> },
  CursorPath: {
    timing: cursorPathTiming,
    render: (p, c) => <CursorPath {...defined(p)} targets={p.targets.map(defined)} {...c} />,
  },
  Pricing: {
    timing: pricingTiming,
    render: (p, c) => <Pricing {...p} plans={p.plans.map(defined)} {...c} />,
  },
  AvatarStack: {
    timing: avatarStackTiming,
    render: (p, c) => <AvatarStack {...defined(p)} {...c} />,
  },
  Rating: { timing: ratingTiming, render: (p, c) => <Rating {...defined(p)} {...c} /> },
  FunnelChart: {
    timing: funnelChartTiming,
    render: (p, c) => <FunnelChart {...defined(p)} {...c} />,
  },
  Burst: { timing: burstTiming, render: (p, c) => <Burst {...defined(p)} {...c} /> },
  SwipeDeck: {
    timing: swipeDeckTiming,
    render: (p, c) => <SwipeDeck {...p} cards={p.cards.map(defined)} {...c} />,
  },
  ChromaticText: {
    timing: chromaticTextTiming,
    render: (p, c) => <ChromaticText {...defined(p)} {...c} />,
  },
  DotGlobe: {
    timing: dotGlobeTiming,
    render: (p, c) => <DotGlobe {...defined(p)} nodes={p.nodes.map(defined)} {...c} />,
  },
  RequestFilter: {
    timing: requestFilterTiming,
    render: (p, c) => <RequestFilter {...p} stages={p.stages.map(defined)} {...c} />,
  },
  ChaosToCalm: {
    timing: chaosToCalmTiming,
    render: (p, c) => (
      <ChaosToCalm {...p} before={{ ...p.before, items: p.before.items.map(defined) }} {...c} />
    ),
  },
};

type Defined<T> = { [K in keyof T]: Exclude<T[K], undefined> };

/** Zod leaves missing optionals as `undefined`; core uses exactOptionalPropertyTypes. */
export function defined<T extends object>(props: T): Defined<T> {
  return Object.fromEntries(
    Object.entries(props).filter(([, value]) => value !== undefined),
  ) as Defined<T>;
}

export function renderAdapter<K extends ComponentName>(
  component: K,
  props: PropsOf<K>,
  common: Common,
): ReactElement {
  return adapters[component].render(props, common);
}
