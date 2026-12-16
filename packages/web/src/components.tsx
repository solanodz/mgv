"use client";
import {
  Background as BackgroundCore,
  Loader as LoaderCore,
  loaderTiming,
  ShaderBackground as ShaderBackgroundCore,
  shaderBackgroundTiming,
  backgroundTiming,
  Card as CardCore,
  CardGrid as CardGridCore,
  cardGridTiming,
  cardTiming,
  Counter as CounterCore,
  counterTiming,
  CTA as CTACore,
  ctaTiming,
  DeviceMockup as DeviceMockupCore,
  deviceMockupTiming,
  FeatureList as FeatureListCore,
  featureListTiming,
  LogoReveal as LogoRevealCore,
  logoRevealTiming,
  Subtitle as SubtitleCore,
  subtitleTiming,
  Badge as BadgeCore,
  badgeTiming,
  BarChart as BarChartCore,
  barChartTiming,
  CodeBlock as CodeBlockCore,
  codeBlockTiming,
  Highlight as HighlightCore,
  highlightTiming,
  Quote as QuoteCore,
  quoteTiming,
  Stat as StatCore,
  statTiming,
  Timeline as TimelineCore,
  timelineTiming,
  Transition as TransitionCore,
  transitionTiming,
  LineChart as LineChartCore,
  lineChartTiming,
  DonutChart as DonutChartCore,
  donutChartTiming,
  ActivityGrid as ActivityGridCore,
  activityGridTiming,
  Marquee as MarqueeCore,
  marqueeTiming,
  ChatThread as ChatThreadCore,
  chatThreadTiming,
  TaskList as TaskListCore,
  taskListTiming,
  Island as IslandCore,
  islandTiming,
  NotificationStack as NotificationStackCore,
  notificationStackTiming,
  PromptInput as PromptInputCore,
  promptInputTiming,
  Tabs as TabsCore,
  tabsTiming,
  Progress as ProgressCore,
  progressTiming,
  CodeInput as CodeInputCore,
  codeInputTiming,
  ToggleList as ToggleListCore,
  toggleListTiming,
  CommandPalette as CommandPaletteCore,
  commandPaletteTiming,
  Terminal as TerminalCore,
  terminalTiming,
  DiffView as DiffViewCore,
  diffViewTiming,
  CursorPath as CursorPathCore,
  cursorPathTiming,
  Pricing as PricingCore,
  pricingTiming,
  AvatarStack as AvatarStackCore,
  avatarStackTiming,
  Rating as RatingCore,
  ratingTiming,
  FunnelChart as FunnelChartCore,
  funnelChartTiming,
  Burst as BurstCore,
  burstTiming,
  SwipeDeck as SwipeDeckCore,
  swipeDeckTiming,
  ChromaticText as ChromaticTextCore,
  chromaticTextTiming,
  DotGlobe as DotGlobeCore,
  dotGlobeTiming,
  RequestFilter as RequestFilterCore,
  requestFilterTiming,
  ChaosToCalm as ChaosToCalmCore,
  chaosToCalmTiming,
} from "@repo/core";
import { createWebAdapter } from "./create.js";

export const Subtitle = createWebAdapter(SubtitleCore, subtitleTiming, "Subtitle");
export const Background = createWebAdapter(BackgroundCore, backgroundTiming, "Background");
export const ShaderBackground = createWebAdapter(
  ShaderBackgroundCore,
  shaderBackgroundTiming,
  "ShaderBackground",
);
export const Loader = createWebAdapter(LoaderCore, loaderTiming, "Loader");
export const CTA = createWebAdapter(CTACore, ctaTiming, "CTA");
export const LogoReveal = createWebAdapter(LogoRevealCore, logoRevealTiming, "LogoReveal");
export const Counter = createWebAdapter(CounterCore, counterTiming, "Counter");
export const FeatureList = createWebAdapter(FeatureListCore, featureListTiming, "FeatureList");
export const Card = createWebAdapter(CardCore, cardTiming, "Card");
export const CardGrid = createWebAdapter(CardGridCore, cardGridTiming, "CardGrid");
export const DeviceMockup = createWebAdapter(DeviceMockupCore, deviceMockupTiming, "DeviceMockup");
export const Badge = createWebAdapter(BadgeCore, badgeTiming, "Badge");
export const BarChart = createWebAdapter(BarChartCore, barChartTiming, "BarChart");
export const CodeBlock = createWebAdapter(CodeBlockCore, codeBlockTiming, "CodeBlock");
export const Highlight = createWebAdapter(HighlightCore, highlightTiming, "Highlight");
export const Quote = createWebAdapter(QuoteCore, quoteTiming, "Quote");
export const Stat = createWebAdapter(StatCore, statTiming, "Stat");
export const Timeline = createWebAdapter(TimelineCore, timelineTiming, "Timeline");
export const Transition = createWebAdapter(TransitionCore, transitionTiming, "Transition");
export const LineChart = createWebAdapter(LineChartCore, lineChartTiming, "LineChart");
export const DonutChart = createWebAdapter(DonutChartCore, donutChartTiming, "DonutChart");
export const ActivityGrid = createWebAdapter(ActivityGridCore, activityGridTiming, "ActivityGrid");
export const Marquee = createWebAdapter(MarqueeCore, marqueeTiming, "Marquee");
export const ChatThread = createWebAdapter(ChatThreadCore, chatThreadTiming, "ChatThread");
export const TaskList = createWebAdapter(TaskListCore, taskListTiming, "TaskList");
export const Island = createWebAdapter(IslandCore, islandTiming, "Island");
export const NotificationStack = createWebAdapter(
  NotificationStackCore,
  notificationStackTiming,
  "NotificationStack",
);
export const PromptInput = createWebAdapter(PromptInputCore, promptInputTiming, "PromptInput");
export const Tabs = createWebAdapter(TabsCore, tabsTiming, "Tabs");
export const Progress = createWebAdapter(ProgressCore, progressTiming, "Progress");
export const CodeInput = createWebAdapter(CodeInputCore, codeInputTiming, "CodeInput");
export const ToggleList = createWebAdapter(ToggleListCore, toggleListTiming, "ToggleList");
export const CommandPalette = createWebAdapter(
  CommandPaletteCore,
  commandPaletteTiming,
  "CommandPalette",
);
export const Terminal = createWebAdapter(TerminalCore, terminalTiming, "Terminal");
export const DiffView = createWebAdapter(DiffViewCore, diffViewTiming, "DiffView");
export const CursorPath = createWebAdapter(CursorPathCore, cursorPathTiming, "CursorPath");
export const Pricing = createWebAdapter(PricingCore, pricingTiming, "Pricing");
export const AvatarStack = createWebAdapter(AvatarStackCore, avatarStackTiming, "AvatarStack");
export const Rating = createWebAdapter(RatingCore, ratingTiming, "Rating");
export const FunnelChart = createWebAdapter(FunnelChartCore, funnelChartTiming, "FunnelChart");
export const Burst = createWebAdapter(BurstCore, burstTiming, "Burst");
export const SwipeDeck = createWebAdapter(SwipeDeckCore, swipeDeckTiming, "SwipeDeck");
export const ChromaticText = createWebAdapter(
  ChromaticTextCore,
  chromaticTextTiming,
  "ChromaticText",
);
export const DotGlobe = createWebAdapter(DotGlobeCore, dotGlobeTiming, "DotGlobe");
export const RequestFilter = createWebAdapter(
  RequestFilterCore,
  requestFilterTiming,
  "RequestFilter",
);
export const ChaosToCalm = createWebAdapter(ChaosToCalmCore, chaosToCalmTiming, "ChaosToCalm");
