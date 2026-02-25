import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Rnd } from "react-rnd";
import { useReaderStore } from "./store";
import type { Pane, TextSource } from "./types";
import { importFile } from "./importers";

const MIN_W = 220;
const MIN_H = 180;

export default function App() {
  const {
    project,
    canvas,
    load,
    save,
    resetTemplate,
    addPane,
    selectPane,
    bringToFront,
    updatePane,
    deletePane,
    updateSource,
    assignSourceToPane,
    dropTextFileIntoPane,
    makeLShapeFromPane,
    mirrorLShapeSide,
  } = useReaderStore();

  const [showEditor, setShowEditor] = useState(true);

  useEffect(() => {
    load();
  }, [load]);

  const selectedPane = project.panes.find((p) => p.id === project.selectedPaneId);
  const selectedSource = project.sources.find((s) => s.id === selectedPane?.sourceId);

  return (
    <div style={styles.app}>
      <div style={styles.topbar}>
        <div style={styles.brand}>PolyText Reader</div>

        <div style={styles.row}>
          <button style={styles.btn} onClick={addPane}>
            + Pane
          </button>

          <button
            style={styles.btn}
            onClick={() => selectedPane && makeLShapeFromPane(selectedPane.id)}
            disabled={!selectedPane}
            title="Toggle L-shape rendering for the selected pane"
          >
            Make L-shape
          </button>

          <button
            style={styles.btn}
            onClick={() => selectedPane && mirrorLShapeSide(selectedPane.id)}
            disabled={!selectedPane || selectedPane.kind !== "ltext"}
            title="Flip the L-shape left/right"
          >
            Mirror L
          </button>

          <button style={styles.btn} onClick={save}>
            Save
          </button>

          <button style={styles.btn} onClick={resetTemplate}>
            Reset
          </button>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={showEditor}
              onChange={(e) => setShowEditor(e.target.checked)}
            />
            Source editor
          </label>
        </div>
      </div>

      <div style={styles.body}>
        <div style={styles.canvasWrap}>
          <div style={{ ...styles.canvas, width: canvas.w, height: canvas.h }}>
            {[...project.panes]
              .sort((a, b) => a.z - b.z)
              .map((pane) => (
                <PaneWindow
                  key={pane.id}
                  pane={pane}
                  getSource={(id) => project.sources.find((s) => s.id === id)}
                  onFocus={() => {
                    selectPane(pane.id);
                    bringToFront(pane.id);
                  }}
                  onMoveResize={(patch) => updatePane(pane.id, patch)}
                  onDelete={() => deletePane(pane.id)}
                  onDropImported={(title, text) => dropTextFileIntoPane(pane.id, title, text)}
                />
              ))}
          </div>
        </div>

        <Sidebar
          showEditor={showEditor}
          pane={selectedPane}
          source={selectedSource}
          sources={project.sources}
          onBringFront={(id) => bringToFront(id)}
          onUpdatePane={(id, patch) => updatePane(id, patch)}
          onDeletePane={(id) => deletePane(id)}
          onAssignSource={(paneId, sourceId) => assignSourceToPane(paneId, sourceId)}
          onUpdateSource={(sourceId, content) => updateSource(sourceId, content)}
        />
      </div>

      <div style={styles.footer}>
        Canvas L-flow: line width changes with Y while scrolling.
      </div>
    </div>
  );
}

function PaneWindow(props: {
  pane: Pane;
  getSource: (id?: string) => TextSource | undefined;
  onFocus: () => void;
  onMoveResize: (patch: Partial<Pane>) => void;
  onDelete: () => void;
  onDropImported: (title: string, text: string) => void;
}) {
  const { pane } = props;
  const source = props.getSource(pane.sourceId);

  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    setBusy(true);
    try {
      const imported = await importFile(file);
      props.onDropImported(imported.title, imported.text);
    } catch (err: any) {
      alert(err?.message ?? "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Rnd
      size={{ width: pane.w, height: pane.h }}
      position={{ x: pane.x, y: pane.y }}
      minWidth={MIN_W}
      minHeight={MIN_H}
      bounds="parent"
      onDragStart={props.onFocus}
      onResizeStart={props.onFocus}
      onDragStop={(_, d) => props.onMoveResize({ x: d.x, y: d.y })}
      onResizeStop={(_, __, ref, ___, pos) =>
        props.onMoveResize({
          x: pos.x,
          y: pos.y,
          w: ref.offsetWidth,
          h: ref.offsetHeight,
        })
      }
      style={{
        ...styles.paneOuter,
        zIndex: pane.z,
        borderColor: dragOver ? "#7fb8ff" : "#3a3f49",
        opacity: busy ? 0.9 : 1,
        boxShadow: dragOver
          ? "0 0 0 2px rgba(127,184,255,0.35), 0 10px 40px rgba(0,0,0,0.35)"
          : "0 10px 30px rgba(0,0,0,0.35)",
      }}
    >
      <div
        style={styles.paneInner}
        onMouseDown={props.onFocus}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <div style={styles.paneHeader}>
          <strong style={{ fontSize: 13 }}>{pane.title}</strong>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {busy ? (
              <span style={{ fontSize: 11, color: "#cfe3ff" }}>importing…</span>
            ) : (
              <span style={{ fontSize: 11, color: "#aeb4bf" }}>
                {Math.round(pane.w)}×{Math.round(pane.h)}
              </span>
            )}
            <button
              style={styles.btnTiny}
              onClick={(ev) => {
                ev.stopPropagation();
                props.onDelete();
              }}
              title="Delete pane"
            >
              ✕
            </button>
          </div>
        </div>

        {pane.kind === "ltext" ? (
          <CanvasLTextBody pane={pane} source={source} />
        ) : (
          <div
            style={{
              ...styles.textViewport,
              padding: pane.padding,
              fontSize: pane.fontSize,
              lineHeight: String(pane.lineHeight),
            }}
          >
            {source?.content || (
              <div style={{ opacity: 0.6 }}>
                Drop a file here (.txt/.md/.pdf/.epub/.html) or assign a source in the sidebar.
              </div>
            )}
          </div>
        )}
      </div>
    </Rnd>
  );
}

/**
 * True L-flow rendering:
 * - one continuous text stream
 * - line width depends on y
 *   - if y < topH: width = topW and x depends on side (left/right)
 *   - else: width = bodyW and x = 0
 * - uses canvas for measure + draw
 * - scroll container drives which lines are drawn
 */
function CanvasLTextBody({ pane, source }: { pane: Pane; source?: TextSource }) {
  const headerPx = 34;

  const pad = pane.padding;
  const innerH = Math.max(1, pane.h - headerPx);

  // Content box (inside padding)
  const bodyW = Math.max(1, pane.w - pad * 2);
  const bodyH = Math.max(1, innerH - pad * 2);

  const layout = pane.ltext!;
  const side = layout.side ?? "left";

  const gap = Math.max(0, layout.gap);
  const topH = Math.max(40, Math.floor(bodyH * layout.topHeightRatio));
  const topW = Math.max(120, Math.floor(bodyW * layout.topWidthRatio));

  const fontSize = pane.fontSize;
  const lineHeightPx = Math.max(10, Math.floor(fontSize * pane.lineHeight));
  const font = `${fontSize}px Georgia, ui-serif, serif`;

  const text = source?.content ?? "";

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const lines = useMemo(() => {
    return layoutLTextLines({
      text,
      bodyW,
      topW,
      topH,
      gap,
      side,
      font,
      lineHeightPx,
    });
  }, [text, bodyW, topW, topH, gap, side, font, lineHeightPx]);

  const totalHeight = useMemo(() => {
    if (lines.length === 0) return bodyH;
    const last = lines[lines.length - 1];
    // ensure scroll area is at least viewport height
    return Math.max(bodyH, last.y + lineHeightPx * 2);
  }, [lines, bodyH, lineHeightPx]);

  const clip =
    side === "left"
      ? `polygon(
          0% 0%,
          ${pct(topW, bodyW)} 0%,
          ${pct(topW, bodyW)} ${pct(topH, bodyH)},
          100% ${pct(topH, bodyH)},
          100% 100%,
          0% 100%
        )`
      : `polygon(
          ${pct(bodyW - topW, bodyW)} 0%,
          100% 0%,
          100% 100%,
          0% 100%,
          0% ${pct(topH, bodyH)},
          ${pct(bodyW - topW, bodyW)} ${pct(topH, bodyH)}
        )`;

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const canvas = canvasRef.current;
    if (!scroller || !canvas) return;

    const dpr = window.devicePixelRatio || 1;

    canvas.style.width = `${bodyW}px`;
    canvas.style.height = `${bodyH}px`;
    canvas.width = Math.floor(bodyW * dpr);
    canvas.height = Math.floor(bodyH * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = font;
    ctx.textBaseline = "top";

    const render = () => {
      const scrollTop = scroller.scrollTop;

      // clear
      ctx.clearRect(0, 0, bodyW, bodyH);

      // draw visible lines
      const y0 = scrollTop;
      const y1 = scrollTop + bodyH;

      // quick seek
      let i = 0;
      while (i < lines.length && lines[i].y + lineHeightPx < y0) i++;

      ctx.fillStyle = "#e9e7df";
      for (; i < lines.length; i++) {
        const ln = lines[i];
        if (ln.y > y1) break;
        ctx.fillText(ln.text, ln.x, ln.y - scrollTop);
      }
    };

    render();

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(render);
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [lines, bodyW, bodyH, font, lineHeightPx]);

  return (
    <div style={{ height: innerH, padding: pad }}>
      <div
        ref={scrollRef}
        style={{
          width: bodyW,
          height: bodyH,
          overflow: "auto",
          clipPath: clip,
          background: "rgba(255,255,255,0.02)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 12,
          position: "relative",
        }}
      >
        {/* IMPORTANT: sticky canvas stays in the viewport while content scrolls */}
        <canvas
          ref={canvasRef}
          style={{
            position: "sticky",
            top: 0,
            left: 0,
            pointerEvents: "none",
            display: "block",
          }}
        />

        {/* Spacer creates scroll height */}
        <div style={{ height: totalHeight, width: "100%" }} />
      </div>
    </div>
  );
}

function layoutLTextLines(args: {
  text: string;
  bodyW: number;
  topW: number;
  topH: number;
  gap: number;
  side: "left" | "right";
  font: string;
  lineHeightPx: number;
}): Array<{ y: number; x: number; text: string }> {
  const { text, bodyW, topW, topH, gap, side, font, lineHeightPx } = args;
  if (!text) return [{ y: 0, x: 0, text: "Drop a file here…" }];

  const m = document.createElement("canvas");
  const ctx = m.getContext("2d")!;
  ctx.font = font;

  const out: Array<{ y: number; x: number; text: string }> = [];
  let y = 0;

  const topX = side === "left" ? 0 : Math.max(0, bodyW - topW);

  const pushLine = (line: string, lineY: number) => {
    const region = regionAtY(lineY, topH, gap);
    const x = region === "top" ? topX : 0;
    out.push({ y: lineY, x, text: line });
  };

  // Split paragraphs, but keep empty lines
  const paras = text.replace(/\r\n/g, "\n").split("\n");

  for (const rawPara of paras) {
    const para = rawPara.trimEnd();

    if (para.trim().length === 0) {
      y += lineHeightPx; // blank line spacing
      continue;
    }

    // Tokenize into "words" preserving punctuation attached.
    // e.g. ["Hello,", "world!"] not ["Hello", ",", "world", "!"]
    const tokens = para.match(/\S+/g) ?? [];

    let line = "";

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const candidate = line ? `${line} ${tok}` : tok;

      const region = regionAtY(y, topH, gap);
      const maxW = region === "top" ? topW : bodyW;

      if (measure(ctx, candidate) <= maxW) {
        line = candidate;
        continue;
      }

      // Candidate doesn't fit.
      if (line) {
        // Commit current line, start new with token.
        pushLine(line, y);
        y += lineHeightPx;
        line = tok;

        // If token itself doesn't fit, hard-break it now.
        const region2 = regionAtY(y, topH, gap);
        const maxW2 = region2 === "top" ? topW : bodyW;
        if (measure(ctx, line) > maxW2) {
          const parts = hardBreakWord(ctx, line, maxW2);
          for (let k = 0; k < parts.length - 1; k++) {
            pushLine(parts[k], y);
            y += lineHeightPx;
          }
          line = parts[parts.length - 1];
        }
      } else {
        // line is empty but tok doesn't fit: hard-break token.
        const parts = hardBreakWord(ctx, tok, maxW);
        for (let k = 0; k < parts.length - 1; k++) {
          pushLine(parts[k], y);
          y += lineHeightPx;
        }
        line = parts[parts.length - 1];
      }

      // Safety: if after all that, line still doesn't fit (rare), break by chars.
      const region3 = regionAtY(y, topH, gap);
      const maxW3 = region3 === "top" ? topW : bodyW;
      if (measure(ctx, line) > maxW3) {
        const parts = hardBreakWord(ctx, line, maxW3);
        if (parts.length) {
          for (let k = 0; k < parts.length - 1; k++) {
            pushLine(parts[k], y);
            y += lineHeightPx;
          }
          line = parts[parts.length - 1];
        }
      }
    }

    if (line) {
      // Final line in paragraph
      pushLine(line, y);
      y += lineHeightPx;
    }

    // paragraph spacing
    y += Math.floor(lineHeightPx * 0.35);
  }

  return out;
}

function regionAtY(y: number, topH: number, gap: number): "top" | "bottom" {
  // top region is [0, topH)
  // gap is [topH, topH+gap) but we just treat it like bottom width (doesn't matter much)
  return y < topH ? "top" : "bottom";
}

function measure(ctx: CanvasRenderingContext2D, s: string) {
  return ctx.measureText(s).width;
}

function hardBreakWord(ctx: CanvasRenderingContext2D, word: string, maxW: number): string[] {
  // Break a long token into pieces that fit maxW.
  // Uses binary-ish incremental with fallback.
  const parts: string[] = [];
  let i = 0;

  while (i < word.length) {
    // Find the longest prefix starting at i that fits.
    let lo = i + 1;
    let hi = word.length;
    let best = i + 1;

    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const chunk = word.slice(i, mid);
      if (measure(ctx, chunk) <= maxW || mid === i + 1) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    // Ensure progress
    if (best <= i) best = i + 1;

    parts.push(word.slice(i, best));
    i = best;
  }

  return parts;
}

function pct(part: number, whole: number) {
  return `${Math.max(0, Math.min(100, (part / whole) * 100)).toFixed(4)}%`;
}

function Sidebar(props: {
  showEditor: boolean;
  pane?: Pane;
  source?: TextSource;
  sources: TextSource[];
  onBringFront: (id: string) => void;
  onUpdatePane: (id: string, patch: Partial<Pane>) => void;
  onDeletePane: (id: string) => void;
  onAssignSource: (paneId: string, sourceId: string) => void;
  onUpdateSource: (sourceId: string, content: string) => void;
}) {
  const pane = props.pane;
  const source = props.source;

  return (
    <aside style={styles.sidebar}>
      <div style={styles.sidebarSection}>
        <div style={styles.sidebarTitle}>Selected Pane</div>
        {!pane ? (
          <div style={{ opacity: 0.7, fontSize: 13 }}>Click a pane.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            <label style={styles.label}>
              <span>Title</span>
              <input
                style={styles.input}
                value={pane.title}
                onChange={(e) => props.onUpdatePane(pane.id, { title: e.target.value })}
              />
            </label>

            <label style={styles.label}>
              <span>Source</span>
              <select
                style={styles.input}
                value={pane.sourceId ?? ""}
                onChange={(e) => props.onAssignSource(pane.id, e.target.value)}
              >
                <option value="" disabled>
                  Select source...
                </option>
                {props.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={styles.label}>
                <span>Font</span>
                <input
                  style={styles.input}
                  type="number"
                  min={10}
                  max={36}
                  value={pane.fontSize}
                  onChange={(e) =>
                    props.onUpdatePane(pane.id, { fontSize: Number(e.target.value) || 16 })
                  }
                />
              </label>
              <label style={styles.label}>
                <span>Padding</span>
                <input
                  style={styles.input}
                  type="number"
                  min={4}
                  max={40}
                  value={pane.padding}
                  onChange={(e) =>
                    props.onUpdatePane(pane.id, { padding: Number(e.target.value) || 14 })
                  }
                />
              </label>
            </div>

            <div style={{ fontSize: 12, color: "#aeb4bf" }}>
              Kind: <b>{pane.kind}</b>
              {pane.kind === "ltext" && pane.ltext ? (
                <>
                  {" "}
                  · side: <b>{pane.ltext.side}</b>
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {props.showEditor && (
        <div style={styles.sidebarSection}>
          <div style={styles.sidebarTitle}>Source Editor</div>
          {!source ? (
            <div style={{ opacity: 0.7, fontSize: 13 }}>Select a pane with a source.</div>
          ) : (
            <textarea
              style={styles.textarea}
              value={source.content}
              onChange={(e) => props.onUpdateSource(source.id, e.target.value)}
            />
          )}
        </div>
      )}
    </aside>
  );
}

const styles: Record<string, React.CSSProperties> = {
  app: {
    width: "100%",
    height: "100%",
    display: "grid",
    gridTemplateRows: "56px 1fr 28px",
    background: "#0f1115",
    color: "#e8e8e8",
  },
  topbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 12px",
    borderBottom: "1px solid #242933",
    background: "#12151b",
  },
  brand: { fontWeight: 700, fontSize: 14 },
  row: { display: "flex", alignItems: "center", gap: 8 },
  btn: {
    background: "#1d2430",
    border: "1px solid #323948",
    color: "#e6ebf4",
    borderRadius: 8,
    padding: "7px 10px",
    cursor: "pointer",
  },
  btnTiny: {
    background: "transparent",
    border: "1px solid #313846",
    color: "#e6ebf4",
    borderRadius: 8,
    width: 26,
    height: 22,
    cursor: "pointer",
    fontSize: 12,
    lineHeight: "20px",
  },
  body: { minHeight: 0, display: "grid", gridTemplateColumns: "1fr 340px" },
  canvasWrap: { minWidth: 0, minHeight: 0, overflow: "auto", padding: 12, background: "#0e1014" },
  canvas: { position: "relative", border: "1px solid #212733", background: "#141923", borderRadius: 12 },
  paneOuter: { border: "1px solid #3a3f49", borderRadius: 10, background: "#171b22", overflow: "hidden" },
  paneInner: { width: "100%", height: "100%", display: "grid", gridTemplateRows: "34px 1fr" },
  paneHeader: {
    borderBottom: "1px solid #2b313c",
    background: "#1b2029",
    padding: "6px 10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    userSelect: "none",
    cursor: "move",
  },
  textViewport: {
    width: "100%",
    height: "100%",
    overflow: "auto",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    fontFamily: "Georgia, ui-serif, serif",
    color: "#e9e7df",
  },
  sidebar: {
    minHeight: 0,
    overflow: "auto",
    borderLeft: "1px solid #242933",
    background: "#11141a",
    padding: 12,
    display: "grid",
    gap: 12,
    alignContent: "start",
  },
  sidebarSection: { border: "1px solid #262d39", borderRadius: 10, padding: 10, background: "#151922" },
  sidebarTitle: { fontWeight: 700, fontSize: 13, marginBottom: 8 },
  label: { display: "grid", gap: 4, fontSize: 12, color: "#c8d0dc" },
  input: {
    width: "100%",
    background: "#0f131a",
    border: "1px solid #2d3441",
    color: "#e8e8e8",
    borderRadius: 8,
    padding: "7px 8px",
  },
  textarea: {
    width: "100%",
    minHeight: 260,
    resize: "vertical",
    background: "#0f131a",
    border: "1px solid #2d3441",
    color: "#e8e8e8",
    borderRadius: 8,
    padding: "8px 10px",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 12,
    lineHeight: 1.45,
  },
  footer: {
    borderTop: "1px solid #242933",
    background: "#12151b",
    color: "#aeb4bf",
    fontSize: 12,
    display: "flex",
    alignItems: "center",
    padding: "0 12px",
  },
};