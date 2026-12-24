import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  download,
  retain,
  remember,
  labels,
  Filter,
  pretty,
  pct,
  useData,
  refresh,
} from "./shared";
import type { Result } from "./src";
type Row = { state: string; error?: string; result?: Result; ms?: number };
type Job = { id: string; rows: Row[]; elapsed: number; cancelled: boolean };
const api = "/api/v1/batches";
const valid = (f: File) =>
  ["image/jpeg", "image/png"].includes(f.type) &&
  f.size > 0 &&
  f.size <= 8388608;
function Thumb({ file }: { file: File }) {
  const [src, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return valid(file) && src ? (
    <img alt="" width={48} height={48} src={src} />
  ) : null;
}
export default function Batch() {
  const limits = useData<{ limit: number; chunk: number }>("batches/limits");
  const [list, set] = useState<File[]>([]),
    [job, update] = useState<Job>(),
    [busy, work] = useState(false),
    [error, msg] = useState(""),
    [q, query] = useState(""),
    [filter, change] = useState(""),
    [order, sort] = useState("Order"),
    [state, choose] = useState("");
  const active = useRef(""),
    nav = useNavigate();
  const limit = Math.min(Number(localStorage.batch) || 24, limits?.limit || 48);
  useEffect(
    () => () => {
      if (active.current) {
        void axios.post(api + "/" + active.current + "/cancel").catch(() => {});
        active.current = "";
      }
    },
    [],
  );
  function add(fs: FileList) {
    if (busy || job) return;
    msg(
      list.length + fs.length > limit
        ? "Reduce selection to " + limit + " files or change Settings."
        : "",
    );
    if (list.length + fs.length <= limit) set([...list, ...Array.from(fs)]);
  }
  async function start() {
    if (!limits) return;
    work(true);
    msg("");
    try {
      const { data } = await axios.post<Job>(api, {
        count: list.length,
        retain: retain(),
      });
      active.current = data.id;
      update(data);
      const url = api + "/" + data.id;
      for (let i = 0; i < list.length && active.current; i += limits.chunk) {
        const group = list
          .slice(i, i + limits.chunk)
          .map((f) => (valid(f) ? f : new Blob()));
        await axios.post(url + "/chunks?offset=" + i, new Blob(group), {
          headers: { "X-Sizes": group.map((f) => f.size).join(",") },
        });
        while (active.current) {
          const current = (await axios.get<Job>(url)).data;
          update(current);
          if (
            current.cancelled ||
            !current.rows.some((r) => r.state === "processing")
          )
            break;
          await new Promise((r) => setTimeout(r, 180));
        }
      }
    } catch {
      msg("Batch interrupted. Clear the queue and retry.");
    } finally {
      active.current = "";
      work(false);
      refresh();
    }
  }
  async function cancel() {
    active.current = "";
    if (job)
      try {
        update((await axios.post(api + "/" + job.id + "/cancel")).data);
      } catch {
        msg("Batch no longer available.");
      }
  }
  const rows = list.map((f, i) => ({
      f,
      i,
      r: job?.rows[i] || ({ state: "pending" } as Row),
    })),
    ok = rows.filter((x) => x.r.result),
    failed = rows.filter((x) => x.r.state === "failed").length;
  const distribution = labels
    .map((k) =>
      [pretty(k), ok.filter((x) => x.r.result?.category === k).length].join(
        " · ",
      ),
    )
    .join(" / ");
  function csv() {
    download(
      "cerebraiq-batch.csv",
      [
        "index,state,category," + labels.join(",") + ",forward_ms",
        ...rows.map(({ i, r }) =>
          [
            i + 1,
            r.state,
            r.result?.category,
            ...labels.map((k) => r.result?.probabilities[k]),
            r.ms,
          ].join(","),
        ),
      ].join("\n"),
    );
  }
  async function inspect(i: number) {
    try {
      const { data } = await axios.post<Result>(
        "/api/v1/explain?retain=" + retain(),
        list[i],
        { headers: { "Content-Type": list[i].type } },
      );
      remember(data, list[i]);
      nav("/analysis/" + data.id + "?from=batch");
    } catch {
      msg("Cannot generate overlay.");
    }
  }
  return (
    <>
      <section>
        <h2>Bulk MRI analysis</h2>
        <p>
          Each slice is processed separately. Keep this tab open while
          processing. Clear the queue to release files in this tab.
        </p>
        <label
          className="upload-drop batch-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            add(e.dataTransfer.files);
          }}
        >
          Drop up to {limit} JPEG or PNG images · 8 MiB each
          <input
            type="file"
            multiple
            disabled={busy || !!job}
            accept="image/jpeg,image/png"
            onChange={(e) => {
              if (e.target.files) add(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <div className="row">
          <button
            className="primary"
            disabled={!limits || !list.length || busy || !!job}
            onClick={start}
          >
            Start analysis
          </button>
          {busy && (
            <button disabled={!job} onClick={cancel}>
              Cancel
            </button>
          )}
          <button
            disabled={busy || !list.length}
            onClick={() => {
              if (confirm("Clear the file queue?")) {
                if (job) void axios.delete(api + "/" + job.id).catch(() => {});
                set([]);
                update(undefined);
                msg("");
              }
            }}
          >
            Clear all
          </button>
        </div>
        <p role="alert">{error}</p>
      </section>
      <section>
        <h2 aria-live="polite">
          {list.length} uploaded · {ok.length} completed · {failed} failed{" "}
          {job?.cancelled ? "· Cancelled" : ""}
        </h2>
        <progress
          className="w-full"
          value={ok.length + failed}
          max={list.length || 1}
        />
        <p>{distribution}</p>
        {job && (
          <>
            <p>
              {job.elapsed.toFixed(2)} s elapsed ·{" "}
              {ok.length
                ? (
                    ok.reduce((v, x) => v + (x.r.ms || 0), 0) / ok.length
                  ).toFixed(1)
                : "—"}{" "}
              ms average per image ·{" "}
              {ok.filter((x) => x.r.result?.category !== "notumor").length}{" "}
              flagged by non-notumor label
            </p>
            <div className="row">
              <button onClick={csv}>CSV</button>
              <button
                onClick={() => download(                "cerebraiq-batch.json", JSON.stringify(job))}
              >
                JSON
              </button>
              <button onClick={() => window.print()}>Print batch</button>
            </div>
          </>
        )}
        <div className="row my-4 noprint">
          <input
            aria-label="Search files"
            placeholder="Search filenames…"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          <Filter value={filter} set={change} />
          <select aria-label="Status" onChange={(e) => choose(e.target.value)}>
            <option value="">All states</option>
            {["pending", "processing", "completed", "failed", "cancelled"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
          <select aria-label="Sort" onChange={(e) => sort(e.target.value)}>
            <option>Order</option>
            <option>Name</option>
            <option>Score</option>
          </select>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "File",
                  "Validation",
                  "State",
                  "Class",
                  "Top score",
                  "Action",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows
                .filter(
                  ({ f, r }) =>
                    f.name.toLowerCase().includes(q.toLowerCase()) &&
                    (!filter || filter === r.result?.category) &&
                    (!state || r.state === state),
                )
                .sort((a, b) =>
                  order === "Name"
                    ? a.f.name.localeCompare(b.f.name)
                    : order === "Score"
                      ? Math.max(
                          0,
                          ...Object.values(b.r.result?.probabilities || {}),
                        ) -
                        Math.max(
                          0,
                          ...Object.values(a.r.result?.probabilities || {}),
                        )
                      : a.i - b.i,
                )
                .map(({ i, r, f }) => (
                  <tr key={i}>
                    <td>
                      <span className="noprint">
                        <Thumb file={f} />
                        {f.name}
                      </span>{" "}
                      #{i + 1} · {(f.size / 1024).toFixed(1)} KB
                    </td>
                    <td>
                      {r.error || (valid(f) ? "Ready" : "Invalid file")}
                    </td>
                    <td>{r.state}</td>
                    <td>{r.result?.category}</td>
                    <td>
                      {r.result &&
                        pct(r.result.probabilities[r.result.category])}
                    </td>
                    <td>
                      {!job ? (
                        <button
                          disabled={busy}
                          onClick={() => set(list.filter((_, n) => n !== i))}
                        >
                          Remove
                        </button>
                      ) : (
                        r.result && (
                          <button disabled={busy} onClick={() => inspect(i)}>
                            Review result
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
