import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  MessageSquarePlus,
  PanelLeft,
  RefreshCw,
  SendHorizontal,
  Square,
  X,
} from "lucide-react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import "./chat.css";
import { cache, useData } from "./shared";
import type { Result } from "./src";

type Turn = {
  q: string;
  error?: boolean;
  text: string;
  sources: { title: string; url: string }[];
};
type Thread = { id: string; turns: Turn[] };
type Health = { ready: boolean; model: string };

let threads: Thread[] = [];
let active = 0;

function title(thread: Thread) {
  const question = thread.turns[0]?.q.replace(/\s+/g, " ").trim();
  if (!question) return "New conversation";
  return question.length > 48 ? question.slice(0, 46) + "…" : question;
}

function errorMessage(status: number) {
  if (status === 404)
    return "That analysis is no longer available. Choose another analysis to continue.";
  if (status === 429)
    return "The assistant is busy. Please retry in a moment.";
  if (status === 502)
    return "The assistant could not complete a reliable response. Please retry.";
  if (status === 503)
    return "The assistant is temporarily unavailable. Please try again.";
  if (status === 504)
    return "That response took longer than expected. Please retry your question.";
  if (status === 422)
    return "This message could not be processed. Check the selected analysis and try again.";
  return "Unable to complete the request. Please try again.";
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <button
        className="chat-action"
        type="button"
        aria-label={copied ? "Response copied" : "Copy response"}
        title={copied ? "Copied" : "Copy response"}
        onClick={copy}
      >
        {copied ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
      </button>
      {failed && (
        <span className="copy-error" role="status">
          Could not copy. Select the response and copy it manually.
        </span>
      )}
    </>
  );
}

export default function Chat() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const rows = useData<Result[]>("history", tick);
  const health = useData<Health>("chat/health", tick);
  const [searchParams, setSearchParams] = useSearchParams();
  const id = searchParams.get("id") || "";
  const [index, select] = useState(() => {
    if (!threads.length) threads.push({ id, turns: [] });
    if (id && threads[active]?.id !== id) {
      active = threads.findIndex((thread) => thread.id === id);
      if (active < 0) active = threads.push({ id, turns: [] }) - 1;
    }
    return active;
  });
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [, updateThreads] = useState<Thread[]>(threads);
  const controller = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);
  const thread = threads[index] ?? { id: "", turns: [] };
  const row =
    rows?.find((item) => item.id === thread.id) ||
    (!thread.id ? rows?.[0] : undefined);
  const turns = thread.turns;
  const enabled = !!row && !!health?.ready;

  useEffect(() => {
    if (!id) return;
    let target = threads.findIndex((item) => item.id === id);
    if (target < 0) target = threads.push({ id, turns: [] }) - 1;
    if (target !== index) {
      active = target;
      select(target);
      setQuestion("");
      setDrawerOpen(false);
      updateThreads([...threads]);
    }
  }, [id, index]);

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    if (stickToBottom.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [index, turns.length, turns.at(-1)?.text, busy]);

  useEffect(() => {
    const element = textarea.current;
    if (element) {
      element.style.height = "auto";
      element.style.height = Math.min(140, element.scrollHeight) + "px";
    }
  }, [question]);

  function refreshThreads() {
    updateThreads([...threads]);
  }

  function switchTo(target: number) {
    active = target;
    select(target);
    setQuestion("");
    setDrawerOpen(false);
    const targetId = threads[target]?.id;
    setSearchParams(targetId ? { id: targetId } : {});
  }

  function create(analysisId: string) {
    threads.push({ id: analysisId, turns: [] });
    switchTo(threads.length - 1);
    refreshThreads();
  }

  async function send(text: string, retryIndex?: number) {
    if (!row || busy || controller.current || !health?.ready || !text.trim())
      return;
    const trimmed = text.trim();
    const priorTurns = turns
      .filter(
        (turn, turnIndex) =>
          turnIndex !== retryIndex && !turn.error && turn.text.trim(),
      )
      .slice(-4);
    const history = priorTurns.map((turn) => ({
      question: turn.q,
      answer: turn.text.slice(0, 900),
    }));
    stickToBottom.current = true;
    const requestController = new AbortController();
    controller.current = requestController;
    setBusy(true);
    setQuestion("");

    let turn: Turn;
    if (retryIndex !== undefined) {
      turn = turns[retryIndex];
      turn.error = false;
      turn.text = "";
      turn.sources = [];
    } else {
      turn = { q: trimmed, text: "", sources: [] };
      thread.id = row.id;
      turns.push(turn);
    }
    refreshThreads();

    try {
      const response = await fetch("/api/v1/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: retryIndex === undefined ? trimmed : turn.q,
          analysis_id: row.id,
          history,
        }),
        signal: requestController.signal,
      });
      if (!response.ok) {
        turn.error = true;
        turn.text = errorMessage(response.status);
        return;
      }
      if (!response.body) {
        turn.error = true;
        turn.text = errorMessage(0);
        return;
      }

      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "";
      let complete = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as {
            text?: string;
            sources?: Turn["sources"];
          };
          if (typeof event.text === "string") turn.text += event.text;
          if (event.sources) {
            turn.sources = event.sources;
            complete = true;
          }
          refreshThreads();
        }
      }
      if (buffer.trim()) {
        const event = JSON.parse(buffer) as {
          text?: string;
          sources?: Turn["sources"];
        };
        if (typeof event.text === "string") turn.text += event.text;
        if (event.sources) {
          turn.sources = event.sources;
          complete = true;
        }
      }
      if (!complete) throw new Error(errorMessage(0));
    } catch {
      turn.error = true;
      turn.text = requestController.signal.aborted
        ? "Response stopped. You can retry it."
        : errorMessage(0);
    } finally {
      controller.current = null;
      setBusy(false);
      refreshThreads();
    }
  }

  return (
    <div className="neurochat">
      {drawerOpen && (
        <button
          className="chat-drawer-shade"
          type="button"
          aria-label="Close conversation history"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        className={"session-drawer " + (drawerOpen ? "drawer-open" : "")}
        aria-label="Conversation history"
      >
        <div className="drawer-heading">
          <strong>Conversations</strong>
          <button
            className="chat-action drawer-close"
            type="button"
            aria-label="Close conversation history"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <button
          className="new-chat"
          type="button"
          disabled={busy || !row}
          onClick={() => row && create(row.id)}
        >
          <MessageSquarePlus size={16} aria-hidden="true" />
          New chat
        </button>
        <div className="threadlist" aria-label="Saved in this tab">
          {[...threads.keys()].reverse().map((threadIndex) => {
            const item = threads[threadIndex];
            if (item.id && !rows?.some((analysis) => analysis.id === item.id))
              return null;
            return (
              <button
                className="thread-button"
                key={threadIndex}
                type="button"
                title={title(item)}
                aria-pressed={index === threadIndex}
                disabled={busy}
                onClick={() => switchTo(threadIndex)}
              >
                <span>{title(item)}</span>
              </button>
            );
          })}
        </div>
        <p className="drawer-note">Conversations remain in this tab only.</p>
      </aside>

      <section className="dialogue" aria-label="CerebraChat">
        <div className="chatbar">
          <button
            className="chat-action history-toggle"
            type="button"
            aria-label={drawerOpen ? "Hide conversations" : "Show conversations"}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <PanelLeft size={18} aria-hidden="true" />
          </button>
          <div className="chat-title">
            <h1>CerebraChat</h1>
            <p>Your MRI research assistant</p>
          </div>
          <span
            className={"assistant-status " + (health?.ready ? "is-ready" : "")}
            role="status"
          >
            {!health
              ? "Checking availability…"
              : health.ready
                ? "Assistant ready"
                : "Assistant temporarily unavailable"}
          </span>
        </div>

        <div className="selected-context">
          <div className="context-preview">
            {row && cache.has(row.id) ? (
              <img
                src={cache.get(row.id)?.original}
                width="56"
                height="56"
                alt="Selected MRI preview"
              />
            ) : (
              <span className="context-placeholder" aria-hidden="true">
                <Bot size={19} />
              </span>
            )}
          </div>
          <div className="context-summary">
            <strong>{row ? `Analysis ${row.id.slice(0, 8)}` : "Analysis context"}</strong>
            <span>{row ? `AI label · ${row.category}` : "Choose an analysis to begin"}</span>
          </div>
          {rows?.length ? (
            <label className="context-select">
              <span className="sr-only">Choose analysis</span>
              <select
                aria-label="Choose analysis"
                name="analysis"
                value={row?.id || ""}
                disabled={busy}
                onChange={(event) => create(event.target.value)}
              >
                <option value="" disabled>
                  Select analysis
                </option>
                {rows.map((analysis) => (
                  <option key={analysis.id} value={analysis.id}>
                    {analysis.id.slice(0, 8)} · {analysis.category}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <Link
            className="context-link"
            to={row ? "/analysis/" + row.id : "/analysis"}
            aria-label={row ? "Review selected analysis" : "Upload an MRI"}
          >
            {row ? "Review" : "Upload MRI"}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div
          ref={log}
          className="messages"
          role="log"
          aria-label="Conversation"
          aria-live="polite"
          tabIndex={0}
          onScroll={(event) => {
            const element = event.currentTarget;
            stickToBottom.current =
              element.scrollHeight - element.scrollTop - element.clientHeight <
              100;
          }}
        >
          {!row ? (
            <div className="welcome">
              <img src="/cerebraiq.svg" width="38" height="38" alt="" />
              <h2>Select an MRI analysis</h2>
              <p>Choose an existing analysis above, or upload an image to get started.</p>
              <Link className="primary" to="/analysis">
                Upload MRI
              </Link>
            </div>
          ) : !turns.length ? (
            <div className="welcome">
              <img src="/cerebraiq.svg" width="38" height="38" alt="" />
              <h2>What would you like to explore?</h2>
              <p>
                Ask about this report or compare research terms. The assistant
                uses report text, not MRI pixels.
              </p>
              <div className="chips">
                {[
                  "What did the analysis predict?",
                  "Explain this analysis.",
                  "What does the heatmap mean?",
                  "Compare glioma and meningioma.",
                  "How reliable is the analysis?",
                  "Explain the report quality score.",
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={!enabled}
                    onClick={() => send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn, turnIndex) => (
              <article className="chat-turn" key={turnIndex}>
                <div className="user-message">{turn.q}</div>
                <div className="assistant-message">
                  <img
                    className="assistant-mark"
                    src="/cerebraiq.svg"
                    width="25"
                    height="25"
                    alt=""
                  />
                  <div className="assistant-content">
                    {turn.error ? (
                      <div className="assistant-error" role="alert">
                        <p>{turn.text}</p>
                        <button
                          className="retry-button"
                          type="button"
                          disabled={!enabled || busy}
                          onClick={() => send(turn.q, turnIndex)}
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          Retry
                        </button>
                      </div>
                    ) : !turn.text ? (
                      <p className="generating" role="status">
                        <span className="loading-dot" aria-hidden="true" />
                        Thinking…
                      </p>
                    ) : (
                      <>
                        <Markdown
                          remarkPlugins={[gfm]}
                          skipHtml
                          allowedElements={[
                            "p",
                            "em",
                            "strong",
                            "h1",
                            "h2",
                            "h3",
                            "h4",
                            "ul",
                            "ol",
                            "li",
                            "table",
                            "thead",
                            "tr",
                            "th",
                            "tbody",
                            "td",
                            "code",
                            "pre",
                            "br",
                            "blockquote",
                            "a",
                            "hr",
                          ]}
                          unwrapDisallowed
                        >
                          {turn.text}
                        </Markdown>
                        {turn.sources.map((source) => (
                          <a
                            className="source-link"
                            href={source.url}
                            key={source.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {source.title} ↗
                          </a>
                        ))}
                        <div className="message-actions">
                          <CopyButton text={turn.text} />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        <div className="composer-wrap">
          <form
            className="compose"
            onSubmit={(event) => {
              event.preventDefault();
              void send(question);
            }}
          >
            <textarea
              ref={textarea}
              rows={1}
              aria-label="Message"
              name="message"
              placeholder="Ask about your MRI analysis…"
              value={question}
              maxLength={500}
              disabled={!row || !health?.ready || busy}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  void send(question);
                }
              }}
            />
            {busy ? (
              <button
                className="send-button stop-button"
                type="button"
                aria-label="Stop response"
                title="Stop response"
                onClick={() => controller.current?.abort()}
              >
                <Square size={15} aria-hidden="true" />
              </button>
            ) : (
              <button
                className="send-button"
                type="submit"
                disabled={!enabled || !question.trim()}
                aria-label="Send message"
                title="Send message"
              >
                <SendHorizontal size={17} aria-hidden="true" />
              </button>
            )}
          </form>
          <p className="chat-disclaimer">
            Research support only, not a diagnosis. Radiologist review is required.
          </p>
        </div>
      </section>
    </div>
  );
}
