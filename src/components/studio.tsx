"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type GlyphProps = { size?: number; weight?: string };
const Glyph = ({ symbol, size = 18 }: GlyphProps & { symbol: string }) => <span className="icon-glyph" style={{ fontSize: size }} aria-hidden="true">{symbol}</span>;
const ArrowUpRight = (props: GlyphProps) => <Glyph {...props} symbol="↗" />;
const BookOpen = (props: GlyphProps) => <Glyph {...props} symbol="▤" />;
const Check = (props: GlyphProps) => <Glyph {...props} symbol="✓" />;
const Clock3 = (props: GlyphProps) => <Glyph {...props} symbol="◷" />;
const Copy = (props: GlyphProps) => <Glyph {...props} symbol="◫" />;
const Lightning = (props: GlyphProps) => <Glyph {...props} symbol="↯" />;
const LockKey = (props: GlyphProps) => <Glyph {...props} symbol="◈" />;
const MusicNote = (props: GlyphProps) => <Glyph {...props} symbol="♪" />;
const PenNib = (props: GlyphProps) => <Glyph {...props} symbol="✦" />;
const SignOut = (props: GlyphProps) => <Glyph {...props} symbol="→" />;
const SlidersHorizontal = (props: GlyphProps) => <Glyph {...props} symbol="≋" />;
const Sparkle = (props: GlyphProps) => <Glyph {...props} symbol="✦" />;
const Waveform = (props: GlyphProps) => <Glyph {...props} symbol="∿" />;

type User = {
  id: string;
  email: string;
  name: string | null;
  credits: number;
};

type HistoryItem = {
  id: string;
  type: "LYRICS" | "PROMPT";
  input: Record<string, unknown>;
  result: string | null;
  cost: number;
  createdAt: string;
};

const writeClipboardText = async (text: string) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to the compatibility path below.
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();

  if (!copied) {
    throw new Error("Clipboard access is unavailable");
  }
};

type LyricsForm = {
  topic: string;
  genre: string;
  mood: string;
  language: string;
};

type PromptForm = {
  idea: string;
  genre: string;
  mood: string;
  instruments: string[];
  vocalStyle: string;
  energy: string;
};

const genres = ["Pop", "Hip-hop", "R&B", "Rock", "Indie", "Afrobeats", "Lo-fi", "Electronic"];
const moods = ["Hopeful", "Melancholic", "Romantic", "Confident", "Energetic", "Dreamy", "Nostalgic"];
const languages = ["English", "Urdu", "Hindi", "Spanish", "Arabic", "French"];
const instrumentOptions = ["Piano", "Acoustic guitar", "808 bass", "Synth pads", "Live drums", "Strings", "Electric guitar", "Saxophone"];
const vocalStyles = ["Intimate and breathy", "Warm and soulful", "Confident and rhythmic", "Airy and cinematic", "Raw live-room performance"];
const energyOptions = ["Slow burn · 70–85 BPM", "Pocket groove · 90–105 BPM", "Mid-tempo lift · 110–125 BPM", "High energy · 125–145 BPM"];

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9b9a93]">{children}</label>;
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="field-select">
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </div>
  );
}

function CreditsBadge({ credits }: { credits: number }) {
  return (
    <div className="credits-badge">
      <span className="credits-dot"><Lightning weight="fill" size={12} /></span>
      <span>{credits} credits</span>
    </div>
  );
}

export default function Studio() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [credits, setCredits] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [mode, setMode] = useState<"lyrics" | "prompt">("lyrics");
  const [lyrics, setLyrics] = useState<LyricsForm>({
    topic: "",
    genre: "Pop",
    mood: "Hopeful",
    language: "English",
  });
  const [prompt, setPrompt] = useState<PromptForm>({
    idea: "",
    genre: "R&B",
    mood: "Dreamy",
    instruments: ["Piano", "808 bass", "Synth pads"],
    vocalStyle: "Warm and soulful",
    energy: "Pocket groove · 90–105 BPM",
  });
  const [result, setResult] = useState("");
  const [resultKind, setResultKind] = useState<"lyrics" | "prompt">("lyrics");
  const [generationLoading, setGenerationLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [copiedHistoryId, setCopiedHistoryId] = useState<string | null>(null);

  const cost = mode === "lyrics" ? 5 : 2;
  const canGenerate = mode === "lyrics" ? lyrics.topic.trim().length >= 2 : prompt.idea.trim().length >= 2;

  const refreshHistory = async () => {
    const response = await fetch("/api/history");
    if (!response.ok) return;
    const data = await response.json();
    setCredits(data.credits);
    setHistory(data.generations);
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((response) => {
        if (!response.ok) throw new Error("Could not reach the account service.");
        return response.json();
      })
      .then(async (data) => {
        setUser(data.user);
        if (data.user) {
          setCredits(data.user.credits);
          await refreshHistory();
        }
      })
      .catch(() => setUser(null));
  }, []);

  const authSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    const endpoint = authMode === "signup" ? "/api/auth/signup" : "/api/auth/login";
    const body = authMode === "signup" ? authForm : { email: authForm.email, password: authForm.password };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not continue.");
      setUser(data.user);
      setCredits(data.user.credits);
      await refreshHistory();
    } catch (authSubmitError) {
      setAuthError(authSubmitError instanceof Error ? authSubmitError.message : "Could not continue.");
    } finally {
      setAuthLoading(false);
    }
  };

  const generate = async () => {
    setGenerationLoading(true);
    setError("");
    setCopied(false);

    const payload = mode === "lyrics"
      ? { kind: "lyrics", ...lyrics }
      : { kind: "prompt", ...prompt };

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Generation failed.");
      setResult(data.result);
      setResultKind(mode);
      setCredits(data.credits);
      setExpandedHistoryId(null);
      await refreshHistory();
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Generation failed.");
    } finally {
      setGenerationLoading(false);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setHistory([]);
    setResult("");
  };

  const copyResult = async () => {
    if (!result) return;
    await writeClipboardText(result);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const copyHistoryResult = async (item: HistoryItem) => {
    if (!item.result) return;
    await writeClipboardText(item.result);
    setCopiedHistoryId(item.id);
    window.setTimeout(() => setCopiedHistoryId((current) => current === item.id ? null : current), 1800);
  };

  const historyTitle = (item: HistoryItem) => {
    const value = item.input.topic || item.input.idea;
    return typeof value === "string" ? value : "Untitled session";
  };

  const selectedInstruments = useMemo(() => new Set(prompt.instruments), [prompt.instruments]);

  if (user === undefined) {
    return <div className="loading-screen"><div className="loading-line" /></div>;
  }

  if (!user) {
    return (
      <main className="auth-shell">
        <section className="auth-intro">
          <div className="brand-lockup"><span className="brand-mark"><Waveform weight="bold" size={19} /></span><span>Lyric Lab</span></div>
          <div className="auth-copy">
            <p className="eyebrow"><Sparkle weight="fill" size={13} /> AI songwriting studio</p>
            <h1>Your next song starts as a rough idea.</h1>
            <p className="auth-lede">Turn a feeling, a hook, or a late-night voice note into lyrics and production-ready music direction.</p>
          </div>
          <div className="auth-notes">
            <div><PenNib size={19} /><span>Lyrics with a point of view</span></div>
            <div><SlidersHorizontal size={19} /><span>Prompts with production detail</span></div>
            <div><BookOpen size={19} /><span>Your creative archive, saved</span></div>
          </div>
        </section>
        <section className="auth-card">
          <div className="auth-card-heading">
            <span className="soft-chip"><LockKey size={13} /> private creative room</span>
            <h2>{authMode === "signup" ? "Start with 10 credits." : "Welcome back."}</h2>
            <p>{authMode === "signup" ? "Make a free workspace for your next idea." : "Pick up where the song left off."}</p>
          </div>
          <div className="auth-tabs">
            <button className={authMode === "signup" ? "auth-tab active" : "auth-tab"} onClick={() => { setAuthMode("signup"); setAuthError(""); }}>Create account</button>
            <button className={authMode === "login" ? "auth-tab active" : "auth-tab"} onClick={() => { setAuthMode("login"); setAuthError(""); }}>Sign in</button>
          </div>
          <form onSubmit={authSubmit} className="auth-form">
            {authMode === "signup" && (
              <div><FieldLabel>Your name</FieldLabel><input className="field-input" value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} placeholder="e.g. Aisha" required minLength={2} /></div>
            )}
            <div><FieldLabel>Email</FieldLabel><input className="field-input" type="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" required /></div>
            <div><FieldLabel>Password</FieldLabel><input className="field-input" type="password" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} placeholder="8+ characters" minLength={8} required /></div>
            {authError && <p className="form-error">{authError}</p>}
            <button className="primary-button auth-button" disabled={authLoading}>{authLoading ? "Opening your room…" : authMode === "signup" ? "Create my room" : "Enter the studio"} <ArrowUpRight size={18} /></button>
          </form>
          <p className="auth-footnote">Your API key stays on the server. Your work stays in your account.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-lockup"><span className="brand-mark"><Waveform weight="bold" size={19} /></span><span>Lyric Lab</span></div>
        <div className="topbar-actions"><CreditsBadge credits={credits} /><span className="user-name">{user.name || user.email}</span><button className="icon-button" onClick={logout} aria-label="Sign out"><SignOut size={18} /></button></div>
      </header>

      <section className="hero-row">
        <div>
          <p className="eyebrow"><Sparkle weight="fill" size={13} /> The songwriter’s workbench</p>
          <h1>Make something<br /><em>worth repeating.</em></h1>
        </div>
        <div className="hero-side">
          <span className="signal"><span className="signal-dot" /> AI ready</span>
          <p>Start with the emotion. We’ll help you find the shape.</p>
        </div>
      </section>

      <section className="studio-layout">
        <div className="composer-column">
          <div className="section-heading">
            <div><span className="section-number">01</span><h2>Build the spark</h2></div>
            <p>Choose a lane, then give the model something real to work with.</p>
          </div>

          <div className="composer-card">
            <div className="mode-switch">
              <button className={mode === "lyrics" ? "mode-button active" : "mode-button"} onClick={() => { setMode("lyrics"); setError(""); }}><PenNib size={17} /> Lyrics</button>
              <button className={mode === "prompt" ? "mode-button active" : "mode-button"} onClick={() => { setMode("prompt"); setError(""); }}><Waveform size={17} /> Music prompt</button>
            </div>

            {mode === "lyrics" ? (
              <div className="form-stack">
                <div><FieldLabel>What’s the song about?</FieldLabel><textarea className="field-textarea large" value={lyrics.topic} onChange={(event) => setLyrics({ ...lyrics, topic: event.target.value })} placeholder="A long-distance love that still feels close…" /></div>
                <div className="field-grid three"><SelectField label="Genre" value={lyrics.genre} onChange={(value) => setLyrics({ ...lyrics, genre: value })} options={genres} /><SelectField label="Mood" value={lyrics.mood} onChange={(value) => setLyrics({ ...lyrics, mood: value })} options={moods} /><SelectField label="Language" value={lyrics.language} onChange={(value) => setLyrics({ ...lyrics, language: value })} options={languages} /></div>
              </div>
            ) : (
              <div className="form-stack">
                <div><FieldLabel>Describe the sound</FieldLabel><textarea className="field-textarea large" value={prompt.idea} onChange={(event) => setPrompt({ ...prompt, idea: event.target.value })} placeholder="A midnight drive through a city that never quite sleeps…" /></div>
                <div className="field-grid two"><SelectField label="Genre" value={prompt.genre} onChange={(value) => setPrompt({ ...prompt, genre: value })} options={genres} /><SelectField label="Mood" value={prompt.mood} onChange={(value) => setPrompt({ ...prompt, mood: value })} options={moods} /></div>
                <div>
                  <FieldLabel>Instruments</FieldLabel>
                  <div className="instrument-grid">{instrumentOptions.map((instrument) => <button type="button" key={instrument} className={selectedInstruments.has(instrument) ? "instrument-chip selected" : "instrument-chip"} onClick={() => setPrompt({ ...prompt, instruments: selectedInstruments.has(instrument) ? prompt.instruments.filter((item) => item !== instrument) : [...prompt.instruments, instrument] })}>{selectedInstruments.has(instrument) && <Check weight="bold" size={13} />}{instrument}</button>)}</div>
                </div>
                <div className="field-grid two"><SelectField label="Vocal style" value={prompt.vocalStyle} onChange={(value) => setPrompt({ ...prompt, vocalStyle: value })} options={vocalStyles} /><SelectField label="Tempo / energy" value={prompt.energy} onChange={(value) => setPrompt({ ...prompt, energy: value })} options={energyOptions} /></div>
              </div>
            )}

            <div className="composer-footer">
              <div className="cost-note"><span className="mini-pulse" /> Uses {cost} credits</div>
              <button className="primary-button generate-button" onClick={generate} disabled={generationLoading || !canGenerate || credits < cost}>{generationLoading ? "Composing…" : mode === "lyrics" ? "Generate lyrics" : "Generate prompt"} <ArrowUpRight size={18} /></button>
            </div>
            {credits < cost && <p className="form-error credit-error">You need more credits for this format. Prompt mode costs less.</p>}
            {error && <p className="form-error credit-error">{error}</p>}
          </div>
        </div>

        <div className="result-column">
          <div className="section-heading result-heading">
            <div><span className="section-number">02</span><h2>The first take</h2></div>
            <span className="live-label">{result ? "saved to archive" : "waiting for a spark"}</span>
          </div>
          <div className={result ? "result-card filled" : "result-card"}>
            {result ? (
              <>
                <div className="result-card-top"><span className="soft-chip">{resultKind === "lyrics" ? "LYRICS" : "MUSIC PROMPT"}</span><button className="copy-button" onClick={copyResult}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}</button></div>
                <div className={resultKind === "lyrics" ? "result-text lyrics-text" : "result-text"}>{result}</div>
                <div className="result-card-bottom"><span>{result.split(/\s+/).length} words</span></div>
              </>
            ) : (
              <div className="empty-result"><div className="empty-orbit"><MusicNote size={28} /></div><h3>Your first take will land here.</h3><p>Give the model a direction, a mood, and one honest detail.</p><span className="empty-hint">Tip: specificity makes better songs.</span></div>
            )}
          </div>
        </div>
      </section>

      <section className="archive-section">
        <div className="section-heading archive-heading">
          <div><span className="section-number">03</span><h2>Recent sessions</h2></div>
          <span className="archive-count">{history.length ? history.length + " saved" : "Your archive is quiet"}</span>
        </div>
        {history.length ? (
          <div className="history-list">{history.map((item) => {
            const expanded = expandedHistoryId === item.id;
            return (
              <article className={expanded ? "history-item expanded" : "history-item"} key={item.id}>
                <button type="button" className="history-trigger" onClick={() => setExpandedHistoryId(expanded ? null : item.id)} aria-expanded={expanded}>
                  <span className="history-icon">{item.type === "LYRICS" ? <PenNib size={17} /> : <Waveform size={17} />}</span>
                  <span className="history-main">
                    <span className="history-meta"><span>{item.type === "LYRICS" ? "Lyrics" : "Music prompt"}</span><span>·</span><span><Clock3 size={13} /> {new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></span>
                    <span className="history-title">{historyTitle(item)}</span>
                    <span className="history-summary">{item.result?.slice(0, 150)}{item.result && item.result.length > 150 ? "…" : ""}</span>
                  </span>
                  <span className="history-open-label">{expanded ? "Close" : "Open"} <ArrowUpRight size={14} /></span>
                </button>
                <span className="history-cost">−{item.cost}</span>
                {expanded && (
                  <div className="history-expanded">
                    <div className="history-expanded-top"><span>{item.type === "LYRICS" ? "Full lyrics" : "Full music prompt"}</span><button type="button" className="copy-button" onClick={(event) => { event.stopPropagation(); void copyHistoryResult(item); }}>{copiedHistoryId === item.id ? <Check size={15} /> : <Copy size={15} />} {copiedHistoryId === item.id ? "Copied" : "Copy"}</button></div>
                    <p>{item.result}</p>
                  </div>
                )}
              </article>
            );
          })}</div>
        ) : (
          <div className="archive-empty"><BookOpen size={20} /><p>Generated pieces will appear here, ready to revisit.</p></div>
        )}
      </section>

      <footer className="app-footer"><span>LYRIC LAB / 2026</span><span>Make room for the good line.</span></footer>
    </main>
  );
}
