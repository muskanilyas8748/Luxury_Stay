import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { aiApi } from "../../api/aiApi";
import { getErrorMessage } from "../../api/axiosInstance";
import LumiAvatar from "./LumiAvatar";
import { CHARACTERS, useCharacter } from "./useCharacter";
import styles from "./ConciergeChat.module.css";

const STORAGE_KEY = "luxurystay_lumi_chat";
const TIP_KEY = "luxurystay_lumi_tip_seen";
const HIDDEN_ROUTES = ["/login", "/register", "/forgot-password"];
const MAX_STORED = 24;
const MAX_INPUT = 500;
const TYPE_SPEED_MS = 14;

const STARTERS = [
  "What room types do you have?",
  "Is a room free this weekend?",
  "What services do you offer?",
  "What is the cancellation policy?",
];

const readStored = () => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((m) => m && m.content) : [];
  } catch {
    return [];
  }
};

const writeStored = (messages) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED)));
  } catch {
    // Storage may be blocked; the chat still works without it.
  }
};

const tipAlreadySeen = () => {
  try {
    return sessionStorage.getItem(TIP_KEY) === "1";
  } catch {
    return false;
  }
};

const markTipSeen = () => {
  try {
    sessionStorage.setItem(TIP_KEY, "1");
  } catch {
    // ignore
  }
};

let idCounter = 0;
const nextId = () => `m${Date.now().toString(36)}${(idCounter += 1)}`;

/* Tiny, safe formatter: **bold** and "- " bullet lines. No HTML is ever injected. */
function renderInline(text, keyPrefix) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
      ) : (
        part
      )
    );
}

function FormattedText({ text }) {
  const blocks = [];
  let list = [];

  const flush = () => {
    if (list.length) {
      blocks.push({ type: "ul", items: list });
      list = [];
    }
  };

  String(text)
    .split("\n")
    .forEach((line) => {
      const bullet = line.match(/^\s*(?:[-*•])\s+(.*)$/);
      if (bullet) {
        list.push(bullet[1]);
        return;
      }
      flush();
      if (line.trim()) blocks.push({ type: "p", text: line });
    });
  flush();

  return (
    <>
      {blocks.map((block, i) =>
        block.type === "ul" ? (
          <ul key={i}>
            {block.items.map((item, j) => (
              <li key={j}>{renderInline(item, `${i}-${j}`)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{renderInline(block.text, String(i))}</p>
        )
      )}
    </>
  );
}

function TypedText({ text, animate, onProgress, onDone }) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const doneRef = useRef(onDone);
  const progressRef = useRef(onProgress);

  useEffect(() => {
    doneRef.current = onDone;
    progressRef.current = onProgress;
  });

  useEffect(() => {
    if (!animate) return undefined;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(text.length);
      doneRef.current?.();
      return undefined;
    }

    const step = Math.max(1, Math.ceil(text.length / 260));
    const timer = setInterval(() => {
      setShown((current) => {
        const next = Math.min(text.length, current + step);
        if (next >= text.length) {
          clearInterval(timer);
          queueMicrotask(() => doneRef.current?.());
        }
        return next;
      });
      progressRef.current?.();
    }, TYPE_SPEED_MS);

    return () => clearInterval(timer);
  }, [animate, text]);

  return <FormattedText text={text.slice(0, shown)} />;
}

export default function ConciergeChat() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { character, meta, setCharacter } = useCharacter();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(readStored);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [typingId, setTypingId] = useState("");
  const [showTip, setShowTip] = useState(false);
  const [unread, setUnread] = useState(false);

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
    writeStored(messages);
  }, [messages]);

  const firstName = useMemo(() => String(user?.name || "").split(" ")[0], [user]);

  const scrollDown = useCallback(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, []);

  useEffect(() => {
    scrollDown();
  }, [messages, loading, error, open, scrollDown]);

  // Friendly tooltip after a few seconds, once per browser session.
  useEffect(() => {
    if (tipAlreadySeen()) return undefined;
    const show = setTimeout(() => setShowTip(true), 3500);
    const hide = setTimeout(() => {
      setShowTip(false);
      markTipSeen();
    }, 12000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 250);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(focusTimer);
    };
  }, [open]);

  const send = useCallback(
    async (rawText) => {
      const text = String(rawText ?? "").trim().slice(0, MAX_INPUT);
      if (!text || loading) return;

      const userMessage = { id: nextId(), role: "user", content: text };
      const history = [...messagesRef.current, userMessage];

      setMessages(history);
      setInput("");
      setError("");
      setLoading(true);

      try {
        const response = await aiApi.chat(history, meta.name);
        const reply = {
          id: nextId(),
          role: "assistant",
          content: response.reply,
          suggestions: response.suggestions || [],
        };
        setMessages((current) => [...current, reply]);
        setTypingId(reply.id);
        if (!open) setUnread(true);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [loading, open, meta.name]
  );

  const retry = () => {
    const last = [...messagesRef.current].reverse().find((m) => m.role === "user");
    if (!last) return;
    setMessages((current) => current.filter((m) => m.id !== last.id));
    send(last.content);
  };

  const reset = () => {
    setMessages([]);
    setError("");
    setTypingId("");
  };

  const openChat = () => {
    setOpen(true);
    setShowTip(false);
    setUnread(false);
    markTipSeen();
  };

  if (HIDDEN_ROUTES.some((route) => pathname.startsWith(route))) return null;

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const chips =
    !loading && !error && typingId === ""
      ? messages.length === 0
        ? STARTERS
        : lastAssistant?.suggestions || []
      : [];

  const mood = loading ? "thinking" : typingId ? "talking" : error ? "alert" : "idle";

  return (
    <div className={styles.root} data-open={open}>
      {!open && (
        <>
          {showTip && (
            <button type="button" className={styles.tip} onClick={openChat}>
              <span>Hi{firstName ? ` ${firstName}` : ""}! I'm {meta.name} 👋</span>
              <small>Ask me about rooms, prices or services.</small>
            </button>
          )}

          <button
            type="button"
            className={styles.launcher}
            onClick={openChat}
            aria-label={`Open the ${meta.name} AI concierge chat`}
          >
            <span className={styles.ping} aria-hidden="true" />
            <span className={styles.ping2} aria-hidden="true" />
            <LumiAvatar size={64} variant="head" mood="idle" className={styles.launcherRobot} />
            {unread && <span className={styles.badge} aria-hidden="true" />}
          </button>
        </>
      )}

      {open && (
        <section className={styles.window} role="dialog" aria-label={`${meta.name} AI concierge`}>
          <header className={styles.header}>
            <span className={styles.sparkles} aria-hidden="true">
              <i /> <i /> <i /> <i />
            </span>

            <div className={styles.avatar}>
              <LumiAvatar size={64} variant="head" mood={mood} />
            </div>

            <div className={styles.title}>
              <strong>{meta.name}</strong>
              <span>
                <i className={styles.online} /> AI Concierge · replies instantly
              </span>
            </div>

            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => {
                const index = CHARACTERS.findIndex((c) => c.id === character);
                setCharacter(CHARACTERS[(index + 1) % CHARACTERS.length].id);
              }}
              aria-label="Switch assistant character"
              title="Switch character"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 3l4 4-4 4" />
                <path d="M3 11V9a2 2 0 0 1 2-2h16" />
                <path d="M7 21l-4-4 4-4" />
                <path d="M21 13v2a2 2 0 0 1-2 2H3" />
              </svg>
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={reset}
              aria-label="Start a new conversation"
              title="New conversation"
              disabled={!messages.length}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7" />
                <path d="M3 4v5h5" />
              </svg>
            </button>
            <button type="button" className={styles.iconBtn} onClick={() => setOpen(false)} aria-label="Close chat">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          <div className={styles.messages} ref={listRef} aria-live="polite">
            {messages.length === 0 && (
              <div className={styles.welcome}>
                <LumiAvatar size={150} mood="happy" />
                <h3>Hello{firstName ? `, ${firstName}` : ""}! I'm {meta.name}.</h3>
                <p>
                  Your AI concierge. I can answer questions about rooms, prices, services and
                  policies, and check availability for your dates. English, Urdu or Roman Urdu — as
                  you like.
                </p>

                <div className={styles.picker} role="radiogroup" aria-label="Choose your assistant">
                  {CHARACTERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={character === c.id}
                      data-active={character === c.id}
                      onClick={() => setCharacter(c.id)}
                      title={`${c.name} (${c.label.toLowerCase()})`}
                    >
                      <LumiAvatar character={c.id} size={46} variant="head" tracking={false} />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div key={message.id} className={styles.row} data-role={message.role}>
                {message.role === "assistant" && (
                  <span className={styles.mini} aria-hidden="true">
                    <LumiAvatar size={30} variant="head" tracking={false} />
                  </span>
                )}
                <div className={styles.bubble} data-role={message.role}>
                  {message.role === "assistant" ? (
                    <TypedText
                      text={message.content}
                      animate={typingId === message.id}
                      onProgress={scrollDown}
                      onDone={() => setTypingId((current) => (current === message.id ? "" : current))}
                    />
                  ) : (
                    <p>{message.content}</p>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className={styles.row} data-role="assistant">
                <span className={styles.mini} aria-hidden="true">
                  <LumiAvatar size={30} variant="head" mood="thinking" tracking={false} />
                </span>
                <div className={styles.bubble} data-role="assistant" aria-label={`${meta.name} is typing`}>
                  <span className={styles.dots}>
                    <i /> <i /> <i />
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className={styles.error} role="alert">
                <span>{error}</span>
                <button type="button" onClick={retry}>
                  Try again
                </button>
              </div>
            )}

            {chips.length > 0 && (
              <div className={styles.chips}>
                {chips.map((chip, index) => (
                  <button
                    key={chip}
                    type="button"
                    style={{ "--i": index }}
                    onClick={() => send(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            className={styles.composer}
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              ref={inputRef}
              value={input}
              maxLength={MAX_INPUT}
              onChange={(event) => setInput(event.target.value)}
              placeholder={`Ask ${meta.name} anything…`}
              aria-label="Your message"
              autoComplete="off"
            />
            <button type="submit" disabled={!input.trim() || loading} aria-label="Send message">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 2L11 13" />
                <path d="M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </form>

          <p className={styles.footnote}>Powered by Groq AI · {meta.name} can make mistakes. Confirm important details with the front desk.</p>
        </section>
      )}
    </div>
  );
}
