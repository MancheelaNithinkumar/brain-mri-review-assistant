import React, { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Filter, useData, files, pretty } from "./shared";
import axios from "axios";
type Hit = { id: number; label: string; similarity: number };
export default function Search() {
  const id = useSearchParams()[0].get("id") || "";
  const [file, pick] = useState(files.get(id)),
    [url, set] = useState(""),
    [k, count] = useState(+localStorage.top || 6),
    [label, filter] = useState(""),
    [hits, show] = useState<Hit[]>([]),
    [selected, compare] = useState<Hit>(),
    [error, msg] = useState(""),
    [busy, wait] = useState(false);
  const status = useData<{ ready: boolean; count: number }>(
    "search/index-status",
  );
  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  async function search() {
    if (!file) return;
    wait(true);
    msg("");
    show([]);
    compare(undefined);
    try {
      const res = await axios.post<Hit[]>("/api/v1/search/similar", file, {
        params: { k, label, analysis_id: file === files.get(id) ? id : "" },
        headers: { "Content-Type": file.type },
      });
      show(res.data);
      compare(res.data[0]);
      if (!res.data.length) msg("No matches");
    } catch {
      msg("Unable to find similar images. Check the file and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section>
        <h2>Visual search</h2>
        <p>
          {status?.ready
            ? `${status.count.toLocaleString()} research references available`
            : "Similar-image search is temporarily unavailable."}
        </p>
        <div className="row my-4 search-controls">
          <input
            aria-label="Query image"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              show([]);
              compare(undefined);
              set("");
            }}
          />
          <label>
            Number of results
            <input
              aria-label="Number of results"
              name="result-count"
              type="number"
              min={1}
              max={24}
              value={k}
              onChange={(e) => count(+e.target.value)}
            />
          </label>
          <Filter value={label} set={filter} />
          <button
            className="primary"
            disabled={
              busy ||
              !status?.ready ||
              !file ||
              !Number.isInteger(k) ||
              k < 1 ||
              k > 24
            }
            onClick={search}
          >
            {busy ? "Searching…" : "Search images"}
          </button>
        </div>
        <p role="alert">{error}</p>
        {url && (
          <div className="scans search-comparison">
            <figure>
              <div>
                <img
                  src={url}
                  alt="Your MRI image"
                  width={224}
                  height={224}
                />
              </div>
              <figcaption>Your image</figcaption>
            </figure>
            {selected && (
              <>
                <figure>
                  <div>
                    <img
                      src={"/api/v1/search/reference/" + selected.id}
                      alt="Selected reference image"
                      width={224}
                      height={224}
                    />
                  </div>
                  <figcaption>
                    Reference #{selected.id} · {pretty(selected.label)}
                  </figcaption>
                </figure>
                <div>
                  <h2>Similarity score · {selected.similarity.toFixed(3)}</h2>
                  <p>
                    Visual resemblance cannot confirm pathology. Training labels
                    are dataset annotations.
                  </p>
                  {id && file === files.get(id) && (
                    <Link className="secondary-button" to={"/chat?id=" + id}>
                      Ask CerebraChat
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </section>
      <div className="cards reference-grid">
        {hits.map((h, i) => (
          <button
            aria-pressed={h === selected}
            key={h.id}
            onClick={() => compare(h)}
          >
            <img
              width={224}
              height={224}
              loading="lazy"
              className="w-full"
              alt={"Reference " + h.id}
              src={"/api/v1/search/reference/" + h.id}
            />
            <span>{i + 1}. {pretty(h.label)}</span>
            <small>Similarity · {h.similarity.toFixed(3)}</small>
          </button>
        ))}
      </div>
    </>
  );
}
