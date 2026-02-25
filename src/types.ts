export type SourceType = "text";

export interface TextSource {
  id: string;
  name: string;
  type: SourceType;
  content: string;
}

export type PaneKind = "text";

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

  // linked-frame (optional, for later)
  flowId?: string;
  flowOrder?: number;

  fontSize: number;
  lineHeight: number;
  padding: number;
}

export interface ReaderProject {
  panes: Pane[];
  sources: TextSource[];
  selectedPaneId?: string;
}