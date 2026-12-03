export interface BrandPalette {
  paper: string;
  ink: string;
  accent: string;
  spotCyan?: string;
  surface: string;
  muted: string;
  darkSurface: string;
  border: string;
  darkBorder: string;
}

export interface BrandTokens {
  brandName: string;
  wordmark: string;
  manifesto?: string;
  catalogCode?: string;
  handle: string;
  tickerText?: string;
  aesthetic?: string;
  logo?: {
    ink?: string;
    light?: string;
  };
  ghostLines?: string[];
  visualAnchor?: {
    stylePrefix?: string;
    photoFilter?: string;
  };
  palette: BrandPalette;
  typography: {
    display: string;
    editorial?: string;
    sans: string;
    mono: string;
  };
  rules: {
    oneAccentWordOnly: boolean;
    grainOpacity: number;
    logoPosition: string;
    banEmDash: boolean;
    maxWordsPerHeadline: number;
    maxWordsPerSlideBody: number;
    bannedPhrases: string[];
  };
  funnel: {
    defaultPsLine: string;
    followLeft: string;
    followRight: string;
  };
}

export type SlideTemplate =
  | "cover-hook"
  | "step-card"
  | "terminal-proof"
  | "before-after"
  | "cta-closer"
  | "arthouse-cover"
  | "arthouse-gallery-plate"
  | "arthouse-split-editorial"
  | "arthouse-ink-poster"
  | "arthouse-manuscript"
  | "arthouse-cinema-bleed"
  | "arthouse-monolith"
  | "arthouse-cta"
  | "promo-hero"
  | "promo-menu"
  | "promo-order"
  | "riso-poster"
  | "brutalist-poster"
  | "swiss-zine-poster"
  | "launch-video-16x9";

export type WidgetType =
  | "outliers-table"
  | "brand-spec"
  | "copy-linter"
  | "asset-finder"
  | "render-progress"
  | "skill-tree"
  | "terminal-run"
  | "split-compare";

export interface OutlierRow {
  post: string;
  metric: string;
  multiplier: string;
  highlight?: boolean;
}

export interface CopyLinterWidgetData {
  filename: string;
  hookLine: string;
  hookAnnotation: string;
  lines: string[];
  stampText: string;
  statusBadge: string;
}

export interface AssetFinderWidgetData {
  pills: string[];
  promptText: string;
  folderName: string;
  files: Array<{ name: string; tag: string; color: string }>;
}

export interface RenderProgressWidgetData {
  command: string;
  totalFrames: number;
  cards: Array<{ label: string; dark?: boolean }>;
  destination: string;
}

export interface SkillTreeWidgetData {
  rootPath: string;
  entries: Array<{ name: string; role: string }>;
  agents: string[];
}

export interface SlideData {
  index: number;
  totalSlides?: number;
  id: string;
  template: SlideTemplate;
  theme: "dark" | "paper";
  headerDark?: boolean;
  stepBadge?: string;
  activeNavIndex?: number;
  assetUrl?: string;
  secondaryAssetUrl?: string;
  avatarUrl?: string;
  pills?: string[];
  eyebrow?: string;
  headline: string;
  accentWord?: string;
  body?: string;
  boldPhrase?: string;
  subline?: string;
  roleNumber?: string;
  roleLabel?: string;
  mediumLabel?: string;
  ctaLead?: string;
  ctaAction?: string;
  ctaBanner?: string;
  ctaKeyword?: string;
  priceBadge?: string;
  priceSub?: string;
  priceUnit?: string;
  photoCaptionLeft?: string;
  photoCaptionRight?: string;
  menuItems?: Array<{ name: string; price: string; detail?: string; tag?: string }>;
  orderSteps?: string[];
  stackLines?: string[];
  stamp?: string;
  swipeLabel?: string;
  widgetType?: WidgetType;
  widgetTitle?: string;
  outliers?: OutlierRow[];
  brandRules?: string[];
  copyLinter?: CopyLinterWidgetData;
  assetFinder?: AssetFinderWidgetData;
  renderProgress?: RenderProgressWidgetData;
  skillTree?: SkillTreeWidgetData;
}

export type SingleSlideProps = {
  brand: BrandTokens;
  navTabs: string[];
  slide: SlideData;
  isReel?: boolean;
  /** Card length; render-campaign derives it from cardDurationSec / durationSec. Defaults to 150. */
  durationInFrames?: number;
  fps?: number;
};

export type ReelCampaignProps = {
  brand: BrandTokens;
  navTabs: string[];
  slides: SlideData[];
  framesPerSlide: number;
  fps?: number;
  /** Path inside remotion/public (e.g. "studio-assets/<id>/soundtrack.wav"). */
  audioSrc?: string;
};
