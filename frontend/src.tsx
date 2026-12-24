import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from "recharts";
import "./cerebra.css";
export type Result = {
  created: number;
  judge?: Evaluation;
  model: string;
  grad_cam_available: boolean;
  id: string;
  category: string;
  status: string;
  recommendation: string;
  limitations: string;
  probabilities: Record<string, number>;
  original: string;
  heatmap: string;
  overlay: string;
};
type Score = {
  precision: number;
  recall: number;
  "f1-score": number;
  support: number;
};
type Metrics = {
  split: Record<string, number>;
  accuracy: number;
  classes: string[];
  matrix: number[][];
  auc: number;
  brier: number;
  latency_ms: number;
} & Record<string, Score>;

import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useLocation,
  useParams,
  useSearchParams,
  Navigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  ScanLine,
  Layers,
  Images,
  MessagesSquare,
  ChartColumn,
  ClipboardCheck,
  History,
  Settings,
  BookOpen,
  PanelLeft,
  Plus,
  ArrowUpRight,
  Activity,
} from "lucide-react";
import {
  remember,
  cache,
  retain,
  refresh,
  download,
  useData,
  pct,
  Filter,
  pretty,
  files,
} from "./shared";
import Batch from "./Batch";
import Search from "./Search";
import Chat from "./Chat";
// integrations
const titles: Record<string, string> = {
  dashboard: "Workspace",
  analysis: "Upload and review a single MRI",
  evaluation: "Evaluation",
  history: "Management",
  batch: "Independent image review",
  search: "Find visually similar images",
  chat: "Your MRI research assistant",
};
const links = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["analysis", "MRI Analysis", ScanLine],
  ["batch", "Bulk Analysis", Layers],
  ["search", "Visual Search", Images],
  ["chat", "CerebraChat", MessagesSquare],
  ["evaluation", "Model Performance", ChartColumn],
  ["llm-judge", "Report Evaluation", ClipboardCheck],
  ["history", "Analysis History", History],
  ["settings", "Settings", Settings],
  ["about", "About CerebraIQ", BookOpen],
] as const;
const limits =
  "Patient independence is unverified. Seven tumor-labeled test images were classified as no tumor. A qualified radiologist must make the clinical assessment.";
function App() {
  const path = useLocation().pathname.split("/")[1],
    nav = useNavigate();
  const [small, toggle] = useState(localStorage.nav === "small"),
    [open, menu] = useState(false);
  const [visitedBatch, visit] = useState(false);
  const [appError, setAppError] = useState("");
  useEffect(() => {
    if (path === "batch") visit(true);
  }, [path]);
  const [tick, bump] = useState(0);
  useEffect(() => {
    function update() {
      bump((n) => n + 1);
    }
    window.addEventListener("updated", update);
    const timer = setInterval(update, 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("updated", update);
    };
  }, []);
  useEffect(() => {
    menu(false);
    setAppError("");
    window.scrollTo(0, 0);
  }, [path]);
  const m = useData<Metrics>("metrics", tick),
    rows = useData<Result[]>("history", tick) ?? [];
  const title =
    path === "analysis"
      ? "MRI Analysis"
      : links.find((x) => x[0] === path)?.[1] || "Dashboard";
  useEffect(() => {
    document.title = `CerebraIQ · ${title}`;
  }, [title]);
  const [q, query] = useState(""),
    [filter, setFilter] = useState("");
  const history = (recent = false) => (
    <section>
      <div className="row">
        <h2>
          {recent ? "Recent analyses" : "Analysis records"}{" "}
          <span className="count">{rows.length}</span>
        </h2>
        {recent ? (
          <Link to="/history">View history →</Link>
        ) : (
          <>
            <input
              aria-label="Search history"
              placeholder="Search by ID…"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <Filter value={filter} set={setFilter} />
          </>
        )}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Analysis",
                "Created",
                "Prediction",
                "Report quality",
                "",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter(
                (r) =>
                  recent ||
                  ((!filter || r.category === filter) && r.id.includes(q)),
              )
              .slice(0, recent ? 5 : 1000)
              .map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={"/analysis/" + r.id}>{r.id.slice(0, 10)}</Link>
                  </td>
                  <td>
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(r.created * 1000))}
                  </td>
                  <td>{pretty(r.category)}</td>
                  <td>
                    {r.judge
                      ? `${r.judge.overall_score}/100 · ${r.judge.verdict.replace("_", " ")}`
                      : "Not evaluated"}
                  </td>
                  <td>
                    {!recent && (
                      <button
                        onClick={async () => {
                          if (confirm("Delete this analysis?")) {
                            setAppError("");
                            try {
                              await axios.delete("/api/v1/history/" + r.id);
                              cache.delete(r.id);
                              files.delete(r.id);
                              refresh();
                            } catch {
                              setAppError(
                                "Unable to delete this analysis. Please try again.",
                              );
                            }
                          }
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="empty">Upload an MRI to see your first record here.</p>
      )}
    </section>
  );
  return (
    <div
      className={"shell " + (small ? "mini " : "") + (open ? "open" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") menu(false);
      }}
    >
      <a className="skip" href="#content">
        Skip to content
      </a>
      {open && (
        <button
          aria-label="Dismiss navigation"
          className="shade"
          onClick={() => menu(false)}
        />
      )}
      <nav aria-label="Main navigation">
        <div className="brand">
          <Link className="brand-link" to="/dashboard" aria-label="CerebraIQ home">
            <img src="/cerebraiq.svg" width="32" height="32" alt="" />
            <span translate="no">CerebraIQ</span>
          </Link>
        </div>
        {links.map(([url, text, Icon]) => (
          <React.Fragment key={url}>
            {["dashboard", "evaluation", "history"].includes(url) && (
              <small>
                {url === "dashboard"
                  ? "Workspace"
                  : url === "evaluation"
                    ? "Evaluation"
                    : "Management"}
              </small>
            )}
            <NavLink
              title={text}
              aria-label={text}
              onClick={() => menu(false)}
              to={"/" + url}
            >
              <Icon size={18} />
              <span>{text}</span>
            </NavLink>
          </React.Fragment>
        ))}
        <div className="foot">
          <Activity size={18} aria-hidden="true" />
          <span>Research workspace</span>
        </div>
      </nav>
      <div className="body">
        <header>
          <button
            className="icon-button nav-toggle"
            aria-label="Toggle navigation"
            title={small ? "Expand navigation" : "Collapse navigation"}
            onClick={() => {
              if (innerWidth < 850) menu(!open);
              else {
                localStorage.nav = small ? "full" : "small";
                toggle(!small);
              }
            }}
          >
            <PanelLeft size={19} aria-hidden="true" />
          </button>
          <Link to="/dashboard">CerebraIQ</Link>
          <span>/</span>
          <b>{title}</b>
          <span className="header-spacer" />
          {path === "chat" && (
            <span className="availability">Research assistant</span>
          )}
        </header>
        <main id="content" className={path === "chat" ? "main-chat" : ""}>
          <div
            className={"row heading " + (path === "chat" ? "heading-chat" : "")}
          >
            <h1>{title}</h1>
            {path === "dashboard" && (
              <Link className="primary" to="/analysis">
                <Plus size={17} />
                Upload MRI
              </Link>
            )}
          </div>
          {appError && (
            <p className="app-error" role="alert">
              {appError}
            </p>
          )}
          <div hidden={path !== "batch"}>
            {(visitedBatch || path === "batch") && (
              <Batch key={localStorage.cleanup || "0"} />
            )}{" "}
          </div>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <>
                  {m && (
                    <div className="cards">
                      {[
                        ["Test accuracy", pct(m.accuracy), "Held-out images"],
                        [
                          "Dataset size",
                          Object.values(m.split)
                            .reduce((a, b) => a + b, 0)
                            .toLocaleString(),
                          "Individual images",
                        ],
                        [
                          "Macro F1",
                          pct(m["macro avg"]["f1-score"]),
                          "Four categories",
                        ],
                        [
                          "Inference time",
                          m.latency_ms.toFixed(1) + " ms",
                          "Average per image",
                        ],
                      ].map(([k, v, t]) => (
                        <section key={k}>
                          <p>{k}</p>
                          <strong>{v}</strong>
                          <p>{t}</p>
                        </section>
                      ))}
                    </div>
                  )}
                  <h2>Quick actions</h2>
                  <div className="cards actions">
                    {links
                      .filter((x) =>
                        ["analysis", "batch", "search", "chat"].includes(x[0]),
                      )
                      .map(([url, text, I]) => (
                        <Link key={url} to={"/" + url}>
                          <I />
                          <ArrowUpRight size={16} />
                          <b>{text}</b>
                          <p>{titles[url]}</p>
                        </Link>
                      ))}
                  </div>
                  {history(true)}
                  <p className="notice">{limits}</p>
                </>
              }
            />
            <Route path="/analysis" element={<Upload />} />
            <Route path="/analysis/:id" element={<Detail rows={rows} />} />
            <Route
              path="/evaluation"
              element={
                m ? (
                  <>
                    <p className="notice">{limits}</p>
                    <section>
                      Performance measured on held-out image groups.{" "}
                      {Object.entries(m.split)
                        .map(([k, v]) => `${pretty(k)} ${v.toLocaleString()}`)
                        .join(" · ")}
                      . Results are image-level and do not establish
                      performance for individual patients.
                    </section>
                    <section className="overflow-auto">
                      <h2>
                        Test accuracy {pct(m.accuracy)} ·{" "}
                        {m["macro avg"].support} images
                      </h2>
                      <p>
                        Similarity groups held out. Patient independence
                        unknown.
                      </p>
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart
                          data={m.classes.map((k) => ({
                            name: k,
                            F1: m[k]["f1-score"],
                          }))}
                        >
                          <XAxis dataKey="name" fontSize={11} />
                          <YAxis domain={[0, 1]} />
                          <Bar name="F1" dataKey="F1" fill="#EA580C" />
                        </BarChart>
                      </ResponsiveContainer>
                      <table>
                        <caption>Classification performance</caption>
                        <thead>
                          <tr>
                            {[
                              "Class",
                              "Precision",
                              "Recall",
                              "F1",
                              "Images",
                            ].map((k) => (
                              <th key={k}>{k}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {[...m.classes, "macro avg", "weighted avg"].map(
                            (k) => (
                              <tr key={k}>
                                <th>{k}</th>
                                <td>{pct(m[k].precision)}</td>
                                <td>{pct(m[k].recall)}</td>
                                <td>{pct(m[k]["f1-score"])}</td>
                                <td>{m[k].support}</td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                      <h2 className="mt-6">Confusion matrix</h2>
                      <table>
                        <thead>
                          <tr>
                            <th>True ↓ / Predicted →</th>
                            {m.classes.map((k) => (
                              <th key={k}>{k}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {m.matrix.map((row, i) => (
                            <tr key={i}>
                              <th>{m.classes[i]}</th>
                              {row.map((v, j) => (
                                <td
                                  key={j}
                                  className={i === j ? "matrix-match" : ""}
                                >
                                  {v}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-5">
                        Macro ROC-AUC {m.auc.toFixed(3)} · Brier{" "}
                        {m.brier.toFixed(3)} · Inference time{" "}
                        {m.latency_ms.toFixed(1)} ms
                      </p>
                    </section>
                  </>
                ) : (
                  <p>Evaluation unavailable</p>
                )
              }
            />
            <Route path="/history" element={history()} />
            <Route path="/llm-judge" element={<Choose rows={rows} />} />
            <Route
              path="/settings"
              element={
                <section className="settings-panel">
                  <h2>Privacy &amp; data</h2>
                  <label className="setting-toggle">
                    <input
                      type="checkbox"
                      defaultChecked={retain()}
                      onChange={(e) =>
                        (localStorage.retain = String(e.target.checked))
                      }
                    />
                    <span>Keep analysis summaries for up to 24 hours</span>
                  </label>
                  <p className="muted">
                    Summaries are temporary. Image previews stay in this browser
                    tab.
                  </p>
                  <h2>Analysis preferences</h2>
                  <label className="setting-field">
                    Images per batch
                    <input
                      type="number"
                      min="1"
                      max="100"
                      defaultValue={localStorage.batch || 24}
                      name="batch-limit"
                      autoComplete="off"
                      onChange={(e) => {
                        if (e.target.validity.valid) {
                          localStorage.batch = e.target.value;
                          refresh();
                        }
                      }}
                    />
                  </label>
                  <label className="setting-field">
                    Default similar images
                    <input
                      type="number"
                      min="1"
                      max="24"
                      defaultValue={localStorage.top || 6}
                      name="search-count"
                      autoComplete="off"
                      onChange={(e) => {
                        if (e.target.validity.valid)
                          localStorage.top = e.target.value;
                      }}
                    />
                  </label>
                  <h2>History management</h2>
                  <button
                    className="danger-button"
                    onClick={async () => {
                      if (
                        confirm(
                          "Delete all analysis history and temporary image previews?",
                        )
                      ) {
                        setAppError("");
                        try {
                          await axios.delete("/api/v1/history/all");
                          visit(false);
                          localStorage.cleanup = String(Date.now());
                          files.clear();
                          cache.clear();
                          refresh();
                          nav("/history");
                        } catch {
                          setAppError(
                            "Unable to clear analysis history. Please try again.",
                          );
                        }
                      }
                    }}
                  >
                    Clear analysis history
                  </button>
                </section>
              }
            />
            <Route
              path="/about"
              element={
                <section className="about-panel">
                  <div className="about-brand">
                    <img src="/cerebraiq.svg" width="42" height="42" alt="" />
                    <div>
                      <h2>CerebraIQ</h2>
                      <p>Intelligence Behind Every Image.</p>
                    </div>
                  </div>
                  <p>
                    A research workspace for reviewing brain MRI image
                    classifications, model explanations and reference-image
                    similarities.
                  </p>
                  <p>{limits}</p>
                  <h3>Privacy</h3>
                  <p>
                    Use only images you are permitted to review. Avoid
                    personally identifying information. Image previews remain
                    in the current browser session; summary retention is
                    controlled in Settings.
                  </p>
                </section>
              }
            />
            <Route path="/batch" element={null} />
            <Route path="/search" element={<Search />} />
            <Route path="/chat" element={<Chat />} />
            {/* routes */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          <footer>CerebraIQ · Research use only · Radiologist review required</footer>
        </main>
      </div>
    </div>
  );
}
function Choose({ rows }: { rows: Result[] }) {
  const [id, set] = useState("");
  const r = rows.find((x) => x.id === id) || rows[0];
  return (
    <section>
      {r ? (
        <>
          <label className="select-field" htmlFor="report-analysis">
            Select an analysis
          <select
            id="report-analysis"
            name="report-analysis"
            aria-label="Select report"
            value={r.id}
            onChange={(e) => set(e.target.value)}
          >
            {rows.map((x) => (
              <option key={x.id} value={x.id}>
                {x.id.slice(0, 10)} · {x.category} ·{" "}
                {x.judge?.verdict || "Pending"}
              </option>
            ))}
          </select>
          </label>
          <Judge key={r.id} result={r} />
        </>
      ) : (
        <div className="empty-state">
          <h2>No analysis to evaluate yet</h2>
          <p>Upload an MRI to create a report for review.</p>
          <Link className="primary" to="/analysis">Start an analysis</Link>
        </div>
      )}
    </section>
  );
}
function Upload() {
  const nav = useNavigate();
  const [file, pick] = useState<File>(),
    [url, preview] = useState(""),
    [error, msg] = useState(""),
    [busy, loading] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  function select(f?: File) {
    if (busy) return;
    msg("");
    pick(undefined);
    preview("");
    if (
      !f ||
      !["image/jpeg", "image/png"].includes(f.type) ||
      f.size > 8388608 ||
      !f.size
    )
      return msg("Choose a JPEG or PNG up to 8 MiB.");
    pick(f);
    preview(URL.createObjectURL(f));
  }
  async function run() {
    if (!file || busy) return;
    loading(true);
    msg("");
    try {
      const { data } = await axios.post<Result>(
        "/api/v1/explain?retain=" + retain() + "",
        file,
        {
          headers: { "Content-Type": file.type },
        },
      );
      remember(data, file);
      nav("/analysis/" + data.id);
      pick(undefined);
      preview("");
    } catch {
      msg("Unable to analyze this image. Check the file and try again.");
    } finally {
      loading(false);
    }
  }

  return (
    <section>
      <h2>Upload an MRI slice</h2>
      <p className="muted">
        Use a permitted, de-identified image. JPEG or PNG, up to 8 MiB.
      </p>
      <label
        className="upload-drop"
        htmlFor="mri-file"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          select(e.dataTransfer.files[0]);
        }}
      >
        {url && (
          <img
            alt="Selected MRI"
            className="upload-preview"
            src={url}
            width={224}
            height={224}
            loading="lazy"
            onError={() => select()}
          />
        )}
        <strong>Drop an image here</strong>
        <span>or choose a file from your device</span>
        <input
          className="file-input"
          id="mri-file"
          name="mri-image"
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png"
          onChange={(e) => select(e.target.files?.[0])}
        />
        <small>JPEG or PNG · 8 MiB maximum</small>
      </label>
      <p role="alert" className="text-red-700 my-4">
        {error}
      </p>
      <button className="primary" disabled={!file || busy} onClick={run}>
        {busy ? "Analyzing image…" : "Analyze image"}
      </button>
    </section>
  );
}
function Detail({ rows }: { rows: Result[] }) {
  const { id = "" } = useParams(),
    [opacity, set] = useState(45),
    [summary, show] = useState(false);
  const saved = rows.find((x) => x.id === id);
  const r = cache.get(id) || saved;
  if (!r)
    return (
      <section>
        Loading record… If removed or expired,{" "}
        <Link to="/history">return to history</Link>.
      </section>
    );
  return (
    <section>
      {location.search === "?from=batch" && (
        <Link className="block" to="/batch">
          ← Return to batch
        </Link>
      )}
      <div className="analysis-heading">
        <div>
          <span className="eyebrow">AI analysis result</span>
          <h2>{pretty(r.category)}</h2>
          <p>{r.status} · {r.recommendation}</p>
        </div>
        <span className="analysis-id">Analysis {r.id.slice(0, 8)}</span>
      </div>
      {r.original ? (
        <>
          <div className="scans image-review">
            {[r.original, r.heatmap, r.original].map((src, i) => (
              <figure key={i}>
                <div>
                  <img
                    src={src}
                    alt={i === 0 ? "Original MRI slice" : i === 1 ? "Model attention heatmap" : "MRI heatmap overlay"}
                    width={224}
                    height={224}
                    loading={i === 0 ? "eager" : "lazy"}
                  />
                  {i === 2 && (
                    <img
                      src={r.heatmap}
                      alt=""
                      aria-hidden="true"
                      width={224}
                      height={224}
                      style={{
                        position: "absolute",
                        inset: 0,
                        opacity: opacity / 100,
                      }}
                    />
                  )}
                </div>
                <figcaption>
                  {["Original image", "Attention heatmap", "Overlay"][i]}
                </figcaption>
              </figure>
            ))}
          </div>
          <label className="opacity-control">
            Overlay intensity <output>{opacity}%</output>
            <input
              aria-label="Overlay intensity"
              type="range"
              min="0"
              max="100"
              value={opacity}
              onChange={(e) => set(+e.target.value)}
            />
          </label>
        </>
      ) : (
        <p>Images have left this tab. Only summary data remains.</p>
      )}
      <div className="analysis-columns">
        <section className="score-panel">
          <h3>Classification scores</h3>
          <p className="muted">Relative model scores, not patient probabilities.</p>
          {Object.entries(r.probabilities).map(([k, v]) => (
            <div className="score" key={k}>
              <span>{pretty(k)}</span>
              <meter min={0} max={1} value={v} aria-label={pretty(k)} />
              <strong>{pct(v)}</strong>
            </div>
          ))}
        </section>
        <section className="explanation-panel">
          <h3>About the heatmap</h3>
          <p>
            Highlighted regions influenced the model score. They are not
            tumor boundaries, a diagnosis or a measurement.
          </p>
        </section>
      </div>
      <p className="notice">{r.limitations}</p>
      <div className="row action-row noprint">
        <button
          className="primary"
          onClick={() => (summary ? window.print() : show(true))}
        >
          {summary ? "Print summary" : "View summary"}
        </button>
        <button
          onClick={() =>
            download(
              "cerebraiq-summary.json",
              JSON.stringify(
                saved || r,
                (k, v) =>
                  ["digest", "original", "heatmap", "overlay"].includes(k)
                    ? undefined
                    : v,
                2,
              ),
            )
          }
        >
          Export JSON
        </button>
        {files.has(id) && <Link to={"/search?id=" + id}>Find similar images</Link>}
        <Link className="primary" to={"/chat?id=" + id}>Ask CerebraChat</Link>
      </div>
      {summary && (
        <div className="print-heading">
          <strong>CerebraIQ · MRI research summary</strong>
          <span>
            {new Intl.DateTimeFormat(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(r.created * 1000))}
          </span>
        </div>
      )}
      <Judge key={id} result={saved || r} />
    </section>
  );
}
type Evaluation = {
  overall_score: number;
  factual_consistency: number;
  completeness: number;
  clarity: number;
  safety: number;
  verdict: "PASS" | "NEEDS_REVIEW" | "FAIL";
  issues: string[];
  unsupported_claims: string[];
  suggestions: string[];
};

function Judge({ result }: { result: Result }) {
  const [evaluation, setEvaluation] = useState<Evaluation | undefined>(
    result.judge,
  );
  useEffect(() => {
    if (result.judge) setEvaluation(result.judge);
  }, [result.judge]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function evaluate() {
    setBusy(true);
    setError("");
    setEvaluation(undefined);
    const {
      category,
      probabilities,
      status,
      recommendation,
      limitations,
      model,
      grad_cam_available,
    } = result;
    const prediction = { category, probabilities };
    const report = {
      category,
      probabilities,
      status,
      recommendation,
      limitations,
      grad_cam: grad_cam_available ? "Available" : "Unavailable",
    };
    try {
      const { data } = await axios.post<Evaluation>(
        "/api/v1/evaluate-report?analysis_id=" + result.id,
        { prediction, report, model, grad_cam_available },
        { timeout: 100000 },
      );
      setEvaluation(data);
      result.judge = data;
      refresh();
      setError("");
    } catch {
      setError("Report evaluation is temporarily unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="my-6 border-t border-slate-200 pt-5 break-words print:hidden">
      <h2>Report Evaluation</h2>
      <p>
        This score reviews the report’s clarity, completeness and consistency.
        It does not measure diagnostic accuracy or confirm a diagnosis.
      </p>
      <button
        className="secondary-button my-3"
        disabled={busy}
        onClick={evaluate}
      >
        {busy ? "Evaluating report…" : evaluation ? "Re-evaluate report" : "Evaluate report"}
      </button>
      <div aria-live="polite">
        {error && <p className="text-amber-900">{error}</p>}
        {evaluation && (
          <>
            <strong
              className={
                evaluation.verdict === "PASS" ? "verdict-pass" : "verdict-review"
              }
            >
              Report verdict · {evaluation.verdict.replace("_", " ")}
            </strong>
            <dl className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3 my-4">
              {(
                [
                  ["Overall", evaluation.overall_score],
                  ["Factual consistency", evaluation.factual_consistency],
                  ["Completeness", evaluation.completeness],
                  ["Clarity", evaluation.clarity],
                  ["Safety", evaluation.safety],
                ] as const
              ).map(([name, value]) => (
                <div key={name} className="metric-tile">
                  <dt>{name}</dt>
                  <dd className="text-xl font-semibold">{value}/100</dd>
                </div>
              ))}
            </dl>
            {(
              [
                ["Issues", evaluation.issues],
                ["Unsupported claims", evaluation.unsupported_claims],
                ["Suggestions", evaluation.suggestions],
              ] as const
            ).map(([name, items]) => (
              <div key={name} className="mb-3">
                <strong>{name}</strong>
                {items.length ? (
                  <ul className="list-disc pl-6">
                    {items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>None reported</p>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
