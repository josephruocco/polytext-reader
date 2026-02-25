import { useEffect, useState } from "react";
import { Rnd } from "react-rnd";
import { useReaderStore } from "./store";
import type { Pane, TextSource } from "./types";

const MIN_W = 180;
const MIN_H = 120;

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
        <div style={styles.brand}>PolyText Reader v0</div>
        <div style={styles.row}>
          <button style={styles.btn} onClick={addPane}>
            + Pane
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
                  onDropText={(fileName, content) =>
                    dropTextFileIntoPane(pane.id, fileName, content)
                  }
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
        Drop .txt/.md on a pane · Save persists to localStorage · Port change is fine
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
  onDropText: (fileName: string, content: string) => void;
}) {
  const { pane } = props;
  const source = props.getSource(pane.sourceId);
  const [dragOver, setDragOver] = useState(false);

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const name = file.name.toLowerCase();
    if (!name.endsWith(".txt") && !name.endsWith(".md")) {
      alert("For v0, drop .txt or .md only.");
      return;
    }

    const text = await file.text();
    props.onDropText(file.name, text);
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
            <span style={{ fontSize: 11, color: "#aeb4bf" }}>
              {Math.round(pane.w)}×{Math.round(pane.h)}
            </span>
            <button
              style={styles.btnTiny}
              onClick={(e) => {
                e.stopPropagation();
                props.onDelete();
              }}
              title="Delete pane"
            >
              ✕
            </button>
          </div>
        </div>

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
              Drop a .txt/.md here or assign a source in the sidebar.
            </div>
          )}
        </div>
      </div>
    </Rnd>
  );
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

            <div style={{ display: "flex", gap: 8 }}>
              <button style={styles.btnSmall} onClick={() => props.onBringFront(pane.id)}>
                Bring Front
              </button>
              <button
                style={{ ...styles.btnSmall, borderColor: "#6b3030", color: "#ffb9b9" }}
                onClick={() => props.onDeletePane(pane.id)}
              >
                Delete
              </button>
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
  btnSmall: {
    background: "#1b2029",
    border: "1px solid #313846",
    color: "#e6ebf4",
    borderRadius: 8,
    padding: "6px 8px",
    cursor: "pointer",
    fontSize: 12,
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
  canvas: {
    position: "relative",
    border: "1px solid #212733",
    background: "#141923",
    borderRadius: 12,
  },
  paneOuter: {
    border: "1px solid #3a3f49",
    borderRadius: 10,
    background: "#171b22",
    overflow: "hidden",
  },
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