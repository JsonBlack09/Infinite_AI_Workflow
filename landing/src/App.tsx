import { useEffect, useState } from "react";
import { DONATION_URL, PROJECT_URL } from "./content";

const navItems = [
  { href: "#continuity", label: "Continuity" },
  { href: "#extension", label: "Extension" },
];

const toolLogos = [
  { name: "Claude Code", logo: "/logos/claude.svg" },
  { name: "Codex", logo: "/logos/openai.svg" },
  { name: "VS Code", logo: "/logos/vscode.svg" },
  { name: "GitHub", logo: "/logos/github.svg" },
  { name: "MCP", logo: "/logos/mcp.svg" },
];

const taskTree = new URL("../../media/marketplace-chat-tree.png", import.meta.url).href;
const accountQuota = new URL("../../media/marketplace-account-quota.png", import.meta.url).href;

const continuityCards = [
  {
    eyebrow: "Automatic account rotation",
    title: "The next account takes over.",
    body: "Connect two or more Codex CLI or Claude Code accounts and enable Auto-switch accounts. Rotation continues at every limit as long as another account is available.",
  },
  {
    eyebrow: "Task progress",
    title: "The same task continues.",
    body: "The next agent gets your request and a progress summary, then continues on the same files. Your chat history and queued requests stay in the same tab.",
  },
  {
    eyebrow: "Auto resume",
    title: "Resume when a quota resets.",
    body: "If every account reaches its limit, Infinite AI Workflow can wait for the next reset and resume the task automatically. The quota forecast shows when to expect a pause.",
  },
];

const developerBullets = [
  "Free for individuals, including independent commercial work",
  "Search project history and group chats in Session Manager",
  "OpenRouter and Hugging Face browser sign-in",
  "Autopilot for agent chats",
  "Local-first state and reviewable diffs",
];

const sessionLog = [
  { time: "08:41:12", actor: "claude code", note: "usage limit reached" },
  { time: "08:41:12", actor: "Infinite AI Workflow", note: "automatically switched to a Codex account" },
  { time: "08:41:15", actor: "codex", note: "resumed on fix/parser-timeout" },
  { time: "08:41:58", actor: "codex", note: "diff ready for review" },
];

export function App() {
  const hasScrolled = useHasScrolled();
  useScrollReveal();

  return (
    <div className="site-shell">
      <Header hasScrolled={hasScrolled} />
      <main>
        <Hero />
        <LogoBand />
        <ContinuitySection />
        <ExtensionSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}

function Header({ hasScrolled }: { hasScrolled: boolean }) {
  return (
    <header className={`topbar${hasScrolled ? " is-scrolled" : ""}`}>
      <div className="topbar-inner">
        <a className="brand" href="#top" aria-label="Infinite AI Workflow home">
          <BrandMark />
          <span>Infinite AI Workflow</span>
        </a>
        <nav className="nav-links" aria-label="Primary navigation">
          {navItems.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <a className="nav-cta" href={PROJECT_URL}>
          <span className="nav-cta-prefix">View on&nbsp;</span>GitHub
        </a>
      </div>
    </header>
  );
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 4.25v5.6M12 14.15v5.6M7.15 16.55l3.85-3.6M13 12.95l3.85 3.6M7.15 7.45 11 11.05M13 11.05l3.85-3.6"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="2.35" fill="currentColor" />
      <circle cx="12" cy="3.5" r="2.2" fill="currentColor" />
      <circle cx="5.75" cy="17.75" r="2.2" fill="currentColor" />
      <circle cx="18.25" cy="17.75" r="2.2" fill="currentColor" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5.25 3.75h7v7" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
      <path d="m12.05 3.95-8.1 8.1" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  );
}

function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-aurora" aria-hidden="true" />
      <div className="hero-inner">
        <h1>
          Accounts switch automatically.<br /> <span>Your task keeps going.</span>
        </h1>
        <p className="hero-lede">
          Each time a Codex CLI or Claude Code account hits its usage limit, Infinite AI Workflow
          automatically switches to the next available account and continues your task in the same tab.
          You don’t have to restart the task or repeat your instructions.
        </p>
        <div className="cta-row">
          <a className="button primary" href={PROJECT_URL + "#install"}>
            <span>Install Infinite AI Workflow</span>
            <ArrowIcon />
          </a>
        </div>
        <p className="availability">
          Free for individuals, including commercial work. Organizations need a{" "}
          <a href={PROJECT_URL + "/issues/new?template=organization_license.yml"}>paid license</a>.
          {" "}Provider limits and charges still apply.
        </p>
        <SessionCard />
      </div>
    </section>
  );
}

function SessionCard() {
  return (
    <div className="handoff-card" aria-label="Example agent handoff session">
      <div className="handoff-log">
        {sessionLog.map((row) => (
          <div className="log-row" key={`${row.time}-${row.note}`} data-actor={row.actor}>
            <span className="log-time">{row.time}</span>
            <span className="log-actor">{row.actor}</span>
            <span className="log-note">{row.note}</span>
          </div>
        ))}
      </div>
      <div className="handoff-agents">
        <AgentPill logo="/logos/claude.svg" name="Claude Code" state="limit hit" />
        <AgentPill logo="/logos/openai.svg" name="Codex" state="active" tone="active" />
        <AgentPill logo="/logos/vscode.svg" name="VS Code" state="diff ready" />
      </div>
    </div>
  );
}

function AgentPill({
  logo,
  name,
  state,
  tone,
}: {
  logo: string;
  name: string;
  state: string;
  tone?: "active";
}) {
  return (
    <div className="agent-pill" data-tone={tone}>
      <img src={logo} alt="" decoding="async" />
      <div>
        <strong>{name}</strong>
        <span>{state}</span>
      </div>
    </div>
  );
}

function LogoBand() {
  return (
    <section className="logo-band" aria-label="Supported tools">
      <span className="logo-copy">Works with the tools you already use</span>
      <div className="marquee">
        <div className="marquee-track">
          <div className="logo-strip">
            {toolLogos.map((tool) => (
              <span key={tool.name}>
                <img className="logo-mark" src={tool.logo} alt="" loading="lazy" decoding="async" />
                {tool.name}
              </span>
            ))}
          </div>
          <div className="logo-strip" aria-hidden="true">
            {toolLogos.map((tool) => (
              <span key={`${tool.name}-dup`}>
                <img className="logo-mark" src={tool.logo} alt="" loading="lazy" decoding="async" />
                {tool.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ContinuitySection() {
  return (
    <section id="continuity" className="section">
      <div className="section-head" data-reveal>
        <p className="kicker">Continuity</p>
        <h2>What happens when an account reaches its limit?</h2>
      </div>
      <div className="feature-grid">
        {continuityCards.map((card) => (
          <article className="feature-card" key={card.title} data-reveal>
            <p>{card.eyebrow}</p>
            <h3>{card.title}</h3>
            <span>{card.body}</span>
          </article>
        ))}
      </div>
      <div className="rotation-examples">
        <figure data-reveal>
          <a href={taskTree}>
            <img src={taskTree} width="1408" height="880" loading="lazy"
              alt="Open the full Session Manager screenshot showing the active fourth chat and its three earlier parts" />
          </a>
          <figcaption>
            <strong>One task, three automatic switches.</strong> Session Manager groups all four
            chats under the same CSV export task. Open any part to see what changed.
          </figcaption>
        </figure>
        <figure data-reveal>
          <a href={accountQuota}>
            <img src={accountQuota} width="1460" height="915" loading="lazy"
              alt="Open the full Account and usage screenshot showing remaining quotas, reset times and a forecast" />
          </a>
          <figcaption>
            <strong>Time until the next pause.</strong> This example estimates 1 h 30 min on the
            current account alone and 14 h 48 min with rotation. Estimates change with usage.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function ExtensionSection() {
  return (
    <section id="extension" className="section">
      <div className="section-head" data-reveal>
        <p className="kicker">The extension</p>
        <h2>Choose a model or a coding agent.</h2>
      </div>
      <div className="extension-panel" data-reveal>
        <div className="extension-copy">
          <p>
            For text chats, connect Ollama, LM Studio, a VS Code model or an API.
            Choose from 300+ API presets or connect your own endpoint.
            For project work, use Codex, Claude Code or an ACP agent such as
            Google Antigravity, Mistral Vibe or Kimi Code.
          </p>
          <ul>
            {developerBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </div>
        <div className="extension-support" aria-label="Agents with account switching">
          <p className="extension-support-label">Automatic account switching</p>
          <ul className="support-agents">
            <li className="support-agent">
              <img src="/logos/claude.svg" alt="" decoding="async" />
              <span>Claude Code</span>
            </li>
            <li className="support-agent">
              <img src="/logos/openai.svg" alt="" decoding="async" />
              <span>Codex</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="final-cta" data-reveal>
      <div className="final-aurora" aria-hidden="true" />
      <h2>Try Infinite AI Workflow in your workspace</h2>
      <div className="cta-row">
        <a className="button primary" href={PROJECT_URL + "#development"}>
          <span>Build the extension</span>
          <ArrowIcon />
        </a>
        <a className="button secondary" href={DONATION_URL}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 21 3.5 12.5a5.6 5.6 0 0 1 8-8l.5.5.5-.5a5.6 5.6 0 0 1 8 8Z" />
          </svg>
          <span>Donate via Tribute</span>
        </a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <span>Infinite AI Workflow by JsonBlack Oleg Y.</span>
      <a href={PROJECT_URL + "/issues"}>Report a bug on GitHub</a>
      <a href={PROJECT_URL + "/blob/main/LICENSE"}>License</a>
    </footer>
  );
}

function useHasScrolled() {
  const [hasScrolled, setHasScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      setHasScrolled((current) => {
        const next = window.scrollY > 24;
        return current === next ? current : next;
      });
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return hasScrolled;
}

function useScrollReveal() {
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));

    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 }
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);
}
