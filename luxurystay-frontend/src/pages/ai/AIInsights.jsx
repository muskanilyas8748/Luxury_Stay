import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { useFetch } from "../../hooks/useFetch";
import { aiApi } from "../../api/aiApi";
import { getErrorMessage } from "../../api/axiosInstance";
import LumiAvatar from "../../components/ai/LumiAvatar";
import { topicLabel } from "../../components/ai/SentimentChip";
import styles from "./AIInsights.module.css";

const PERIODS = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "1 year" },
];

const SENTIMENT_ORDER = ["positive", "mixed", "neutral", "negative"];
const SENTIMENT_COLORS = {
  positive: "#7fa88b",
  mixed: "#d9bf9c",
  neutral: "#9c8578",
  negative: "#c0615f",
};

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "";

function useMounted(delay = 60) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  return ready;
}

function Donut({ sentiments, total }) {
  const ready = useMounted();
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={styles.donutWrap}>
      <svg viewBox="0 0 140 140" className={styles.donut} role="img" aria-label="Sentiment split">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth="16" />
        {total > 0 &&
          SENTIMENT_ORDER.map((key) => {
            const value = sentiments[key] || 0;
            if (!value) return null;
            const length = (value / total) * circumference;
            const segment = (
              <circle
                key={key}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={SENTIMENT_COLORS[key]}
                strokeWidth="16"
                strokeLinecap="butt"
                strokeDasharray={`${ready ? Math.max(0, length - 2) : 0} ${circumference}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                className={styles.arc}
              />
            );
            offset += length;
            return segment;
          })}
        <text x="70" y="66" textAnchor="middle" className={styles.donutNumber}>
          {total}
        </text>
        <text x="70" y="84" textAnchor="middle" className={styles.donutLabel}>
          reviews
        </text>
      </svg>

      <ul className={styles.legend}>
        {SENTIMENT_ORDER.map((key) => (
          <li key={key}>
            <i style={{ background: SENTIMENT_COLORS[key] }} />
            <span>{topicLabel(key)}</span>
            <b>{sentiments[key] || 0}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Gauge({ score }) {
  const ready = useMounted(120);
  const clamped = Math.max(-1, Math.min(1, Number(score) || 0));
  const percent = (clamped + 1) / 2; // 0..1
  const angle = -90 + percent * 180;

  const label = clamped > 0.35 ? "Delighted guests" : clamped > 0.05 ? "Mostly happy" : clamped > -0.2 ? "Mixed feelings" : "Needs attention";

  return (
    <div className={styles.gaugeWrap}>
      <svg viewBox="0 0 200 118" className={styles.gauge} role="img" aria-label={`Sentiment score ${clamped}`}>
        <defs>
          <linearGradient id="gaugeGrad" x1="0" x2="1">
            <stop offset="0" stopColor="#c0615f" />
            <stop offset="0.5" stopColor="#d9bf9c" />
            <stop offset="1" stopColor="#7fa88b" />
          </linearGradient>
        </defs>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="16" strokeLinecap="round" />
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gaugeGrad)" strokeWidth="16" strokeLinecap="round" />
        <g
          className={styles.needle}
          style={{ transform: `rotate(${ready ? angle : -90}deg)` }}
        >
          <line x1="100" y1="100" x2="100" y2="34" stroke="#f4e8de" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="100" r="9" fill="#f4e8de" />
        <circle cx="100" cy="100" r="4" fill="#1d121f" />
      </svg>
      <strong>{clamped > 0 ? "+" : ""}{clamped.toFixed(2)}</strong>
      <span>{label}</span>
    </div>
  );
}

function Trend({ points }) {
  const ready = useMounted(150);

  if (points.length < 2) {
    return <p className={styles.empty}>Not enough days yet to draw a trend.</p>;
  }

  const width = 520;
  const height = 130;
  const pad = 14;
  const x = (i) => pad + (i / (points.length - 1)) * (width - pad * 2);
  const y = (score) => pad + (1 - (score + 1) / 2) * (height - pad * 2);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.avgScore).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${height - pad} L${x(0).toFixed(1)} ${height - pad} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={styles.trend} role="img" aria-label="Sentiment trend">
      <defs>
        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bea595" stopOpacity="0.45" />
          <stop offset="1" stopColor="#bea595" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={pad} x2={width - pad} y1={y(0)} y2={y(0)} stroke="rgb(255 255 255 / 0.12)" strokeDasharray="4 5" />
      <path d={area} fill="url(#trendFill)" className={styles.trendArea} data-ready={ready} />
      <path d={line} fill="none" stroke="#e3d0c4" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" pathLength="1" className={styles.trendLine} data-ready={ready} />
      {points.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.avgScore)} r="3.6" fill={p.avgScore >= 0 ? "#7fa88b" : "#c0615f"} className={styles.trendDot} style={{ animationDelay: `${i * 40}ms` }}>
          <title>{`${formatDate(p.date)}: ${p.avgScore} (${p.count} review${p.count === 1 ? "" : "s"})`}</title>
        </circle>
      ))}
    </svg>
  );
}

function Topics({ topics }) {
  const ready = useMounted(100);
  const max = Math.max(1, ...topics.map((t) => t.total));

  if (!topics.length) return <p className={styles.empty}>Topics will appear after reviews are analysed.</p>;

  return (
    <ul className={styles.topics}>
      {topics.map((t, index) => (
        <li key={t.topic} style={{ "--i": index }}>
          <div className={styles.topicHead}>
            <span>{topicLabel(t.topic)}</span>
            <small>
              <span style={{ color: SENTIMENT_COLORS.positive }}>{t.positive} ▲</span>{" "}
              <span style={{ color: SENTIMENT_COLORS.negative }}>{t.negative} ▼</span>
            </small>
          </div>
          <div className={styles.bar} style={{ width: ready ? `${(t.total / max) * 100}%` : "0%" }}>
            {SENTIMENT_ORDER.map((key) =>
              t[key] ? <i key={key} style={{ flex: t[key], background: SENTIMENT_COLORS[key] }} title={`${topicLabel(key)}: ${t[key]}`} /> : null
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AIInsights() {
  const [days, setDays] = useState(30);
  const [analysing, setAnalysing] = useState(false);
  const [summaryRaw, setSummaryRaw] = useState({ days: 0, loading: false, data: null, error: "" });
  // A summary belongs to one period, so it is hidden when another period is chosen.
  const summaryState = summaryRaw.days === days ? summaryRaw : { loading: false, data: null, error: "" };

  const { data, loading, error, refetch } = useFetch(() => aiApi.insights(days), [days]);

  const insights = data?.insights;
  const configured = data?.configured !== false;
  const firstLoad = loading && !data;

  const analysePending = async () => {
    if (analysing) return;
    setAnalysing(true);
    try {
      const response = await aiApi.analyzePending();
      toast.success(response?.message || "Reviews analysed.");
      if (response?.remaining > 0) toast(`${response.remaining} more waiting. Run it again to continue.`, { icon: "ℹ️" });
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAnalysing(false);
    }
  };

  const writeSummary = async (refresh = false) => {
    setSummaryRaw((s) => ({ ...(s.days === days ? s : { data: null }), days, loading: true, error: "" }));
    try {
      const response = await aiApi.summary(days, refresh);
      setSummaryRaw({ days, loading: false, data: response.summary, error: "" });
    } catch (err) {
      setSummaryRaw((s) => ({ ...s, days, loading: false, error: getErrorMessage(err) }));
    }
  };

  const mood = analysing || summaryState.loading ? "thinking" : insights?.avgScore < -0.2 ? "alert" : "happy";

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>✦ POWERED BY GROQ AI</span>
          <h1>
            AI <span>Insights</span>
          </h1>
          <p>
            Lumi reads every guest review, understands the feeling behind the words, spots recurring problems and tells you what to fix first.
          </p>

          <div className={styles.controls}>
            <div className={styles.chips} role="group" aria-label="Time period">
              {PERIODS.map((p) => (
                <button key={p.value} type="button" data-active={days === p.value} aria-pressed={days === p.value} onClick={() => setDays(p.value)}>
                  {p.label}
                </button>
              ))}
            </div>

            <button type="button" className={styles.primary} onClick={analysePending} disabled={analysing || !configured || (insights && insights.unanalyzed === 0 && insights.total > 0)}>
              {analysing ? <span className={styles.spin} /> : "✦"}
              {analysing ? "Analysing…" : insights?.unanalyzed ? `Analyse ${insights.unanalyzed} new review${insights.unanalyzed === 1 ? "" : "s"}` : "Analyse reviews"}
            </button>
          </div>
        </div>

        <div className={styles.heroRobot}>
          <LumiAvatar size={190} mood={mood} />
        </div>
      </header>

      {!configured && (
        <p className={styles.banner} role="alert">
          AI is not configured yet. Add <code>GROQ_API_KEY</code> to the backend <code>.env</code> file and restart the server.
        </p>
      )}

      {error && !data && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {firstLoad && (
        <div className={styles.grid} aria-busy="true">
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className={styles.skeleton} />
          ))}
        </div>
      )}

      {insights && (
        <>
          <section className={styles.stats}>
            <article style={{ "--i": 0 }}>
              <span>Reviews analysed</span>
              <strong>{insights.total}</strong>
              <small>last {days} days</small>
            </article>
            <article style={{ "--i": 1 }}>
              <span>Guest rating</span>
              <strong>{insights.avgRating ? insights.avgRating.toFixed(1) : "–"}<em> / 5</em></strong>
              <small>average stars</small>
            </article>
            <article style={{ "--i": 2 }}>
              <span>Positive share</span>
              <strong>{insights.total ? Math.round((insights.sentiments.positive / insights.total) * 100) : 0}<em>%</em></strong>
              <small>{insights.sentiments.positive} happy reviews</small>
            </article>
            <article style={{ "--i": 3 }} data-alert={insights.urgent.length > 0}>
              <span>Needs attention</span>
              <strong>{insights.urgent.length}</strong>
              <small>urgent flags</small>
            </article>
          </section>

          <section className={styles.grid}>
            <article className={styles.card} style={{ "--i": 0 }}>
              <h2>Sentiment mix</h2>
              <Donut sentiments={insights.sentiments} total={insights.total} />
            </article>

            <article className={styles.card} style={{ "--i": 1 }}>
              <h2>Overall mood</h2>
              <Gauge score={insights.avgScore} />
            </article>

            <article className={`${styles.card} ${styles.wide}`} style={{ "--i": 2 }}>
              <h2>Mood over time</h2>
              <Trend points={insights.trend} />
            </article>

            <article className={`${styles.card} ${styles.wide}`} style={{ "--i": 3 }}>
              <h2>What guests talk about</h2>
              <Topics topics={insights.topics} />
            </article>
          </section>

          <section className={`${styles.card} ${styles.summary}`}>
            <div className={styles.summaryHead}>
              <div>
                <h2>AI executive summary</h2>
                <p>A short briefing for the management team, written by Lumi.</p>
              </div>
              <button type="button" className={styles.primary} onClick={() => writeSummary(Boolean(summaryState.data))} disabled={summaryState.loading || !configured || insights.total < 3}>
                {summaryState.loading ? <span className={styles.spin} /> : "✦"}
                {summaryState.loading ? "Writing…" : summaryState.data ? "Rewrite" : "Write summary"}
              </button>
            </div>

            {insights.total < 3 && <p className={styles.empty}>At least 3 analysed reviews are needed.</p>}
            {summaryState.error && <p className={styles.errorLine}>{summaryState.error}</p>}

            {summaryState.data && (
              <div className={styles.summaryBody}>
                <blockquote>{summaryState.data.headline}</blockquote>
                <div className={styles.cols}>
                  <div>
                    <h3 data-tone="good">Strengths</h3>
                    <ul>{summaryState.data.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
                  </div>
                  <div>
                    <h3 data-tone="bad">Issues</h3>
                    <ul>{summaryState.data.issues.map((s) => <li key={s}>{s}</li>)}</ul>
                  </div>
                  <div>
                    <h3 data-tone="gold">Recommended actions</h3>
                    <ul>{summaryState.data.actions.map((s) => <li key={s}>{s}</li>)}</ul>
                  </div>
                </div>
                <small>Based on {summaryState.data.basedOn} reviews.</small>
              </div>
            )}
          </section>

          {insights.urgent.length > 0 && (
            <section className={`${styles.card} ${styles.urgent}`}>
              <h2>Urgent reviews</h2>
              <ul>
                {insights.urgent.map((item) => (
                  <li key={item._id}>
                    <div>
                      <strong>{item.guestName}</strong>
                      <span>{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</span>
                      <small>{formatDate(item.createdAt)}</small>
                    </div>
                    <p>“{item.comment}”</p>
                    {item.suggestedAction && <em>Suggested action: {item.suggestedAction}</em>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
