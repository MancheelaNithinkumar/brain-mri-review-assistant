import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from "recharts";
import "./style.css";
type Result = {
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
  accuracy: number;
  classes: string[];
  matrix: number[][];
  auc: number;
  brier: number;
  latency_ms: number;
} & Record<string, Score>;
const pages = [
  "Dashboard",
  "MRI upload",
  "MRI review",
  "Summary",
  "Model evaluation",
];
const pct = (n: number) => (100 * n).toFixed(1) + "%";
function App() {
  const [page, go] = useState(0),
    [ready, status] = useState("Connecting"),
    [m, metrics] = useState<Metrics>();
  const [recent, save] = useState<Result[]>([]),
    [r, show] = useState<Result>(),
    [file, pick] = useState<File>(),
    [url, preview] = useState("");
  const [error, msg] = useState(""),
    [busy, loading] = useState(false);
  useEffect(() => {
    axios
      .get("/health")
      .then((x) => status(x.data.ready ? "Ready" : "Unavailable"))
      .catch(() => status("Offline"));
    axios
      .get("/api/v1/metrics")
      .then((x) => metrics(x.data))
      .catch(() => metrics(undefined));
  }, []);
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
      const { data } = await axios.post<Result>("/api/v1/explain", file, {
        headers: { "Content-Type": file.type },
      });
      save([data, ...recent]);
      show(data);
      go(2);
      pick(undefined);
      preview("");
    } catch (e) {
      msg(
        (axios.isAxiosError(e) && e.response?.data.detail) ||
          "Analysis unavailable. Check the local server.",
      );
    } finally {
      loading(false);
    }
  }
  return (
    <>
      <header>
        <div className="max-w-6xl mx-auto p-5 flex items-center gap-5 flex-wrap">
          <strong className="text-xl tracking-tight">
            <span className="text-blue-700">◉ NeuroScan</span>-AI
          </strong>
          <nav className="flex flex-wrap text-sm">
            {pages.map((p, i) => (
              <button
                key={p}
                disabled={busy || (!r && (i === 2 || i === 3))}
                aria-current={page === i}
                onClick={() => go(i)}
              >
                {p}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-5 md:py-10">
        <small>RESEARCH WORKSPACE　 /　 BRAIN MRI</small>
        <h1>{pages[page]}</h1>
        <p>
          Research only. A qualified radiologist must make the clinical
          assessment.
        </p>
        {page === 0 && (
          <>
            <section className="grid gap-6 sm:grid-cols-4 items-center">
              {[
                ["EfficientNet-B0", ready],
                ["Analyses this session", recent.length],
                [
                  "Held-out macro F1",
                  m ? pct(m["macro avg"]["f1-score"]) : "Unavailable",
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <div className="text-2xl font-semibold">{v}</div>
                </div>
              ))}
              <button className="primary" onClick={() => go(1)}>
                ＋ Upload MRI
              </button>
            </section>
            <section>
              <h2>Recent analyses</h2>
              {!recent.length
                ? "Your session is empty. Upload a de-identified image to begin."
                : recent.slice(0, 5).map((x) => (
                    <button
                      className="block"
                      key={x.id}
                      onClick={() => {
                        show(x);
                        go(2);
                      }}
                    >
                      {x.id.slice(0, 8)} · {x.category} →
                    </button>
                  ))}
            </section>
          </>
        )}
        {page === 1 && (
          <section>
            <h2>Choose a de-identified MRI slice</h2>
            <label
              className="block border-2 border-dashed border-blue-200 text-center py-12 bg-blue-50"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                select(e.dataTransfer.files[0]);
              }}
            >
              {url && (
                <img
                  alt="Selected MRI"
                  className="h-56 mx-auto"
                  src={url}
                  onError={() => select()}
                />
              )}
              Drop an image here or browse
              <input
                className="block mx-auto my-4 max-w-full file:bg-white file:p-2"
                type="file"
                disabled={busy}
                accept="image/jpeg,image/png"
                onChange={(e) => select(e.target.files?.[0])}
              />
              <small>
                JPEG or PNG · 8 MiB maximum · 32–4096 pixels per side
              </small>
            </label>
            <p role="alert" className="text-red-700 my-4">
              {error}
            </p>
            <button className="primary" disabled={!file || busy} onClick={run}>
              {busy ? "Analyzing image…" : "Analyze image"}
            </button>
          </section>
        )}
        {r && (page === 2 || page === 3) && (
          <section>
            <small className="break-all">Image {r.id}</small>
            <h2>Model category · {r.category}</h2>
            <p>
              {r.status} · {r.recommendation}
            </p>
            <div className="grid sm:grid-cols-3 gap-3 my-6">
              {(["original", "heatmap", "overlay"] as const).map((k, i) => (
                <figure key={k}>
                  <img className="w-full rounded-lg" src={r[k]} alt={k} />
                  <figcaption>
                    {
                      [
                        "Original · resized and padded",
                        "Grad-CAM · brighter means stronger",
                        "Attention overlay",
                      ][i]
                    }
                  </figcaption>
                </figure>
              ))}
            </div>
            <h2>Model probabilities</h2>
            {Object.entries(r.probabilities).map(([k, v]) => (
              <div
                key={k}
                className="grid grid-cols-[110px_1fr_65px] items-center gap-3 my-2"
              >
                {k}
                <div className="bg-slate-100">
                  <div className="h-3 bg-blue-600" style={{ width: pct(v) }} />
                </div>
                {pct(v)}
              </div>
            ))}
            <p className="my-5">{r.limitations}</p>
            <button
              className="primary"
              onClick={() => (page === 2 ? go(3) : window.print())}
            >
              {page === 2 ? "View summary" : "Print summary"}
            </button>
          </section>
        )}
        {page === 4 &&
          (m ? (
            <section className="overflow-auto">
              <h2>
                Test accuracy {pct(m.accuracy)} · {m["macro avg"].support}{" "}
                images
              </h2>
              <p>Similarity groups held out. Patient independence unknown.</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={m.classes.map((k) => ({
                    name: k,
                    F1: m[k]["f1-score"],
                  }))}
                >
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis domain={[0, 1]} />
                  <Bar name="F1" dataKey="F1" fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
              <table>
                <caption>Classification performance</caption>
                <thead>
                  <tr>
                    {["Class", "Precision", "Recall", "F1", "Images"].map(
                      (k) => (
                        <th key={k}>{k}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {[...m.classes, "macro avg", "weighted avg"].map((k) => (
                    <tr key={k}>
                      <th>{k}</th>
                      <td>{pct(m[k].precision)}</td>
                      <td>{pct(m[k].recall)}</td>
                      <td>{pct(m[k]["f1-score"])}</td>
                      <td>{m[k].support}</td>
                    </tr>
                  ))}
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
                        <td key={j} className={i === j ? "bg-blue-100" : ""}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-5">
                Macro ROC-AUC {m.auc.toFixed(3)} · Brier {m.brier.toFixed(3)} ·
                CPU {m.latency_ms.toFixed(1)} ms
              </p>
            </section>
          ) : (
            <section>Evaluation unavailable</section>
          ))}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
