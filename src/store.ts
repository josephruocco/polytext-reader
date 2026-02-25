import { create } from "zustand";
import type { Pane, ReaderProject, TextSource } from "./types";

const CANVAS_W = 1600;
const CANVAS_H = 1000;

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function defaultProject(): ReaderProject {
  const srcCenter = uid("src");
  const srcSide = uid("src");
  const srcNotes = uid("src");

  const sources: TextSource[] = [
    {
      id: srcCenter,
      name: "Center Text",
      type: "text",
      content:
        "Drop a file into any pane.\n\nUse Make L-shape on a pane to turn it into ONE connected Talmud-style block: narrow top region flowing into wide bottom region.\n\nUse Mirror L to flip which side the narrow region sits on.",
    },
    {
      id: srcSide,
      name: "Commentary",
      type: "text",
      content:
        "Commentary text.\n\nResize the pane and the split adjusts.\n\nNow: scrolling works inside the L block, and the flow split snaps to word boundaries.",
    },
    { id: srcNotes, name: "Notes", type: "text", content: "Notes go here." },
  ];

  const panes: Pane[] = [
    {
      id: uid("pane"),
      title: "Center",
      kind: "text",
      x: 420,
      y: 70,
      w: 600,
      h: 660,
      z: 3,
      sourceId: srcCenter,
      fontSize: 19,
      lineHeight: 1.55,
      padding: 16,
    },
    {
      id: uid("pane"),
      title: "Commentary",
      kind: "text",
      x: 60,
      y: 70,
      w: 330,
      h: 660,
      z: 2,
      sourceId: srcSide,
      fontSize: 16,
      lineHeight: 1.5,
      padding: 14,
    },
    {
      id: uid("pane"),
      title: "Notes",
      kind: "text",
      x: 1050,
      y: 70,
      w: 490,
      h: 660,
      z: 2,
      sourceId: srcNotes,
      fontSize: 16,
      lineHeight: 1.5,
      padding: 14,
    },
    {
      id: uid("pane"),
      title: "Bottom Scratch",
      kind: "text",
      x: 60,
      y: 760,
      w: 1480,
      h: 200,
      z: 1,
      sourceId: srcNotes,
      fontSize: 15,
      lineHeight: 1.45,
      padding: 14,
    },
  ];

  return { panes, sources, selectedPaneId: panes[0].id };
}

type State = {
  project: ReaderProject;
  canvas: { w: number; h: number };

  resetTemplate: () => void;
  load: () => void;
  save: () => void;

  selectPane: (id?: string) => void;
  bringToFront: (id: string) => void;

  updatePane: (id: string, patch: Partial<Pane>) => void;
  addPane: () => void;
  deletePane: (id: string) => void;

  createSource: (name: string, content: string) => string;
  assignSourceToPane: (paneId: string, sourceId: string) => void;
  updateSource: (sourceId: string, content: string) => void;

  dropTextFileIntoPane: (paneId: string, fileName: string, content: string) => void;

  // L-shape controls
  makeLShapeFromPane: (paneId: string) => void; // toggle on/off
  mirrorLShapeSide: (paneId: string) => void; // flip left/right
};

export const useReaderStore = create<State>((set, get) => ({
  project: defaultProject(),
  canvas: { w: CANVAS_W, h: CANVAS_H },

  resetTemplate: () => set({ project: defaultProject() }),

  load: () => {
    const raw = localStorage.getItem("polytext-project");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as ReaderProject;
      if (parsed?.panes?.length && parsed?.sources?.length) set({ project: parsed });
    } catch {
      // ignore
    }
  },

  save: () => {
    localStorage.setItem("polytext-project", JSON.stringify(get().project));
  },

  selectPane: (id) => set((s) => ({ project: { ...s.project, selectedPaneId: id } })),

  bringToFront: (id) =>
    set((s) => {
      const maxZ = Math.max(...s.project.panes.map((p) => p.z), 0);
      return {
        project: {
          ...s.project,
          panes: s.project.panes.map((p) => (p.id === id ? { ...p, z: maxZ + 1 } : p)),
          selectedPaneId: id,
        },
      };
    }),

  updatePane: (id, patch) =>
    set((s) => ({
      project: {
        ...s.project,
        panes: s.project.panes.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      },
    })),

  addPane: () =>
    set((s) => {
      const maxZ = Math.max(...s.project.panes.map((p) => p.z), 0);
      const firstSource = s.project.sources[0]?.id;
      const pane: Pane = {
        id: uid("pane"),
        title: "New Pane",
        kind: "text",
        x: 120,
        y: 120,
        w: 360,
        h: 240,
        z: maxZ + 1,
        sourceId: firstSource,
        fontSize: 16,
        lineHeight: 1.5,
        padding: 14,
      };
      return {
        project: { ...s.project, panes: [...s.project.panes, pane], selectedPaneId: pane.id },
      };
    }),

  deletePane: (id) =>
    set((s) => ({
      project: {
        ...s.project,
        panes: s.project.panes.filter((p) => p.id !== id),
        selectedPaneId: s.project.selectedPaneId === id ? undefined : s.project.selectedPaneId,
      },
    })),

  createSource: (name, content) => {
    const id = uid("src");
    set((s) => ({
      project: {
        ...s.project,
        sources: [...s.project.sources, { id, name, type: "text", content }],
      },
    }));
    return id;
  },

  assignSourceToPane: (paneId, sourceId) =>
    set((s) => ({
      project: {
        ...s.project,
        panes: s.project.panes.map((p) => (p.id === paneId ? { ...p, sourceId } : p)),
      },
    })),

  updateSource: (sourceId, content) =>
    set((s) => ({
      project: {
        ...s.project,
        sources: s.project.sources.map((src) => (src.id === sourceId ? { ...src, content } : src)),
      },
    })),

  dropTextFileIntoPane: (paneId, fileName, content) => {
    const sourceId = get().createSource(fileName, content);
    get().assignSourceToPane(paneId, sourceId);
    get().bringToFront(paneId);
  },

  makeLShapeFromPane: (paneId) =>
    set((s) => {
      const panes = s.project.panes;
      const target = panes.find((p) => p.id === paneId);
      if (!target) return s;

      const maxZ = Math.max(...panes.map((p) => p.z), 0);

      if (target.kind === "ltext") {
        const next = panes.map((p) =>
          p.id === paneId ? { ...p, kind: "text" as const, ltext: undefined, z: maxZ + 1 } : p
        );
        return { project: { ...s.project, panes: next } };
      }

      const nextPane: Pane = {
        ...target,
        z: maxZ + 1,
        kind: "ltext",
        ltext: {
          topHeightRatio: 0.42,
          topWidthRatio: 0.62,
          gap: 12,
          side: "left",
        },
      };

      const next = panes.map((p) => (p.id === paneId ? nextPane : p));
      return { project: { ...s.project, panes: next, selectedPaneId: paneId } };
    }),

  mirrorLShapeSide: (paneId) =>
    set((s) => {
      const panes = s.project.panes;
      const target = panes.find((p) => p.id === paneId);
      if (!target || target.kind !== "ltext" || !target.ltext) return s;

      const maxZ = Math.max(...panes.map((p) => p.z), 0);

      const nextPane: Pane = {
        ...target,
        z: maxZ + 1,
        ltext: {
          ...target.ltext,
          side: target.ltext.side === "left" ? "right" : "left",
        },
      };

      const next = panes.map((p) => (p.id === paneId ? nextPane : p));
      return { project: { ...s.project, panes: next, selectedPaneId: paneId } };
    }),
}));