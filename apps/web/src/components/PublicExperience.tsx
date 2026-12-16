"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Eye,
  FileCheck2,
  FileSearch,
  LockKeyhole,
  Menu,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { ProtectionShell } from "./ProtectionShell";

export function PublicExperience() {
  const [adminOpen, setAdminOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [remember, setRemember] = useState(true);

  useEffect(() => {
    const session = window.localStorage.getItem("privagate-admin-session");
    if (session === "active") setAdminOpen(true);
  }, []);

  const enterAdmin = () => {
    setLoginError("");
    setLoginOpen(true);
  };

  const submitLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === "admin@privagate.dz" && password === "PRIVAGATE2026") {
      if (remember) window.localStorage.setItem("privagate-admin-session", "active");
      setLoginOpen(false);
      setAdminOpen(true);
      return;
    }
    setLoginError("Use the static demo credentials shown below.");
  };

  const signOut = () => {
    window.localStorage.removeItem("privagate-admin-session");
    setAdminOpen(false);
  };

  if (adminOpen) {
    return <ProtectionShell onLogout={signOut} />;
  }

  return (
    <div className="public-site">
      <header className="public-header">
        <a className="public-brand" href="#top" aria-label="PRIVAGATE home">
          <span><ShieldCheck size={23} /></span>
          <strong>PRIVAGATE</strong>
        </a>
        <nav className={mobileOpen ? "public-nav public-nav-open" : "public-nav"} aria-label="Public navigation">
          <a href="#solution" onClick={() => setMobileOpen(false)}>Solution</a>
          <a href="#workflow" onClick={() => setMobileOpen(false)}>How it works</a>
          <a href="#security" onClick={() => setMobileOpen(false)}>Security</a>
          <a href="#compliance" onClick={() => setMobileOpen(false)}>Compliance</a>
        </nav>
        <div className="public-header-actions">
          <button type="button" className="public-login-link" onClick={enterAdmin}>Sign in</button>
          <button type="button" className="public-primary" onClick={() => document.getElementById("workflow")?.scrollIntoView({ behavior: "smooth" })}>
            See how it works <ArrowRight size={15} />
          </button>
        </div>
        <button type="button" className="public-mobile-menu" aria-label="Toggle public navigation" onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      <main id="top">
        <section className="public-hero">
          <div className="public-hero-copy">
            <div className="public-eyebrow"><Sparkles size={14} /> Data protection before AI use</div>
            <h1>Protect your information <span>before you share it.</span></h1>
            <p>Detect personal and financial entities, replace real values with consistent placeholders, and keep useful context for safe AI analysis.</p>
            <div className="public-hero-actions">
              <button type="button" className="public-primary public-primary-large" onClick={enterAdmin}>Open protected workspace <ArrowRight size={17} /></button>
              <button type="button" className="public-secondary-large" onClick={() => document.getElementById("workflow")?.scrollIntoView({ behavior: "smooth" })}>
                <span><Play size={15} fill="currentColor" /></span> Watch overview
              </button>
            </div>
            <div className="public-proof-row">
              <div><strong>12+</strong><span>Entity types</span></div>
              <div><strong>100%</strong><span>Static local mode</span></div>
              <div><strong>0</strong><span>Original values logged</span></div>
            </div>
          </div>

          <div className="public-hero-visual" aria-label="PRIVAGATE protection preview">
            <div className="public-orbit public-orbit-one" />
            <div className="public-orbit public-orbit-two" />
            <div className="public-document public-document-back">
              <div className="public-document-lines"><i /><i /><i /><i /></div>
            </div>
            <div className="public-document public-document-front">
              <div className="public-document-top"><ShieldCheck size={18} /><span>Protected document</span><b>Verified</b></div>
              <p>Applicant <mark>[PERSON_001]</mark></p>
              <p>CCP <mark>[CCP_001]</mark></p>
              <p>Phone <mark>[PHONE_001]</mark></p>
              <p>Email <mark>[EMAIL_001]</mark></p>
              <div className="public-document-footer"><Check size={13} /> Safe to share</div>
            </div>
            <div className="public-float-card public-float-left"><LockKeyhole size={17} /><div><strong>Local processing</strong><span>No file upload</span></div></div>
            <div className="public-float-card public-float-right"><FileCheck2 size={17} /><div><strong>Integrity check</strong><span>Verified copy</span></div></div>
          </div>
        </section>

        <section className="public-trust-strip" aria-label="Protection highlights">
          <div><ShieldCheck size={18} /><span>Local-first</span></div>
          <div><FileSearch size={18} /><span>Algerian identifiers</span></div>
          <div><LockKeyhole size={18} /><span>Consistent pseudonyms</span></div>
          <div><Eye size={18} /><span>Before / after view</span></div>
        </section>

        <section className="public-section" id="solution">
          <div className="public-section-heading">
            <div className="public-eyebrow">The protection layer</div>
            <h2>One safe step before every AI interaction</h2>
            <p>PRIVAGATE detects sensitive values, replaces them consistently, and leaves your useful context intact.</p>
          </div>
          <div className="public-feature-grid">
            <article>
              <div className="public-feature-icon"><FileSearch size={22} /></div>
              <span>01</span>
              <h3>Detect</h3>
              <p>Find names, addresses, phones, emails, dates, banking identifiers, cards and national IDs.</p>
            </article>
            <article>
              <div className="public-feature-icon"><LockKeyhole size={22} /></div>
              <span>02</span>
              <h3>Pseudonymize</h3>
              <p>Replace repeated real values with stable placeholders throughout the protected document.</p>
            </article>
            <article>
              <div className="public-feature-icon"><FileCheck2 size={22} /></div>
              <span>03</span>
              <h3>Verify</h3>
              <p>Review before/after output, calculate retained utility and export a protected copy locally.</p>
            </article>
          </div>
        </section>

        <section className="public-workflow" id="workflow">
          <div className="public-workflow-copy">
            <div className="public-eyebrow">Simple workflow</div>
            <h2>From source to safe output in one local workflow</h2>
            <div className="public-workflow-list">
              <div><b>1</b><span><strong>Upload or paste</strong><small>Text, PDF, DOCX or image source</small></span></div>
              <div><b>2</b><span><strong>Choose a protection level</strong><small>Personal, financial or strict</small></span></div>
              <div><b>3</b><span><strong>Review and export</strong><small>Compare, verify and download safely</small></span></div>
            </div>
          </div>
          <div className="public-workflow-card">
            <div className="public-workflow-card-head"><span>Live document check</span><b>Complete</b></div>
            <div className="public-workflow-progress"><i /><i /><i /></div>
            <div className="public-workflow-values">
              <div><span>Names</span><strong>4 detected</strong></div>
              <div><span>Financial</span><strong>6 detected</strong></div>
              <div><span>Utility retained</span><strong>96%</strong></div>
            </div>
            <button type="button" onClick={enterAdmin}>Open scanner <ChevronRight size={15} /></button>
          </div>
        </section>

        <section className="public-section public-security" id="security">
          <div className="public-section-heading">
            <div className="public-eyebrow">Security by design</div>
            <h2>Protection that stays close to the source</h2>
          </div>
          <div className="public-security-grid">
            <article><LockKeyhole size={20} /><h3>Local mapping</h3><p>Real-value placeholders remain separate from the protected document.</p></article>
            <article><FileCheck2 size={20} /><h3>Integrity verification</h3><p>Generate a protected-copy fingerprint and recheck it locally.</p></article>
            <article><ShieldCheck size={20} /><h3>Minimal audit logs</h3><p>Record events and entity counts without storing original document values.</p></article>
          </div>
        </section>

        <section className="public-cta" id="compliance">
          <div>
            <div className="public-eyebrow">Start safely</div>
            <h2>Prepare data before AI can see it.</h2>
          </div>
          <button type="button" className="public-primary public-primary-large" onClick={enterAdmin}>Enter institutional workspace <ArrowRight size={17} /></button>
        </section>
      </main>

      <footer className="public-footer">
        <a className="public-brand" href="#top"><span><ShieldCheck size={19} /></span><strong>PRIVAGATE</strong></a>
        <p>Protect Before You Share.</p>
        <span>Static prototype • No external file upload</span>
      </footer>

      {loginOpen && (
        <div className="public-login-overlay" role="dialog" aria-modal="true" aria-label="Administrator sign in">
          <div className="public-login-modal">
            <button type="button" className="public-login-close" aria-label="Close sign in" onClick={() => setLoginOpen(false)}><X size={18} /></button>
            <div className="public-login-brand"><span><ShieldCheck size={24} /></span><strong>PRIVAGATE</strong></div>
            <div className="public-login-heading">
              <p>Institutional workspace</p>
              <h2>Sign in to continue</h2>
              <span>Static demo authentication — no network connection.</span>
            </div>
            <form onSubmit={submitLogin}>
              <label><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@privagate.dz" required /></label>
              <label>
                <span>Password</span>
                <div className="public-password-field">
                  <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter password" required />
                  <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}><Eye size={16} /></button>
                </div>
              </label>
              <label className="public-remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>Keep this demo session on this device</span></label>
              {loginError && <div className="public-login-error" role="alert">{loginError}</div>}
              <button type="submit" className="public-primary public-login-submit">Sign in securely <ArrowRight size={16} /></button>
            </form>
            <div className="public-demo-creds">
              <span>Static demo credentials</span>
              <button type="button" onClick={() => { setEmail("admin@privagate.dz"); setPassword("PRIVAGATE2026"); }}>Fill demo credentials <ChevronRight size={14} /></button>
              <code>admin@privagate.dz<br />PRIVAGATE2026</code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
