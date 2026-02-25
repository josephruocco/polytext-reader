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
          >
            Make L-shape
          </button>

          <button
            style={styles.btn}
            onClick={() => selectedPane && mirrorLShapeSide(selectedPane.id)}
            disabled={!selectedPane || selectedPane.kind !== "ltext"}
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
        Viewport-anchored L-flow (B): widths depend on screen position, so they change as you scroll.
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
          <ViewportLTextCanvas pane={pane} source={source} />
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
 * Option B: viewport-anchored cutout.
 * - On every scroll (wheel), we advance the start token.
 * - We then lay out *only the viewport* from that token.
 * - Width is determined by viewport y:
 *     y < topH => narrow region
 *     else     => full width
 * This gives the effect: line widths change as you scroll, anywhere in the document.
 */
function ViewportLTextCanvas({ pane, source }: { pane: Pane; source?: TextSource }) {
  const headerPx = 34;
  const pad = pane.padding;
  const innerH = Math.max(1, pane.h - headerPx);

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

  const tokens = useMemo(() => tokenize(text), [text]);

  const [startTok, setStartTok] = useState(0);
  const startTokRef = useRef(0);
  useEffect(() => {
    // reset to top when source changes
    setStartTok(0);
    startTokRef.current = 0;
  }, [source?.id]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // clip path for the visible L shape (visual only)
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

  // Render current viewport for a given start token
  const render = useMemo(() => {
    return () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = `${bodyW}px`;
      canvas.style.height = `${bodyH}px`;
      canvas.width = Math.floor(bodyW * dpr);
      canvas.height = Math.floor(bodyH * dpr);

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, bodyW, bodyH);
      ctx.font = font;
      ctx.textBaseline = "top";
      ctx.fillStyle = "#e9e7df";

      if (tokens.length === 0) {
        ctx.fillText("Drop a file here…", 0, 0);
        return;
      }

      // layout only the viewport
      const topX = side === "left" ? 0 : Math.max(0, bodyW - topW);

      let y = 0;
      let idx = startTokRef.current;

      // tiny paragraph spacing support:
      // token = "\n" means blank line
      const maxLines = Math.floor(bodyH / lineHeightPx) + 4;

      for (let lineNo = 0; lineNo < maxLines && y < bodyH; lineNo++) {
        // Handle explicit newlines (blank lines)
        if (idx < tokens.length && tokens[idx] === "\n") {
          y += lineHeightPx;
          idx++;
          continue;
        }

        const inTop = y < topH;
        const maxW = inTop ? topW : bodyW;
        const x = inTop ? topX : 0;

        const { line, nextIdx } = buildLine(ctx, tokens, idx, maxW);
        if (line.length === 0 && nextIdx === idx) break;

        ctx.fillText(line, x, y);
        y += lineHeightPx;
        idx = nextIdx;

        // mild paragraph spacing if next token is newline
        if (idx < tokens.length && tokens[idx] === "\n") {
          // keep the newline token; it will be consumed next loop
          y += Math.floor(lineHeightPx * 0.25);
        }
      }

      // Save how far we got (used for scrollbar thumb)
      lastViewportEndTok.current = idx;
    };
  }, [bodyW, bodyH, font, lineHeightPx, side, topH, topW, tokens]);

  // track viewport end for crude progress
  const lastViewportEndTok = useRef(0);

  // Draw on any relevant change
  useLayoutEffect(() => {
    startTokRef.current = startTok;
    render();
  }, [startTok, render]);

  // Wheel scrolling: advance startTok by estimated lines * tokens-per-line
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();

      // How many "lines" did user scroll?
      const lines = e.deltaY / lineHeightPx;

      // Estimate tokens per line based on current top region width (conservative)
      const avgCharW = fontSize * 0.52;
      const charsPerLineTop = Math.max(10, Math.floor((topW || bodyW) / avgCharW));
      const estTokensPerLine = Math.max(4, Math.floor(charsPerLineTop / 6)); // ~6 chars/token

      const deltaTokens = Math.trunc(lines * estTokensPerLine);

      if (deltaTokens !== 0) {
        setStartTok((cur) => clampInt(cur + deltaTokens, 0, Math.max(0, tokens.length - 1)));
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [tokens.length, lineHeightPx, fontSize, topW, bodyW]);

  // Simple progress thumb (not a true scrollbar, but helps)
  const progress = tokens.length > 0 ? startTok / tokens.length : 0;

  return (
    <div style={{ height: innerH, padding: pad }}>
      <div
        ref={wrapRef}
        style={{
          width: bodyW,
          height: bodyH,
          position: "relative",
          clipPath: clip,
          background: "rgba(255,255,255,0.02)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 12,
          overflow: "hidden",
          userSelect: "none",
        }}
        title="Scroll with trackpad/wheel"
      >
        <canvas
          ref={canvasRef}
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
          }}
        />

        {/* fake thumb */}
        <div
          style={{
            position: "absolute",
            right: 6,
            top: 6,
            width: 6,
            height: bodyH - 12,
            borderRadius: 999,
            background: "rgba(255,255,255,0.04)",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: 6,
            top: 6 + Math.floor((bodyH - 24) * progress),
            width: 6,
            height: 18,
            borderRadius: 999,
            background: "rgba(200,220,255,0.25)",
          }}
        />
      </div>
    </div>
  );
}

/** Tokenize into words + newline markers. */
function tokenize(text: string): string[] {
  const t = text.replace(/\r\n/g, "\n");
  const parts: string[] = [];
  const lines = t.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    if (line.length > 0) {
      const toks = line.match(/\S+/g) ?? [];
      parts.push(...toks);
    }
    if (i !== lines.length - 1) parts.push("\n");
  }
  return parts;
}

/** Build one line starting at token index `i` that fits maxW. */
function buildLine(
  ctx: CanvasRenderingContext2D,
  tokens: string[],
  i: number,
  maxW: number
): { line: string; nextIdx: number } {
  let idx = i;

  // skip leading newlines
  while (idx < tokens.length && tokens[idx] === "\n") idx++;

  if (idx >= tokens.length) return { line: "", nextIdx: idx };

  let line = "";
  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (tok === "\n") break;

    const cand = line ? `${line} ${tok}` : tok;
    if (ctx.measureText(cand).width <= maxW) {
      line = cand;
      idx++;
      continue;
    }

    // cand doesn't fit
    if (line) break;

    // single token too long => hard break token
    const chunk = hardBreakToken(ctx, tok, maxW);
    line = chunk;
    // advance token index only if we consumed whole token; otherwise we replace current token remainder
    const rest = tok.slice(chunk.length);
    if (rest.length > 0) {
      tokens[idx] = rest; // mutate token array in-place for v1; fast and works
    } else {
      idx++;
    }
    break;
  }

  return { line, nextIdx: idx };
}

function hardBreakToken(ctx: CanvasRenderingContext2D, tok: string, maxW: number): string {
  if (tok.length <= 1) return tok;

  let lo = 1;
  let hi = tok.length;
  let best = 1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const chunk = tok.slice(0, mid);
    const w = ctx.measureText(chunk).width;
    if (w <= maxW) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return tok.slice(0, best);
}

function clampInt(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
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