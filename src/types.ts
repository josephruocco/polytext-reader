export type SourceType = "text";

export interface TextSource {
  id: string;
  name: string;
  type: SourceType;
  content: string;
}

export type PaneKind = "text" | "ltext";

export type LTextLayout = {
  // ratios relative to pane inner content area (after padding + header)
  topHeightRatio: number; // e.g. 0.42
  topWidthRatio: number; // e.g. 0.62
  gap: number; // px gap between top and bottom region
  side: "left" | "right";
};

export interface Pane {
  id: string;
  title: string;
  kind: PaneKind;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;

  sourceId?: string;

  fontSize: number;
  lineHeight: number;
  padding: number;

  // Only used when kind === "ltext"
  ltext?: LTextLayout;
}

export interface ReaderProject {
  panes: Pane[];
  sources: TextSource[];
  selectedPaneId?: string;
}