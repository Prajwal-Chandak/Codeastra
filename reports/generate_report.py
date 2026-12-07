from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPORTS_DIR = Path(__file__).resolve().parent
ASSETS_DIR = REPORTS_DIR / "assets"

QR_LIVE_SVG = (ASSETS_DIR / "qr_live.svg").read_text(encoding="utf-8")
QR_GITHUB_SVG = (ASSETS_DIR / "qr_github.svg").read_text(encoding="utf-8")

# Strip XML declaration so SVGs embed inline cleanly in HTML5
def clean_svg(raw: str, size_px: int = 86) -> str:
    lines = [ln for ln in raw.splitlines() if not ln.strip().startswith("<?xml")]
    svg = "\n".join(lines)
    svg = svg.replace("<svg ", f'<svg width="{size_px}" height="{size_px}" style="display:block;" ', 1)
    return svg

QR_LIVE_INLINE = clean_svg(QR_LIVE_SVG, 82)
QR_GITHUB_INLINE = clean_svg(QR_GITHUB_SVG, 82)
QR_LIVE_FOOTER = clean_svg(QR_LIVE_SVG, 76)
QR_GITHUB_FOOTER = clean_svg(QR_GITHUB_SVG, 76)

CSS = r"""
@page {
  size: A4 portrait;
  margin: 0;
}

:root {
  --bg-page: #ffffff;
  --bg-warm: #faf8f4;
  --bg-tint: #f3f1ec;
  --bg-code: #f5f7f8;
  --ink: #16181d;
  --ink-2: #383e4a;
  --ink-muted: #626976;
  --rule: #e2dfd7;
  --rule-strong: #cbc6bc;
  --teal: #0f766e;
  --teal-bright: #0d9488;
  --teal-soft: #ecf7f5;
  --teal-border: #99d9d0;
  --amber: #b45309;
  --amber-soft: #fef7ea;
  --amber-border: #f3d29b;
  --red: #b91c1c;
  --red-soft: #fdf0ee;
  --red-border: #f0b8b3;
  --slate-soft: #f1f5f9;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body {
  background: #e5e7eb;
  color: var(--ink);
  font-family: 'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
  font-size: 9.2pt;
  line-height: 1.44;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

a {
  color: var(--teal);
  text-decoration: none;
}
a:hover {
  text-decoration: underline;
}

.mono {
  font-family: 'JetBrains Mono', 'Cascadia Code', 'Consolas', monospace;
}
.serif {
  font-family: 'Georgia', 'Newsreader', 'Times New Roman', serif;
}

.page {
  width: 210mm;
  height: 297mm;
  background: var(--bg-page);
  margin: 0 auto 8mm auto;
  padding: 12mm 14mm 12mm 14mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  overflow: hidden;
  break-after: page;
  page-break-after: always;
}
.page:last-child {
  break-after: auto;
  page-break-after: auto;
  margin-bottom: 0;
}

@media print {
  html, body {
    background: #ffffff;
  }
  .page {
    margin: 0;
    box-shadow: none;
  }
}

/* Subtle Running Header & Footer */
.running-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 2.5mm;
  border-bottom: 0.75pt solid var(--rule);
  margin-bottom: 3.5mm;
  font-size: 7.4pt;
  letter-spacing: 0.04em;
  color: var(--ink-muted);
  text-transform: uppercase;
  font-weight: 600;
}
.running-head .brand {
  color: var(--ink);
  font-weight: 700;
}
.running-head .accent {
  color: var(--teal);
}

.page-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 3mm;
  overflow: hidden;
}

.running-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 2.2mm;
  border-top: 0.75pt solid var(--rule);
  margin-top: 3mm;
  font-size: 7.3pt;
  color: var(--ink-muted);
}

/* Section Title Header */
.sec-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10px;
  padding-bottom: 2.5mm;
  border-bottom: 1.4pt solid var(--ink);
  margin-bottom: 1mm;
}
.sec-kicker {
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 7.5pt;
  font-weight: 700;
  color: var(--teal);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 1mm;
}
.sec-title {
  font-size: 16pt;
  font-weight: 800;
  color: var(--ink);
  letter-spacing: -0.02em;
  line-height: 1.15;
}
.sec-tag {
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 7.2pt;
  font-weight: 600;
  color: var(--teal);
  background: var(--teal-soft);
  border: 0.75pt solid var(--teal-border);
  padding: 1.2mm 2.8mm;
  border-radius: 3px;
  white-space: nowrap;
}

h2 {
  font-size: 10.6pt;
  font-weight: 700;
  color: var(--ink);
  margin-top: 1.2mm;
  margin-bottom: 1mm;
  letter-spacing: -0.01em;
  display: flex;
  align-items: center;
  gap: 5px;
}
h2::before {
  content: "";
  display: inline-block;
  width: 2.5pt;
  height: 9.5pt;
  background: var(--teal);
  border-radius: 1px;
}
h3 {
  font-size: 9.2pt;
  font-weight: 700;
  color: var(--ink);
  margin-bottom: 0.8mm;
}
p {
  color: var(--ink-2);
  margin-bottom: 1.2mm;
}
ul, ol {
  padding-left: 4.5mm;
  color: var(--ink-2);
}
li {
  margin-bottom: 0.8mm;
}
li strong, p strong {
  color: var(--ink);
}

/* Grids & Cards */
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3.2mm;
}
.grid-3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 2.8mm;
}
.grid-4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2.4mm;
}
.card {
  background: var(--bg-warm);
  border: 0.75pt solid var(--rule);
  border-radius: 4px;
  padding: 2.6mm 3.2mm;
}
.card-white {
  background: #ffffff;
  border: 0.75pt solid var(--rule);
  border-radius: 4px;
  padding: 2.6mm 3.2mm;
}
.card-teal {
  background: var(--teal-soft);
  border: 0.75pt solid var(--teal-border);
  border-radius: 4px;
  padding: 2.6mm 3.2mm;
}
.card-amber {
  background: var(--amber-soft);
  border: 0.75pt solid var(--amber-border);
  border-radius: 4px;
  padding: 2.6mm 3.2mm;
}
.card-red {
  background: var(--red-soft);
  border: 0.75pt solid var(--red-border);
  border-radius: 4px;
  padding: 2.6mm 3.2mm;
}

.kpi-val {
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 13pt;
  font-weight: 800;
  color: var(--teal);
  line-height: 1.1;
}
.kpi-lbl {
  font-size: 7.4pt;
  color: var(--ink-muted);
  margin-top: 0.8mm;
}

/* Tables */
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 8.1pt;
  line-height: 1.34;
}
th {
  background: #1b222c;
  color: #ffffff;
  text-align: left;
  font-weight: 600;
  padding: 1.8mm 2.3mm;
  font-size: 7.7pt;
  letter-spacing: 0.02em;
}
td {
  padding: 1.65mm 2.3mm;
  border-bottom: 0.6pt solid var(--rule);
  vertical-align: top;
  color: var(--ink-2);
}
tr:nth-child(even) td {
  background: #fbfaf7;
}
td strong {
  color: var(--ink);
}

table.compact th {
  padding: 1.35mm 2mm;
}
table.compact td {
  padding: 1.25mm 2mm;
}

/* Badges */
.badge {
  display: inline-block;
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 6.8pt;
  font-weight: 700;
  padding: 0.5mm 1.7mm;
  border-radius: 2.5px;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  white-space: nowrap;
}
.b-teal { background: var(--teal-soft); color: var(--teal); border: 0.6pt solid var(--teal-border); }
.b-amber { background: var(--amber-soft); color: var(--amber); border: 0.6pt solid var(--amber-border); }
.b-red { background: var(--red-soft); color: var(--red); border: 0.6pt solid var(--red-border); }
.b-slate { background: var(--slate-soft); color: var(--ink-2); border: 0.6pt solid var(--rule-strong); }

/* Code & Quotes */
pre.code {
  background: #f4f6f8;
  border: 0.75pt solid #dbe1e6;
  border-left: 2.5pt solid var(--teal);
  border-radius: 3px;
  padding: 2.2mm 2.8mm;
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 7.15pt;
  line-height: 1.35;
  color: #1e293b;
  white-space: pre-wrap;
  word-break: break-word;
}
code.inline {
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 7.8pt;
  background: #f1f3f5;
  padding: 0.2mm 1.1mm;
  border-radius: 2px;
  color: #16181d;
}
.quote-box {
  background: var(--bg-warm);
  border: 0.75pt solid var(--rule-strong);
  border-left: 3pt solid var(--teal);
  padding: 2.4mm 3.2mm;
  font-family: 'Georgia', serif;
  font-style: italic;
  font-size: 8.7pt;
  color: var(--ink);
  border-radius: 3px;
}

/* Figures & Screenshots */
.figure {
  border: 0.75pt solid var(--rule-strong);
  border-radius: 4px;
  background: #ffffff;
  padding: 2mm;
  display: flex;
  flex-direction: column;
  gap: 1.4mm;
}
.figure img {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 2.5px;
  border: 0.5pt solid var(--rule);
  object-fit: contain;
}
.fig-cap {
  font-size: 7.4pt;
  color: var(--ink-muted);
  line-height: 1.3;
  text-align: center;
}
.fig-cap strong {
  color: var(--ink-2);
}

.diagram-box {
  border: 0.75pt solid var(--rule-strong);
  border-radius: 4px;
  background: var(--bg-warm);
  padding: 2.2mm 2.5mm;
}
.diagram-box svg {
  width: 100%;
  height: auto;
  display: block;
}

.callout {
  border-left: 2.8pt solid var(--teal);
  background: var(--teal-soft);
  padding: 2.1mm 3mm;
  border-radius: 0 3px 3px 0;
  font-size: 8.3pt;
  color: var(--ink-2);
}
.callout.warn {
  border-left-color: var(--amber);
  background: var(--amber-soft);
}
.callout.danger {
  border-left-color: var(--red);
  background: var(--red-soft);
}

/* Cover specific */
.cover-hero {
  background: linear-gradient(135deg, #faf8f4 0%, #eff7f6 100%);
  border: 0.9pt solid var(--rule-strong);
  border-top: 4pt solid var(--teal);
  border-radius: 5px;
  padding: 6mm 6.5mm;
}
.cover-pill-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 3.5mm;
}
.cover-title {
  font-size: 26pt;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--ink);
  line-height: 1.08;
}
.cover-sub {
  font-size: 12pt;
  font-weight: 600;
  color: var(--teal);
  margin-top: 1.5mm;
}
.cover-tagline {
  font-family: 'Georgia', serif;
  font-style: italic;
  font-size: 10.5pt;
  color: var(--ink-2);
  margin-top: 1.5mm;
}
.toc-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.3mm 5mm;
  font-size: 7.8pt;
}
.toc-row {
  display: flex;
  justify-content: space-between;
  border-bottom: 0.5pt dotted var(--rule-strong);
  padding: 0.7mm 0;
}
.toc-row a {
  color: var(--ink-2);
  font-weight: 500;
}
.toc-row span {
  font-family: 'JetBrains Mono', monospace;
  color: var(--teal);
  font-weight: 700;
  font-size: 7.4pt;
}
"""

def header(page_num: int, section_label: str) -> str:
    return (
        f'<div class="running-head">'
        f'<span><span class="brand">BriefReady</span> <span class="accent">&bull;</span> Intelligence Studio</span>'
        f'<span>{section_label} &bull; CodeAstra India 2026 (Round 2)</span>'
        f'</div>'
    )

def footer(page_num: int) -> str:
    return (
        f'<div class="running-foot">'
        f'<span>Team PC@27 &bull; Prajwal Chandak (USN: 1NH25CS532-T) &bull; NHCE Bengaluru</span>'
        f'<span class="mono">Page {page_num:02d} of 18</span>'
        f'</div>'
    )

def sec_head(kicker: str, title: str, tag: str) -> str:
    return (
        f'<div class="sec-header">'
        f'<div><div class="sec-kicker">{kicker}</div><div class="sec-title">{title}</div></div>'
        f'<div class="sec-tag">{tag}</div>'
        f'</div>'
    )

# Build Pages 1 to 18
pages = []

# ==================== PAGE 1: COVER PAGE ====================
pages.append(f"""
<section class="page" id="page-1">
  <div class="page-body" style="gap:3.6mm;">
    <div class="cover-hero">
      <div class="cover-pill-row">
        <span class="badge b-teal">CodeAstra India 2026 &bull; Official Implementation Report</span>
        <span class="badge b-slate">Round 2 — The Build &bull; December 2026</span>
      </div>
      <div style="display:grid; grid-template-columns: 1.45fr 0.75fr; gap:5mm; align-items:center;">
        <div>
          <div class="cover-title">BriefReady</div>
          <div class="cover-sub">Intelligence Studio &mdash; Scope Verification &amp; Clarification Engine</div>
          <div class="cover-tagline">&ldquo;Clarity before code.&rdquo;</div>
          <p style="margin-top:2.8mm; font-size:8.9pt; color:var(--ink-2); line-height:1.48;">
            A zero-login, pre-development requirement intelligence workbench that transforms vague client messages into
            verified, quote-locked project briefs. Built on an untrusted-extraction vs. deterministic-verification boundary,
            BriefReady separates client-confirmed scope from ambiguous wording, explicit exclusions, and unsettled decisions&mdash;preventing
            silent AI assumptions from entering deliverables.
          </p>
          <div style="margin-top:2.5mm; font-size:7.6pt; color:var(--ink-muted);">
            Original Round 1 Proposal: <strong>BriefReady &mdash; Scope Intelligence</strong> &bull;
            Event Track: <a href="https://wecodecoders.in/events/codeastra-india">wecodecoders.in/events/codeastra-india</a>
          </div>
        </div>
        <div class="card-white" style="padding:2.5mm; text-align:center;">
          <svg viewBox="0 0 210 155" xmlns="http://www.w3.org/2000/svg" aria-label="Evidence Intelligence Cover Graphic">
            <rect x="4" y="4" width="202" height="147" rx="6" fill="#faf8f4" stroke="#cbc6bc" stroke-width="1"/>
            <text x="14" y="20" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700" fill="#626976">EVIDENCE LOCK ARCHITECTURE</text>
            <rect x="14" y="28" width="182" height="24" rx="4" fill="#ffffff" stroke="#e2dfd7"/>
            <text x="22" y="43" font-family="Georgia, serif" font-style="italic" font-size="8.2" fill="#16181d">&ldquo;...online ordering... don't need accounts...&rdquo;</text>
            <path d="M105 52 L105 64" stroke="#0f766e" stroke-width="1.5"/>
            <rect x="20" y="64" width="170" height="22" rx="4" fill="#ecf7f5" stroke="#0f766e" stroke-width="1.2"/>
            <text x="105" y="78" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.0" font-weight="700" fill="#0f766e">GATES: SUBSTRING + SEMANTIC + NEGATION</text>
            <path d="M62 86 L42 102 M105 86 L105 102 M148 86 L168 102" stroke="#626976" stroke-width="1.1"/>
            <rect x="12" y="102" width="58" height="36" rx="4" fill="#ecf7f5" stroke="#99d9d0"/>
            <text x="41" y="116" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700" fill="#0f766e">CONFIRMED</text>
            <text x="41" y="128" text-anchor="middle" font-family="Inter, sans-serif" font-size="6.8" fill="#383e4a">@49..64 Lock</text>
            <rect x="76" y="102" width="58" height="36" rx="4" fill="#fef7ea" stroke="#f3d29b"/>
            <text x="105" y="116" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700" fill="#b45309">SCOPE LAB</text>
            <text x="105" y="128" text-anchor="middle" font-family="Inter, sans-serif" font-size="6.8" fill="#383e4a">A vs B Fork</text>
            <rect x="140" y="102" width="58" height="36" rx="4" fill="#fdf0ee" stroke="#f0b8b3"/>
            <text x="169" y="116" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700" fill="#b91c1c">EXCLUDED</text>
            <text x="169" y="128" text-anchor="middle" font-family="Inter, sans-serif" font-size="6.8" fill="#383e4a">Not Wanted</text>
          </svg>
        </div>
      </div>
    </div>

    <!-- Verified Participant Dossier -->
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2mm;">
        <h3 style="margin:0; font-family:'JetBrains Mono',monospace; font-size:7.8pt; color:var(--teal); text-transform:uppercase;">Team &amp; Participant Details (Verified Against Round 1 Submission)</h3>
        <span class="badge b-teal">Individual / Solo Participant</span>
      </div>
      <div class="grid-3" style="font-size:8.2pt; gap:2.2mm;">
        <div><strong>Team Name:</strong> PC@27<br><strong>Participant:</strong> Prajwal Chandak<br><strong>USN:</strong> <code class="inline">1NH25CS532-T</code></div>
        <div><strong>Year &amp; Section:</strong> Second Year, Section 3-D<br><strong>Department:</strong> Computer Science &amp; Engineering<br><strong>Email:</strong> <a href="mailto:prajwalchandak2007@gmail.com">prajwalchandak2007@gmail.com</a></div>
        <div><strong>Institution:</strong> New Horizon College of Engineering, Bengaluru<br><strong>Event:</strong> CodeAstra India 2026 &mdash; Round 2<br><strong>Submission Date:</strong> December 2026</div>
      </div>
    </div>

    <!-- Prominent Clickable Links + Verified QR Codes -->
    <div class="grid-2">
      <div class="card-white" style="display:flex; align-items:center; gap:3.5mm; border-color:var(--teal-border);">
        <div style="padding:1.2mm; border:0.6pt solid var(--rule); border-radius:4px; background:#fff;">
          {QR_LIVE_INLINE}
        </div>
        <div style="min-width:0;">
          <span class="badge b-teal" style="margin-bottom:1mm;">Live Deployed Application</span>
          <div style="font-size:8.8pt; font-weight:700; color:var(--ink);">Zero-Login Public Judge URL</div>
          <div style="font-size:7.35pt; margin-top:0.6mm;">
            <a href="https://briefready-beta-seven.vercel.app/">https://briefready-beta-seven.vercel.app/</a>
          </div>
          <div style="font-size:7.2pt; color:var(--ink-muted); margin-top:0.8mm;">
            Hosted on Vercel (React/Vite SPA + Node ESM <code class="inline">/api/extract</code> + Gemini)
          </div>
        </div>
      </div>
      <div class="card-white" style="display:flex; align-items:center; gap:3.5mm;">
        <div style="padding:1.2mm; border:0.6pt solid var(--rule); border-radius:4px; background:#fff;">
          {QR_GITHUB_INLINE}
        </div>
        <div style="min-width:0;">
          <span class="badge b-slate" style="margin-bottom:1mm;">Public Source Repository</span>
          <div style="font-size:8.8pt; font-weight:700; color:var(--ink);">Full Round 2 Codebase &amp; History</div>
          <div style="font-size:7.35pt; margin-top:0.6mm;">
            <a href="https://github.com/Prajwal-Chandak/Codeastra">https://github.com/Prajwal-Chandak/Codeastra</a>
          </div>
          <div style="font-size:7.2pt; color:var(--ink-muted); margin-top:0.8mm;">
            Verified commit history, engine, test suites, benchmarks &amp; docs
          </div>
        </div>
      </div>
    </div>

    <!-- Verified Round 2 Snapshot Strip -->
    <div class="grid-4">
      <div class="card"><div class="kpi-val">58 / 58</div><div class="kpi-lbl">Unit &amp; Regression Tests Passed</div></div>
      <div class="card"><div class="kpi-val">52 / 52</div><div class="kpi-lbl">Deterministic Benchmark Cases</div></div>
      <div class="card"><div class="kpi-val">11 / 11</div><div class="kpi-lbl">Break Me Adversarial Checks</div></div>
      <div class="card"><div class="kpi-val">2.60 ms</div><div class="kpi-lbl">Measured Offline Pipeline Mean</div></div>
    </div>

    <!-- Clickable Contents Map -->
    <div class="card-white" style="padding:2.5mm 3.5mm;">
      <div style="font-family:'JetBrains Mono',monospace; font-size:7.5pt; font-weight:700; color:var(--ink); text-transform:uppercase; margin-bottom:1.5mm;">Report Contents (Clickable Section Links &amp; PDF Bookmarks)</div>
      <div class="toc-grid">
        <div class="toc-row"><a href="#page-2">02. Executive Summary</a><span>p.02</span></div>
        <div class="toc-row"><a href="#page-11">11. Time Machine Lite &amp; Supporting Modules</a><span>p.11</span></div>
        <div class="toc-row"><a href="#page-3">03. Problem Statement &amp; Target Challenges</a><span>p.03</span></div>
        <div class="toc-row"><a href="#page-12">12. Intelligence Studio UI/UX Design</a><span>p.12</span></div>
        <div class="toc-row"><a href="#page-4">04. Evolution: Round 1 vs. Round 2</a><span>p.04</span></div>
        <div class="toc-row"><a href="#page-13">13. End-to-End Live Practical Case Study</a><span>p.13</span></div>
        <div class="toc-row"><a href="#page-5">05. Complete End-to-End Product Workflow</a><span>p.05</span></div>
        <div class="toc-row"><a href="#page-14">14. Algorithms, Efficiency &amp; Vercel Fix</a><span>p.14</span></div>
        <div class="toc-row"><a href="#page-6">06. Hybrid System Architecture &amp; Stack</a><span>p.06</span></div>
        <div class="toc-row"><a href="#page-15">15. Testing, Security &amp; Deployment</a><span>p.15</span></div>
        <div class="toc-row"><a href="#page-7">07. Innovation 1: Evidence-Locked Compiler</a><span>p.07</span></div>
        <div class="toc-row"><a href="#page-16">16. Completed Inventory &amp; Limitations</a><span>p.16</span></div>
        <div class="toc-row"><a href="#page-8">08. Innovation 2: Scope Collision Lab</a><span>p.08</span></div>
        <div class="toc-row"><a href="#page-17">17. Three Commitments for Round 3</a><span>p.17</span></div>
        <div class="toc-row"><a href="#page-9">09. Innovation 3: Clarification Engine &amp; Auction</a><span>p.09</span></div>
        <div class="toc-row"><a href="#page-18">18. Conclusion, Contributions &amp; Disclosures</a><span>p.18</span></div>
        <div class="toc-row"><a href="#page-10">10. Silent Assumptions &amp; DoD Compiler</a><span>p.10</span></div>
        <div class="toc-row"><a href="#page-1">01. Cover &amp; Verified Submission Dossier</a><span>p.01</span></div>
      </div>
    </div>
  </div>
  {footer(1)}
</section>
""")

# ==================== PAGE 2: EXECUTIVE SUMMARY ====================
pages.append(f"""
<section class="page" id="page-2">
  {header(2, "02. Executive Summary")}
  <div class="page-body">
    {sec_head("SECTION 02", "Executive Summary", "Round 2 Implementation Overview")}

    <p style="font-size:8.6pt; line-height:1.36;">
      In freelance software engineering, student builds, and small agency studios, projects rarely begin with a clean specification.
      Instead, clients write informal messages such as <em>&ldquo;Need a modern website with online ordering ready ASAP&rdquo;</em>.
      These messages express intent while leaving page scope, system workflows, content ownership, deadlines, and acceptance rules
      unsettled. When developers guess missing answers&mdash;or paste the message into an unconstrained AI chatbot that fabricates polished
      defaults&mdash;builders commit to unpriced work and divergent product expectations before code is written.
    </p>

    <p style="font-size:8.6pt; line-height:1.36;">
      <strong>BriefReady &mdash; Intelligence Studio</strong> (evolved from the Round 1 <em>Scope Intelligence</em> proposal) is a
      deployed, zero-login web application engineered to eliminate silent scoping assumptions. Rather than trusting generative text
      output, BriefReady treats raw AI extraction as untrusted candidate data and passes every claim through deterministic verification
      gates, verbatim character-offset matching, scope-alternative simulation, and graph-based clarification ranking.
    </p>

    <div class="diagram-box" style="padding:1.8mm 2.2mm;">
      <div style="font-family:'JetBrains Mono',monospace; font-size:7.1pt; font-weight:700; color:var(--ink-muted); margin-bottom:0.8mm;">FIG 2.1 &mdash; END-TO-END VALUE TRANSFORMATION PIPELINE</div>
      <svg viewBox="0 0 740 74" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="#0f766e"/>
          </marker>
        </defs>
        <rect x="4" y="6" width="128" height="58" rx="5" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="68" y="23" text-anchor="middle" font-size="8.4" font-weight="700" fill="#16181d">1. Unstructured Request</text>
        <text x="68" y="38" text-anchor="middle" font-size="7.3" fill="#626976">Chat / Email + PII Mask</text>
        <text x="68" y="51" text-anchor="middle" font-size="7.1" fill="#0f766e">90-term Vagueness Radar</text>
        <line x1="132" y1="35" x2="152" y2="35" stroke="#0f766e" stroke-width="1.4" marker-end="url(#arr)"/>

        <rect x="156" y="6" width="132" height="58" rx="5" fill="#ecf7f5" stroke="#0f766e"/>
        <text x="222" y="23" text-anchor="middle" font-size="8.4" font-weight="700" fill="#0f766e">2. Evidence Verification</text>
        <text x="222" y="38" text-anchor="middle" font-size="7.3" fill="#383e4a">Exact Offset &amp; Semantic</text>
        <text x="222" y="51" text-anchor="middle" font-size="7.1" fill="#383e4a">Negation + Quarantine Gates</text>
        <line x1="288" y1="35" x2="308" y2="35" stroke="#0f766e" stroke-width="1.4" marker-end="url(#arr)"/>

        <rect x="312" y="6" width="132" height="58" rx="5" fill="#fef7ea" stroke="#f3d29b"/>
        <text x="378" y="23" text-anchor="middle" font-size="8.4" font-weight="700" fill="#b45309">3. Scope Intelligence</text>
        <text x="378" y="38" text-anchor="middle" font-size="7.3" fill="#383e4a">A vs B Scope Collision Lab</text>
        <text x="378" y="51" text-anchor="middle" font-size="7.1" fill="#383e4a">+ Silent Assumption Detector</text>
        <line x1="444" y1="35" x2="464" y2="35" stroke="#0f766e" stroke-width="1.4" marker-end="url(#arr)"/>

        <rect x="468" y="6" width="128" height="58" rx="5" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="532" y="23" text-anchor="middle" font-size="8.4" font-weight="700" fill="#16181d">4. Clarification</text>
        <text x="532" y="38" text-anchor="middle" font-size="7.3" fill="#626976">DAG Marginal Ranker +</text>
        <text x="532" y="51" text-anchor="middle" font-size="7.1" fill="#0f766e">Assumption Auction &amp; Patch</text>
        <line x1="596" y1="35" x2="616" y2="35" stroke="#0f766e" stroke-width="1.4" marker-end="url(#arr)"/>

        <rect x="620" y="6" width="116" height="58" rx="5" fill="#16181d"/>
        <text x="678" y="23" text-anchor="middle" font-size="8.4" font-weight="700" fill="#ffffff">5. Build-Ready Brief</text>
        <text x="678" y="38" text-anchor="middle" font-size="7.3" fill="#cbd5e1">Confirmed + [TBC] + DoD</text>
        <text x="678" y="51" text-anchor="middle" font-size="7.1" fill="#5eead4">Checklist &amp; 3-Tone Copy</text>
      </svg>
    </div>

    <h2>Hybrid Architecture &amp; Epistemic Safeguards</h2>
    <div class="grid-2">
      <div class="card" style="padding:2mm 2.8mm;">
        <h3>Untrusted Single-Call AI Extraction</h3>
        <p style="font-size:8pt; margin-bottom:0;">
          Online mode calls Google Gemini (<code class="inline">gemini-3.5-flash-lite</code>, configurable via server env) through a
          stateless Vercel serverless function (<code class="inline">/api/extract</code>) at <code class="inline">temperature: 0</code> with
          a strict JSON <code class="inline">responseSchema</code>, 32 KB payload limit, 12-second total AbortController budget, and Zod validation.
          Credentials never enter client code.
        </p>
      </div>
      <div class="card" style="padding:2mm 2.8mm;">
        <h3>Deterministic Browser Verification &amp; Fallback</h3>
        <p style="font-size:8pt; margin-bottom:0;">
          All verification, edits, graph ranking, auctions, DoD compilation, and brief formatting execute locally in TypeScript without extra
          AI calls. Whenever Gemini is unconfigured, rate-limited, timed out, or schema-invalid, BriefReady seamlessly switches to its
          deterministic offline engine (<code class="inline">2.601 ms</code> measured average).
        </p>
      </div>
    </div>

    <h2>Concrete Round 2 Engineering Achievements</h2>
    <table class="compact" style="font-size:7.45pt; line-height:1.25;">
      <thead>
        <tr>
          <th style="width:24%;">Capability Pillar</th>
          <th style="width:52%;">Delivered &amp; Verified in Round 2 Build</th>
          <th style="width:24%;">Verification Evidence</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Flagship Innovation 1</strong><br>Evidence-Locked Compiler</td>
          <td>Implemented multi-gate verification (<code class="inline">gate.ts</code>): Zod validation, prompt-injection clause blocking, un-normalized <code class="inline">indexOf</code> offsets, domain-concept/numeric/action/actor checks, negation guard, edit evidence invalidation, and <code class="inline">compileBrief</code> invariants.</td>
          <td><span class="badge b-teal">Verified</span> Defect 1 &amp; 2 regression tests + live quarantine receipts</td>
        </tr>
        <tr>
          <td><strong>Flagship Innovation 2</strong><br>Parallel Scope Simulator</td>
          <td>Built <code class="inline">ScopeLabTab</code> and <code class="inline">CollisionPreviewWidget</code> with interactive Scenario A vs. B workflow cards, live UI previews (e.g., WhatsApp menu handoff vs. checkout gateway), and <code class="inline">assertNotHypothetical</code> compiler firewall.</td>
          <td><span class="badge b-teal">Verified</span> Interactive live demo on restaurant ordering case</td>
        </tr>
        <tr>
          <td><strong>Flagship Innovation 3</strong><br>Clarification Engine + Auction</td>
          <td>Implemented plain-TS adjacency-list DAG with 3-color DFS (<code class="inline">graph.ts</code>), greedy marginal-coverage ranker (<code class="inline">rank.ts</code>), dependency suppression, and <strong>Assumption Auction</strong> budget optimizer (<code class="inline">auction.ts</code>).</td>
          <td><span class="badge b-teal">Verified</span> Unit tests + live Budget 3 vs. Budget 2 QA</td>
        </tr>
        <tr>
          <td><strong>Studio Additions</strong><br>Assumptions, DoD, Timeline</td>
          <td>Added <strong>Silent Assumption Detector</strong> (6 rules), <strong>Definition-of-Done Compiler</strong> (Given–When–Then specs with untestability blocking), <strong>Scope Time Machine Lite</strong> (20 read-only snapshots), <strong>Delta-Patcher</strong>, and 3-region Studio UX.</td>
          <td><span class="badge b-teal">Verified</span> 58/58 Vitest + 52/52 benchmark + 11/11 Break Me</td>
        </tr>
        <tr>
          <td><strong>Deployment &amp; Security</strong></td>
          <td>Resolved Vercel Node ESM module resolution via standalone <code class="inline">esbuild</code> serverless bundle (<code class="inline">api/extract.js</code>), sanitized leaked credentials from <code class="inline">.env.example</code>, and verified live <code class="inline">Gemini + Gate</code> HTTP 200 execution.</td>
          <td><span class="badge b-teal">Verified</span> Live URL + Phase 3 security QA passed</td>
        </tr>
      </tbody>
    </table>

    <div class="callout warn">
      <strong>Evidence Integrity Statement:</strong> All metrics in this report derive strictly from executed test suites, benchmarks, repository inspection, and a live browser session on the deployed Vercel app. No external user surveys, client interviews, or commercial adoption statistics are fabricated or claimed.
    </div>
  </div>
  {footer(2)}
</section>
""")

# ==================== PAGE 3: PROBLEM STATEMENT AND CHALLENGES ====================
pages.append(f"""
<section class="page" id="page-3">
  {header(3, "03. Problem Statement & Challenges")}
  <div class="page-body">
    {sec_head("SECTION 03", "Problem Statement & Real-World Scoping Challenges", "BriefReady Track Alignment")}

    <p style="font-size:8.4pt; line-height:1.34;">
      The official CodeAstra <strong>BriefReady Project Brief Review</strong> problem statement defines a pervasive failure point across
      modern digital work: freelancers, indie developers, student builders, and small software agencies routinely receive project requests
      as brief, unstructured chat messages or emails rather than formal specifications. Pasting canonical prompts such as
      <em>&ldquo;Build a modern website quickly&rdquo;</em> leaves critical commercial and architectural parameters completely undefined.
    </p>

    <h2>Target Users &amp; Operational Realities</h2>
    <div class="grid-4" style="gap:2mm;">
      <div class="card" style="padding:1.8mm 2.3mm;">
        <h3>Solo Freelancers</h3>
        <p style="font-size:7.5pt; margin-bottom:0;">Handle sales, scoping, UI, and coding alone via WhatsApp/email. Guessing &ldquo;simple&rdquo; or &ldquo;ASAP&rdquo; erodes fixed-price margins.</p>
      </div>
      <div class="card" style="padding:1.8mm 2.3mm;">
        <h3>Small Agencies</h3>
        <p style="font-size:7.5pt; margin-bottom:0;">Account leads forward client messages to engineers for estimates; handoffs drop nuance and hide unconfirmed edge cases.</p>
      </div>
      <div class="card" style="padding:1.8mm 2.3mm;">
        <h3>Student / Indie Teams</h3>
        <p style="font-size:7.5pt; margin-bottom:0;">Build SME/startup MVPs alongside classes and face late scope creep when verbal assumptions go undocumented.</p>
      </div>
      <div class="card" style="padding:1.8mm 2.3mm;">
        <h3>Project Sponsors</h3>
        <p style="font-size:7.5pt; margin-bottom:0;">Non-technical owners feel overwhelmed by 15-field technical intake forms and respond better to simple A/B options.</p>
      </div>
    </div>

    <h2>Core Structural Failures &amp; Why Generic AI Chatbots Fail</h2>
    <div class="grid-2" style="gap:2.5mm;">
      <div class="card-white" style="padding:2mm 2.6mm;">
        <h3>Seven Pre-Development Failure Modes</h3>
        <ul style="font-size:7.6pt; line-height:1.28;">
          <li><strong>Ambiguous Requirements:</strong> &ldquo;Modern&rdquo;, &ldquo;fast&rdquo;, &ldquo;easy&rdquo; hide wide effort variance.</li>
          <li><strong>Missing Decisions:</strong> Page counts, hosting/content owners, and gateways omitted.</li>
          <li><strong>Conflicting Expectations:</strong> One-page simplicity requested alongside multi-role portals.</li>
          <li><strong>Unauthorised Assumptions:</strong> Builders silently infer logins or admin panels.</li>
          <li><strong>Repeated Communication:</strong> Scattered pings annoy busy clients and stall kickoff.</li>
          <li><strong>Scope Creep:</strong> Unbounded &ldquo;etc.&rdquo; or wishes slip into required MVP work.</li>
          <li><strong>Unclear Acceptance:</strong> No shared Definition of Done governs final sign-off.</li>
        </ul>
      </div>
      <div class="card-red" style="padding:2mm 2.6mm;">
        <h3>Why Ordinary LLM Summarisation Makes It Worse</h3>
        <p style="font-size:7.6pt; line-height:1.3;">
          General-purpose chatbots are reward-trained to sound helpful and complete. Given <em>&ldquo;Build a modern website quickly&rdquo;</em>,
          an unguarded chatbot routinely invents concrete specifications&mdash;such as <em>&ldquo;5 responsive pages, Tailwind UI, contact form, 2-week delivery, client-supplied copy&rdquo;</em>&mdash;presenting
          hallucinated guesses inside confident prose.
        </p>
        <p style="font-size:7.6pt; line-height:1.3; margin-top:1mm; margin-bottom:0;">
          If a developer copies that brief, both sides lock into conflicting expectations. BriefReady enforces
          <strong>epistemic restraint</strong>: confirmed claims require verbatim grounding, while gaps remain isolated.
        </p>
      </div>
    </div>

    <h2>Five-State Classification Taxonomy (Illustrative Restaurant Request)</h2>
    <div class="quote-box" style="padding:1.4mm 2.4mm; font-size:7.8pt;">
      Example Client Input: &ldquo;We need a modern website for our restaurant with online ordering. Customers should be able to view our menu and place orders easily. We don&rsquo;t need customer accounts. Ready ASAP.&rdquo;
    </div>

    <table class="compact" style="font-size:7.35pt; line-height:1.22;">
      <thead>
        <tr>
          <th style="width:17%;">Classification State</th>
          <th style="width:26%;">Example Phrase / Gap</th>
          <th style="width:32%;">Epistemic Meaning in BriefReady</th>
          <th style="width:25%;">Compiler &amp; Brief Action</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><span class="badge b-teal">Confirmed</span></td>
          <td><code class="inline">&ldquo;online ordering&rdquo;</code></td>
          <td>Explicit requirement verified verbatim with character offsets and matching semantic concepts.</td>
          <td>Enters <strong>Confirmed Scope</strong> &amp; Deliverables Checklist.</td>
        </tr>
        <tr>
          <td><span class="badge b-amber">Unclear</span></td>
          <td><code class="inline">&ldquo;modern&rdquo;</code> / <code class="inline">&ldquo;ASAP&rdquo;</code></td>
          <td>Present in text, but subjective aesthetic or relative timing without measurable boundaries.</td>
          <td>Locked as <code class="inline">[To be confirmed]</code>; triggers prioritized question.</td>
        </tr>
        <tr>
          <td><span class="badge b-red">Missing</span></td>
          <td>Page count / Definition of Done</td>
          <td>Essential architectural or handover decision completely omitted by the client message.</td>
          <td>Never fabricated; explicitly listed under Missing Decisions.</td>
        </tr>
        <tr>
          <td><span class="badge b-slate">Excluded</span></td>
          <td><code class="inline">&ldquo;We don&rsquo;t need customer accounts.&rdquo;</code></td>
          <td>Explicit negative polarity verified by negation guard (<code class="inline">polarity: &quot;excluded&quot;</code>).</td>
          <td>Logged under <strong>Confirmed Exclusions (Out of Scope)</strong>; suppresses account assumptions.</td>
        </tr>
        <tr>
          <td><span class="badge b-amber">Hypothetical</span></td>
          <td>WhatsApp handoff vs. Cart + Admin</td>
          <td>Possible architectural interpretations surfaced by Scope Collision Lab for client choice.</td>
          <td>Isolated by <code class="inline">assertNotHypothetical()</code>; never enters brief automatically.</td>
        </tr>
      </tbody>
    </table>

    <div class="callout">
      <strong>Core Challenge Outcome:</strong> Rather than guessing answers to look smart, BriefReady separates verifiable facts from open decisions and equips users with the shortest high-leverage path to settle ambiguity before coding starts.
    </div>
  </div>
  {footer(3)}
</section>
""")

# ==================== PAGE 4: ROUND 1 VS ROUND 2 ====================
pages.append(f"""
<section class="page" id="page-4">
  {header(4, "04. Round 1 vs. Round 2 Evolution")}
  <div class="page-body">
    {sec_head("SECTION 04", "Evolution: Round 1 Proposal vs. Round 2 Build", "From Scope Intelligence to Intelligence Studio")}

    <p>
      BriefReady began in Round 1 as <strong>Scope Intelligence</strong>&mdash;a proposed split-screen Redline Desk blueprint centered on three
      pre-registered innovations. During Round 2, all three flagship innovations were built, hardened with adversarial regression fixes,
      and elevated into <strong>BriefReady &mdash; Intelligence Studio</strong>: a full 3-region studio workbench with five new verification and
      planning layers, dual themes, and production Vercel deployment.
    </p>

    <h2>Proposal-to-Build Traceability Matrix</h2>
    <table class="compact" style="font-size:7.65pt; line-height:1.28;">
      <thead>
        <tr>
          <th style="width:17%;">Dimension</th>
          <th style="width:23%;">Round 1 Proposal</th>
          <th style="width:27%;">Actual Round 2 Build</th>
          <th style="width:18%;">Reason for Evolution</th>
          <th style="width:15%;">Future Work (R3)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Innovation 1</strong><br>Evidence Compiler</td>
          <td>Verbatim <code class="inline">source_quote</code> offset matching + negation &amp; modality checks + X-ray highlights.</td>
          <td>Implemented in <code class="inline">gate.ts</code> + <code class="inline">compile.ts</code> with Defect 1 &amp; 2 semantic/edit locks, contradiction check, gate receipts &amp; <strong>Contextual Inspector</strong>.</td>
          <td>Substring match alone allowed valid-quote semantic swaps and stale edited confirmations.</td>
          <td>Clause-level NLI &amp; SHA-256 Proof-Carrying Manifest.</td>
        </tr>
        <tr>
          <td><strong>Innovation 2</strong><br>Scope Simulator</td>
          <td>Static Scenario A vs. B comparison text cards for ambiguous phrases.</td>
          <td>Built <strong>Scope Collision Lab</strong> with animated SVG branch, interactive React previews (WhatsApp menu vs. checkout gateway), and A/B/Other/Not Sure buttons.</td>
          <td>Interactive previews help non-technical clients grasp workflow complexity immediately.</td>
          <td>Branch-linked downstream effort &amp; blast-radius diffing.</td>
        </tr>
        <tr>
          <td><strong>Innovation 3</strong><br>Clarification Engine</td>
          <td>Dependency DAG + greedy weighted ranker (<code class="inline">P0/P1/P2</code>) using Graphology library.</td>
          <td>Zero-dependency TS adjacency-list DAG + 3-color DFS + greedy marginal-coverage ranker + <strong>Assumption Auction</strong> budget picker.</td>
          <td>Graphology proved unnecessary overhead; TS <code class="inline">Map</code> adjacency lists stayed minimal &amp; testable.</td>
          <td>Counterfactual rollout optimizer &amp; dynamic follow-up batches.</td>
        </tr>
        <tr>
          <td><strong>New Studio Layers</strong><br>(Added in R2)</td>
          <td>Not in Round 1 plan.</td>
          <td><strong>Silent Assumption Detector</strong>, <strong>Definition-of-Done Compiler</strong> (Given–When–Then), <strong>Scope Time Machine Lite</strong>, <strong>Break Me Lab (11 attacks)</strong>.</td>
          <td>Judges &amp; real triage need unstated-risk detection, testable criteria, and snapshot safety.</td>
          <td>Interactive diff &amp; change impact engine across snapshots.</td>
        </tr>
        <tr>
          <td><strong>UI Architecture</strong></td>
          <td>2-pane Redline Desk + 4 tabs (Evidence, Scope, Clarify, Brief).</td>
          <td><strong>3-Region Intelligence Studio</strong>: Nav Rail + Immutable Source Panel + 7-stage Workspace + Right Inspector + Command Palette (<code class="inline">Ctrl+K</code>) + Dark/Light themes.</td>
          <td>Separating Source, Active Workspace, and Audit Inspector scales cleanly without clutter.</td>
          <td>Optional export connectors post-hackathon.</td>
        </tr>
        <tr>
          <td><strong>Backend &amp; Persistence</strong></td>
          <td>Express server + Gemini/Groq failover + IndexedDB optional storage.</td>
          <td>Stateless Vercel Node ESM function (<code class="inline">api/extract.js</code> bundled from <code class="inline">src/server/extract.ts</code>) + Gemini <code class="inline">v1beta</code> + Zod-validated <code class="inline">localStorage</code>.</td>
          <td>Vercel serverless eliminates Express hosting overhead; <code class="inline">localStorage</code> suffices for 20 snapshots.</td>
          <td>Optional server-side signed manifest verification.</td>
        </tr>
      </tbody>
    </table>

    <h2>How the New Round 2 Modules Complement the Original Blueprint</h2>
    <div class="grid-3">
      <div class="card">
        <h3>Assumption Auction</h3>
        <p style="font-size:8pt;">Lets builders cap follow-ups (budget 1–20), dynamically computing weighted uncertainty coverage and highlighting uncovered critical decisions.</p>
      </div>
      <div class="card">
        <h3>Silent Assumption Detector</h3>
        <p style="font-size:8pt;">Surfaces unstated risks (accounts, payments, staff admin, notifications, inventory, delivery) without contradicting explicit exclusions.</p>
      </div>
      <div class="card">
        <h3>DoD &amp; Time Machine Lite</h3>
        <p style="font-size:8pt;">Generates requirement-linked Given–When–Then acceptance specs and preserves up to 20 read-only workspace snapshots across edits.</p>
      </div>
    </div>

    <div class="callout">
      <strong>Architectural Simplifications Documented Honestly:</strong> Groq fallback, Graphology, Express server, and IndexedDB from early Round 1 notes were intentionally replaced by deterministic local TypeScript fallback (<code class="inline">extractFallback</code>), plain adjacency lists, Vercel Web Handler (<code class="inline">api/extract.js</code>), and Zod-validated <code class="inline">localStorage</code> to eliminate external dependencies and runtime fragility.
    </div>
  </div>
  {footer(4)}
</section>
""")

# ==================== PAGE 5: COMPLETE PRODUCT WORKFLOW ====================
pages.append(f"""
<section class="page" id="page-5">
  {header(5, "05. Complete Product Workflow")}
  <div class="page-body">
    {sec_head("SECTION 05", "Complete End-to-End Product Workflow", "Online Hybrid Path, Offline Fallback & Human Gates")}

    <p>
      BriefReady executes a single cohesive pipeline (<code class="inline">src/engine/pipeline.ts</code> + interactive state transitions in <code class="inline">src/App.tsx</code>)
      from raw client message intake to compiled brief export. Every stage enforces a clear separation between automated proposals and human-approved commitments.
    </p>

    <div class="diagram-box" style="padding:2.8mm;">
      <div style="font-family:'JetBrains Mono',monospace; font-size:7.3pt; font-weight:700; color:var(--ink-muted); margin-bottom:1.5mm;">FIG 5.1 &mdash; COMPLETE WORKFLOW DIAGRAM (ONLINE HYBRID PATH, FALLBACK BRANCH &amp; HUMAN LOCKS)</div>
      <svg viewBox="0 0 740 278" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="a2" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#0f766e"/></marker>
          <marker id="aRed" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#b91c1c"/></marker>
          <marker id="aAmb" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#b45309"/></marker>
        </defs>

        <!-- Row 1: Intake -> Gemini -> Fallback/Zod -->
        <rect x="8" y="12" width="134" height="58" rx="4" fill="#ffffff" stroke="#16181d" stroke-width="1.1"/>
        <text x="75" y="29" text-anchor="middle" font-size="8.4" font-weight="700" fill="#16181d">1. Request Intake</text>
        <text x="75" y="43" text-anchor="middle" font-size="7.1" fill="#383e4a">Max 8,000 chars &bull; 90-term</text>
        <text x="75" y="55" text-anchor="middle" font-size="7.1" fill="#0f766e">Vagueness Radar + PII Mask</text>
        <line x1="142" y1="41" x2="168" y2="41" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="172" y="12" width="150" height="58" rx="4" fill="#ecf7f5" stroke="#0f766e"/>
        <text x="247" y="29" text-anchor="middle" font-size="8.4" font-weight="700" fill="#0f766e">2. /api/extract (Gemini)</text>
        <text x="247" y="43" text-anchor="middle" font-size="7.1" fill="#383e4a">v1beta JSON schema &bull; Temp 0</text>
        <text x="247" y="55" text-anchor="middle" font-size="7.1" fill="#383e4a">12s timeout + max 1 repair</text>
        <line x1="322" y1="41" x2="348" y2="41" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="352" y="12" width="144" height="58" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="424" y="29" text-anchor="middle" font-size="8.4" font-weight="700" fill="#16181d">3. Zod Schema Check</text>
        <text x="424" y="43" text-anchor="middle" font-size="7.1" fill="#383e4a">LlmExtractionSchema strict</text>
        <text x="424" y="55" text-anchor="middle" font-size="7.1" fill="#383e4a">Bounded records &le; 25</text>

        <!-- Offline Fallback Branch -->
        <path d="M247 70 L247 94 L530 94" fill="none" stroke="#b91c1c" stroke-width="1.2" stroke-dasharray="3,2"/>
        <path d="M424 70 L424 94" fill="none" stroke="#b91c1c" stroke-width="1.2" stroke-dasharray="3,2"/>
        <line x1="530" y1="94" x2="530" y2="73" stroke="#b91c1c" stroke-width="1.2" marker-end="url(#aRed)"/>
        <rect x="526" y="12" width="204" height="58" rx="4" fill="#fdf0ee" stroke="#f0b8b3"/>
        <text x="628" y="28" text-anchor="middle" font-size="8.3" font-weight="700" fill="#b91c1c">Offline Fallback Engine</text>
        <text x="628" y="42" text-anchor="middle" font-size="7.1" fill="#383e4a">Triggers on: no_api_key, 429, timeout,</text>
        <text x="628" y="54" text-anchor="middle" font-size="7.1" fill="#383e4a">schema_invalid, or Local-Only click</text>

        <!-- Down to Row 2: Gates -> Classification -> Intelligence -->
        <line x1="424" y1="70" x2="424" y2="112" stroke="#0f766e" stroke-width="1.3"/>
        <line x1="628" y1="70" x2="628" y2="112" stroke="#b91c1c" stroke-width="1.1"/>
        <line x1="628" y1="112" x2="90" y2="112" stroke="#0f766e" stroke-width="1.2"/>
        <line x1="90" y1="112" x2="90" y2="122" stroke="#0f766e" stroke-width="1.2" marker-end="url(#a2)"/>

        <rect x="8" y="126" width="166" height="60" rx="4" fill="#ecf7f5" stroke="#0f766e" stroke-width="1.2"/>
        <text x="91" y="143" text-anchor="middle" font-size="8.4" font-weight="700" fill="#0f766e">4. Evidence &amp; Semantic Gates</text>
        <text x="91" y="156" text-anchor="middle" font-size="7.1" fill="#383e4a">Gate 0–2: Injection, indexOf offsets,</text>
        <text x="91" y="168" text-anchor="middle" font-size="7.1" fill="#383e4a">Entity/Action/Num/Neg/Contradiction</text>
        <text x="91" y="180" text-anchor="middle" font-size="6.9" fill="#0f766e">PII tokens restored locally in browser</text>
        <line x1="174" y1="156" x2="196" y2="156" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="200" y="126" width="164" height="60" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="282" y="143" text-anchor="middle" font-size="8.4" font-weight="700" fill="#16181d">5. Classification &amp; Quarantine</text>
        <text x="282" y="156" text-anchor="middle" font-size="7.1" fill="#0f766e">Confirmed &bull; Excluded (Out of Scope)</text>
        <text x="282" y="168" text-anchor="middle" font-size="7.1" fill="#b45309">Unclear [TBC] &bull; Missing Decisions</text>
        <text x="282" y="180" text-anchor="middle" font-size="7.1" fill="#b91c1c">Quarantined Claims &rarr; Gate Receipt</text>
        <line x1="364" y1="156" x2="386" y2="156" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="390" y="126" width="166" height="60" rx="4" fill="#fef7ea" stroke="#f3d29b"/>
        <text x="473" y="143" text-anchor="middle" font-size="8.4" font-weight="700" fill="#b45309">6. Ambiguity &amp; Scope Engines</text>
        <text x="473" y="156" text-anchor="middle" font-size="7.1" fill="#383e4a">Silent Assumption Detector (6 rules)</text>
        <text x="473" y="168" text-anchor="middle" font-size="7.1" fill="#383e4a">Scope Collision Lab (Option A vs B)</text>
        <text x="473" y="180" text-anchor="middle" font-size="7.1" fill="#383e4a">6-Axis Heuristic Readiness Calc</text>
        <line x1="556" y1="156" x2="578" y2="156" stroke="#b45309" stroke-width="1.3" marker-end="url(#aAmb)"/>

        <rect x="582" y="126" width="148" height="60" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="656" y="143" text-anchor="middle" font-size="8.4" font-weight="700" fill="#16181d">7. DAG Ranker &amp; Auction</text>
        <text x="656" y="156" text-anchor="middle" font-size="7.1" fill="#383e4a">Suppress child Qs &bull; Marginal Gain</text>
        <text x="656" y="168" text-anchor="middle" font-size="7.1" fill="#383e4a">Select top-k within question budget</text>
        <text x="656" y="180" text-anchor="middle" font-size="7.1" fill="#0f766e">3-Tone Client Questions Export</text>

        <!-- Row 3: Human Review -> DoD -> Brief -> Export -->
        <line x1="656" y1="186" x2="656" y2="205" stroke="#0f766e" stroke-width="1.3"/>
        <line x1="656" y1="205" x2="105" y2="205" stroke="#0f766e" stroke-width="1.2"/>
        <line x1="105" y1="205" x2="105" y2="213" stroke="#0f766e" stroke-width="1.2" marker-end="url(#a2)"/>

        <rect x="8" y="216" width="194" height="54" rx="4" fill="#fef7ea" stroke="#b45309" stroke-width="1.1"/>
        <text x="105" y="232" text-anchor="middle" font-size="8.3" font-weight="700" fill="#b45309">8. Human Review &amp; Delta-Patch</text>
        <text x="105" y="245" text-anchor="middle" font-size="7.1" fill="#383e4a">Confirm / Edit (invalidates quote!) / Hold</text>
        <text x="105" y="257" text-anchor="middle" font-size="7.1" fill="#383e4a">Client Reply: Propose &rarr; Approve / Reject</text>
        <line x1="202" y1="243" x2="226" y2="243" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="230" y="216" width="156" height="54" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="308" y="232" text-anchor="middle" font-size="8.3" font-weight="700" fill="#16181d">9. Acceptance (DoD)</text>
        <text x="308" y="245" text-anchor="middle" font-size="7.1" fill="#383e4a">Given&ndash;When&ndash;Then per record</text>
        <text x="308" y="257" text-anchor="middle" font-size="7.1" fill="#383e4a">Approve / Edit / Reject &bull; Flag Stale</text>
        <line x1="386" y1="243" x2="410" y2="243" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="414" y="216" width="160" height="54" rx="4" fill="#ecf7f5" stroke="#0f766e"/>
        <text x="494" y="232" text-anchor="middle" font-size="8.3" font-weight="700" fill="#0f766e">10. Brief Compiler</text>
        <text x="494" y="245" text-anchor="middle" font-size="7.1" fill="#383e4a">Re-verifies eligibility invariants</text>
        <text x="494" y="257" text-anchor="middle" font-size="7.1" fill="#383e4a">Confirmed + Exclusions + [TBC]</text>
        <line x1="574" y1="243" x2="598" y2="243" stroke="#0f766e" stroke-width="1.3" marker-end="url(#a2)"/>

        <rect x="602" y="216" width="128" height="54" rx="4" fill="#16181d"/>
        <text x="666" y="232" text-anchor="middle" font-size="8.3" font-weight="700" fill="#ffffff">11. Copy &amp; Export</text>
        <text x="666" y="245" text-anchor="middle" font-size="7.1" fill="#cbd5e1">Copy Brief / Checklist / All</text>
        <text x="666" y="257" text-anchor="middle" font-size="7.1" fill="#5eead4">.md &bull; .txt &bull; Print-to-PDF</text>
      </svg>
    </div>

    <h2>Graceful AI Failure Recovery &amp; Human Checkpoints</h2>
    <div class="grid-2">
      <div class="card">
        <h3>When Gemini Is Unavailable or Produces Bad Output</h3>
        <p style="font-size:8.2pt;">
          The <code class="inline">/api/extract</code> handler never propagates raw upstream errors or stalls the user:
          if <code class="inline">GEMINI_API_KEY</code> is absent (<code class="inline">no_api_key</code>), upstream returns non-200 (<code class="inline">upstream_unavailable</code>),
          the 12s budget expires (<code class="inline">timeout_or_network</code>), or 1 automated repair fails <code class="inline">LlmExtractionSchema</code> (<code class="inline">schema_invalid</code>),
          it returns <code class="inline">HTTP 200 {{ fallback: true, reason }}</code>. The client invokes <code class="inline">extractFallback(originalText)</code>
          plus the full deterministic gate, graph, simulator, and DoD pipeline locally.
        </p>
      </div>
      <div class="card">
        <h3>Mandatory Human Review &amp; Confirmation Points</h3>
        <p style="font-size:7.8pt;">
          Automated extraction never auto-finalizes edited scope. Calling <code class="inline">editRecord()</code>
          clears <code class="inline">verified</code>, sets <code class="inline">stale_evidence: true</code>, and resets status to <code class="inline">unclear</code>. Clicking <strong>Confirm</strong> on
          edited or builder-proposed items marks <code class="inline">Builder-Approved [Awaiting Client]</code>. Reply patches require <strong>Approve</strong> / <strong>Reject</strong>, and acceptance specs enter final briefs only when approved.
        </p>
      </div>
    </div>

    <div class="callout">
      <strong>Tri-Output Guarantee (Zero Extra LLM Calls):</strong> Once extraction completes (online or offline), editing claims, running Scope Collision Lab, reprioritizing the Clarification DAG, approving DoD specs, and exporting Brief/Checklist/Questions all execute deterministically in browser TypeScript.
    </div>
  </div>
  {footer(5)}
</section>
""")

# ==================== PAGE 6: TECHNICAL ARCHITECTURE ====================
pages.append(f"""
<section class="page" id="page-6">
  {header(6, "06. Technical Architecture & Stack")}
  <div class="page-body">
    {sec_head("SECTION 06", "Technical Architecture & Deployment Stack", "Untrusted Extraction vs. Deterministic Core")}

    <p>
      BriefReady splits responsibilities cleanly between a stateless server-side AI proxy and an interactive browser sandbox housing all
      verification, simulation, dependency graph math, and brief compilation. This architecture protects API credentials while guaranteeing
      zero extra AI calls during editing, inspection, or export.
    </p>

    <div class="diagram-box" style="padding:2.5mm;">
      <div style="font-family:'JetBrains Mono',monospace; font-size:7.3pt; font-weight:700; color:var(--ink-muted); margin-bottom:1.4mm;">FIG 6.1 &mdash; CODE-VERIFIED HYBRID SYSTEM ARCHITECTURE</div>
      <svg viewBox="0 0 740 230" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="aTeal" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#0f766e"/></marker>
        </defs>
        <!-- Browser Sandbox -->
        <rect x="6" y="8" width="474" height="214" rx="6" fill="#ffffff" stroke="#16181d" stroke-width="1.2"/>
        <text x="16" y="23" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#16181d">CLIENT BROWSER SANDBOX (React 18 + TypeScript + Vite 6 + Tailwind CSS + Lucide)</text>

        <rect x="16" y="32" width="144" height="84" rx="4" fill="#faf8f4" stroke="#cbc6bc"/>
        <text x="88" y="47" text-anchor="middle" font-size="8" font-weight="700" fill="#16181d">Studio UI Layer</text>
        <text x="24" y="61" font-size="7" fill="#383e4a">&bull; Screen0Intake (Radar, PII)</text>
        <text x="24" y="73" font-size="7" fill="#383e4a">&bull; PaperDocumentPane (X-Ray)</text>
        <text x="24" y="85" font-size="7" fill="#383e4a">&bull; 7 Studio Tabs + Inspector</text>
        <text x="24" y="97" font-size="7" fill="#383e4a">&bull; CommandPalette (Ctrl+K)</text>
        <text x="24" y="109" font-size="7" fill="#0f766e">&bull; Obsidian Dark / Warm Light</text>

        <rect x="170" y="32" width="146" height="84" rx="4" fill="#ecf7f5" stroke="#0f766e"/>
        <text x="243" y="47" text-anchor="middle" font-size="8" font-weight="700" fill="#0f766e">Deterministic Engines</text>
        <text x="178" y="61" font-size="7" fill="#383e4a">&bull; gate.ts (Gates 0–4 + Edits)</text>
        <text x="178" y="73" font-size="7" fill="#383e4a">&bull; radar.ts (90 vague phrases)</text>
        <text x="178" y="85" font-size="7" fill="#383e4a">&bull; fallback.ts (Offline parser)</text>
        <text x="178" y="97" font-size="7" fill="#383e4a">&bull; compile.ts &amp; dod.ts</text>
        <text x="178" y="109" font-size="7" fill="#383e4a">&bull; patch.ts &amp; breakme.ts (11)</text>

        <rect x="326" y="32" width="144" height="84" rx="4" fill="#fef7ea" stroke="#f3d29b"/>
        <text x="398" y="47" text-anchor="middle" font-size="8" font-weight="700" fill="#b45309">Graph &amp; Simulation</text>
        <text x="334" y="61" font-size="7" fill="#383e4a">&bull; graph.ts (TS DAG + 3-DFS)</text>
        <text x="334" y="73" font-size="7" fill="#383e4a">&bull; rank.ts (Greedy marginal)</text>
        <text x="334" y="85" font-size="7" fill="#383e4a">&bull; auction.ts (Budget select)</text>
        <text x="334" y="97" font-size="7" fill="#383e4a">&bull; assumptions.ts (6 rules)</text>
        <text x="334" y="109" font-size="7" fill="#383e4a">&bull; simulator.ts &amp; readiness.ts</text>

        <rect x="16" y="126" width="222" height="84" rx="4" fill="#f5f7f8" stroke="#cbd5e1"/>
        <text x="127" y="141" text-anchor="middle" font-size="8" font-weight="700" fill="#16181d">Privacy &amp; Client Persistence</text>
        <text x="24" y="156" font-size="7" fill="#383e4a">&bull; pii.ts: [EMAIL_n], [PHONE_n], [AMOUNT_n] scrub &amp; restore</text>
        <text x="24" y="169" font-size="7" fill="#383e4a">&bull; schema.ts: WorkspaceSnapshotSchema v2 (Zod validated)</text>
        <text x="24" y="182" font-size="7" fill="#383e4a">&bull; Opt-in localStorage (briefready_workspace_v2) + Wipe</text>
        <text x="24" y="195" font-size="7" fill="#383e4a">&bull; timeline.ts: Bounded read-only history (max 20 snapshots)</text>

        <rect x="248" y="126" width="222" height="84" rx="4" fill="#f5f7f8" stroke="#cbd5e1"/>
        <text x="359" y="141" text-anchor="middle" font-size="8" font-weight="700" fill="#16181d">QA, Build &amp; Verification Tooling</text>
        <text x="256" y="156" font-size="7" fill="#383e4a">&bull; Vitest: 58/58 unit, API &amp; regression tests</text>
        <text x="256" y="169" font-size="7" fill="#383e4a">&bull; Benchmark: 52/52 cases (scripts/run-benchmark.ts)</text>
        <text x="256" y="182" font-size="7" fill="#383e4a">&bull; Security/Hostile QA: scripts/phase3-qa.ts</text>
        <text x="256" y="195" font-size="7" fill="#383e4a">&bull; esbuild API bundler: scripts/build-api.mjs &rarr; api/extract.js</text>

        <!-- Arrows to Server -->
        <line x1="480" y1="80" x2="508" y2="80" stroke="#0f766e" stroke-width="1.6" marker-end="url(#aTeal)"/>
        <text x="494" y="72" text-anchor="middle" font-size="6.5" font-weight="700" fill="#0f766e">POST</text>

        <!-- Vercel Serverless Backend -->
        <rect x="512" y="8" width="222" height="122" rx="6" fill="#16181d"/>
        <text x="623" y="25" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700" fill="#5eead4">VERCEL SERVERLESS BACKEND</text>
        <text x="623" y="38" text-anchor="middle" font-size="7" fill="#cbd5e1">Node 20+ ESM (/api/extract.js)</text>
        <rect x="522" y="46" width="202" height="74" rx="4" fill="#21262e" stroke="#334155"/>
        <text x="530" y="60" font-size="7" fill="#f8fafc">&bull; Built from src/server/extract.ts</text>
        <text x="530" y="72" font-size="7" fill="#f8fafc">&bull; Server-only process.env.GEMINI_API_KEY</text>
        <text x="530" y="84" font-size="7" fill="#f8fafc">&bull; Rate limit: 30 req/min/IP (1,000 map cap)</text>
        <text x="530" y="96" font-size="7" fill="#f8fafc">&bull; 32 KB cap &bull; 9.5s primary / 12s total</text>
        <text x="530" y="108" font-size="7" fill="#5eead4">&bull; Dev parity: vite.config.ts proxy</text>

        <line x1="623" y1="130" x2="623" y2="152" stroke="#0f766e" stroke-width="1.5" marker-end="url(#aTeal)"/>

        <!-- Gemini Service -->
        <rect x="512" y="156" width="222" height="66" rx="6" fill="#ecf7f5" stroke="#0f766e" stroke-width="1.1"/>
        <text x="623" y="172" text-anchor="middle" font-size="8" font-weight="700" fill="#0f766e">Google Gemini v1beta API</text>
        <text x="623" y="186" text-anchor="middle" font-size="7.3" fill="#16181d">Model: <tspan font-family="JetBrains Mono, monospace" font-weight="700">gemini-3.5-flash-lite</tspan></text>
        <text x="623" y="199" text-anchor="middle" font-size="7" fill="#383e4a">responseMimeType: application/json</text>
        <text x="623" y="211" text-anchor="middle" font-size="7" fill="#383e4a">temperature: 0 &bull; XML &lt;client_request&gt; guard</text>
      </svg>
    </div>

    <h2>Server Execution vs. Browser Execution Boundary</h2>
    <table>
      <thead>
        <tr>
          <th style="width:24%;">Execution Environment</th>
          <th style="width:44%;">Active Operations &amp; Safeguards</th>
          <th style="width:32%;">Architectural Justification</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Vercel Node.js Backend</strong><br><code class="inline">api/extract.js</code><br><code class="inline">vite.config.ts</code> (local dev)</td>
          <td>Reads <code class="inline">GEMINI_API_KEY</code> and <code class="inline">GEMINI_MODEL</code> (<code class="inline">gemini-3.5-flash-lite</code> default, normalizes <code class="inline">models/</code> prefix) strictly from server env; validates 32 KB body + <code class="inline">ExtractApiInputSchema</code>; calls Gemini once (+ max 1 JSON repair inside 12s); validates <code class="inline">LlmExtractionSchema</code>.</td>
          <td>Prevents API key leakage into browser bundles (<code class="inline">VITE_*</code> forbidden); keeps secrets out of client network inspection.</td>
        </tr>
        <tr>
          <td><strong>Browser Client Engine</strong><br><code class="inline">src/engine/*.ts</code></td>
          <td>PII redaction/restoration, 90-term Vagueness Radar, Gates 0–4, semantic &amp; contradiction validation, offline fallback, Scope Lab, TS DAG + 3-color DFS + greedy ranker, Assumption Auction, Silent Assumptions, DoD Compiler, Time Machine Lite, Brief Compiler.</td>
          <td>Zero extra AI round-trips during review/edits; sub-3ms deterministic updates; resilient if offline or rate-limited.</td>
        </tr>
        <tr>
          <td><strong>GitHub &rarr; Vercel Pipeline</strong><br><code class="inline">vercel.json</code> + <code class="inline">package.json</code></td>
          <td>GitHub <code class="inline">main</code> triggers Vercel build (<code class="inline">npm run build</code> = <code class="inline">npm run build:api &amp;&amp; tsc -b &amp;&amp; vite build</code>), deploying <code class="inline">dist/</code> SPA alongside standalone ESM <code class="inline">api/extract.js</code>.</td>
          <td>Single public URL for judges with zero login, zero database, and reproducible clean installs.</td>
        </tr>
      </tbody>
    </table>

    <div class="callout">
      <strong>Verified Active Gemini Model:</strong> During live API verification, legacy <code class="inline">gemini-2.5-flash</code> returned HTTP 404 on the configured API key, so the default server model in <code class="inline">src/server/extract.ts</code>, <code class="inline">.env.example</code>, and deployment docs was updated and verified to <code class="inline">gemini-3.5-flash-lite</code> (while keeping automatic <code class="inline">thinkingConfig</code> handling if <code class="inline">gemini-2.5-flash*</code> is selected via env).
    </div>
  </div>
  {footer(6)}
</section>
""")

# ==================== PAGE 7: INNOVATION 1 ====================
pages.append(f"""
<section class="page" id="page-7">
  {header(7, "07. Innovation 1: Evidence Compiler")}
  <div class="page-body">
    {sec_head("SECTION 07", "Innovation 1: Evidence-Locked Requirement Compiler", "Flagship Innovation • Anti-Hallucination Engine")}

    <p>
      The Evidence-Locked Requirement Compiler (<code class="inline">src/engine/gate.ts</code> + <code class="inline">src/engine/compile.ts</code>) treats LLM extraction
      candidates as untrusted claims. Every requirement travels as a typed <code class="inline">RequirementRecord</code> storing <code class="inline">id</code>,
      <code class="inline">category</code>, <code class="inline">statement</code>, <code class="inline">status</code> (<code class="inline">confirmed | unclear | missing</code>), <code class="inline">polarity</code> (<code class="inline">required | excluded | tentative</code>),
      <code class="inline">source_id</code>, verbatim <code class="inline">source_quote</code>, exact character <code class="inline">offsets: [start, end]</code>, <code class="inline">reply_offsets</code>, <code class="inline">provenance</code>, <code class="inline">version</code>, and <code class="inline">edit_history</code>.
    </p>

    <div class="diagram-box" style="padding:2mm 2.5mm;">
      <div style="font-family:'JetBrains Mono',monospace; font-size:7.2pt; font-weight:700; color:var(--ink-muted); margin-bottom:1mm;">FIG 7.1 &mdash; MULTI-GATE VERIFICATION &amp; COMPILATION PIPELINE</div>
      <svg viewBox="0 0 740 78" xmlns="http://www.w3.org/2000/svg">
        <defs><marker id="ag" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#0f766e"/></marker></defs>
        <rect x="4" y="8" width="114" height="58" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="61" y="23" text-anchor="middle" font-size="7.7" font-weight="700" fill="#16181d">Gate 0 / 1A</text>
        <text x="61" y="36" text-anchor="middle" font-size="6.8" fill="#383e4a">Block hypothetical,</text>
        <text x="61" y="47" text-anchor="middle" font-size="6.8" fill="#383e4a">Zod schema, unique IDs,</text>
        <text x="61" y="58" text-anchor="middle" font-size="6.8" fill="#b91c1c">injection patterns</text>
        <line x1="118" y1="37" x2="132" y2="37" stroke="#0f766e" stroke-width="1.2" marker-end="url(#ag)"/>

        <rect x="135" y="8" width="122" height="58" rx="4" fill="#ecf7f5" stroke="#0f766e"/>
        <text x="196" y="23" text-anchor="middle" font-size="7.7" font-weight="700" fill="#0f766e">Gate 1B: Exact Span</text>
        <text x="196" y="36" text-anchor="middle" font-size="6.8" fill="#383e4a">Un-normalized indexOf</text>
        <text x="196" y="47" text-anchor="middle" font-size="6.8" fill="#383e4a">occurrences !== 1 &rarr;</text>
        <text x="196" y="58" text-anchor="middle" font-size="6.8" fill="#b91c1c">Quarantine / Ambiguous</text>
        <line x1="257" y1="37" x2="271" y2="37" stroke="#0f766e" stroke-width="1.2" marker-end="url(#ag)"/>

        <rect x="274" y="8" width="144" height="58" rx="4" fill="#fef7ea" stroke="#f3d29b"/>
        <text x="346" y="23" text-anchor="middle" font-size="7.7" font-weight="700" fill="#b45309">Gate 2: Semantic Guard</text>
        <text x="346" y="36" text-anchor="middle" font-size="6.8" fill="#383e4a">Entity, Action, Num, Actor,</text>
        <text x="346" y="47" text-anchor="middle" font-size="6.8" fill="#383e4a">Negation, Modality, Relative</text>
        <text x="346" y="58" text-anchor="middle" font-size="6.8" fill="#b45309">Date, Contradictions</text>
        <line x1="418" y1="37" x2="432" y2="37" stroke="#0f766e" stroke-width="1.2" marker-end="url(#ag)"/>

        <rect x="435" y="8" width="144" height="58" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="507" y="23" text-anchor="middle" font-size="7.7" font-weight="700" fill="#16181d">Gate 3: Human Lock</text>
        <text x="507" y="36" text-anchor="middle" font-size="6.8" fill="#383e4a">editRecord() invalidates</text>
        <text x="507" y="47" text-anchor="middle" font-size="6.8" fill="#383e4a">old quote &rarr; unclear.</text>
        <text x="507" y="58" text-anchor="middle" font-size="6.8" fill="#0f766e">Builder vs. Client state</text>
        <line x1="579" y1="37" x2="593" y2="37" stroke="#0f766e" stroke-width="1.2" marker-end="url(#ag)"/>

        <rect x="596" y="8" width="140" height="58" rx="4" fill="#16181d"/>
        <text x="666" y="23" text-anchor="middle" font-size="7.7" font-weight="700" fill="#5eead4">Gate 4: Brief Compile</text>
        <text x="666" y="36" text-anchor="middle" font-size="6.8" fill="#f8fafc">isEligibleForConfirmedBrief()</text>
        <text x="666" y="47" text-anchor="middle" font-size="6.8" fill="#cbd5e1">Splits Confirmed, Excluded,</text>
        <text x="666" y="58" text-anchor="middle" font-size="6.8" fill="#cbd5e1">Unclear [TBC] &amp; Missing</text>
      </svg>
    </div>

    <div class="grid-2" style="align-items:start;">
      <div>
        <h2>Walkthrough: &ldquo;We don&rsquo;t need customer accounts.&rdquo;</h2>
        <div class="card" style="font-size:8pt; margin-bottom:2mm;">
          <p><strong>1. Offset &amp; Clause Isolation:</strong> <code class="inline">findAllOccurrences</code> locates exact offsets <code class="inline">[133..165]</code> on <code class="inline">src_orig</code> without whitespace or case normalization.</p>
          <p><strong>2. Negation Guard:</strong> <code class="inline">NEGATION_PATTERN</code> detects <code class="inline">don't</code>. If an AI candidate erroneously sets <code class="inline">polarity: &quot;required&quot;</code>, Gate 2f quarantines it with <code class="inline">NEGATION_CONFLICT</code> (&ldquo;quote expresses exclusion, not required&rdquo;). When properly tagged <code class="inline">excluded</code>, it passes into <strong>Confirmed Exclusions</strong> with a <code class="inline">NOT WANTED</code> redline strike-through.</p>
          <p><strong>3. Edit Invalidation &amp; Receipt:</strong> Every row stores a verifiable <strong>Gate Receipt</strong>. Editing a statement calls <code class="inline">editRecord()</code>, clears <code class="inline">verified</code>, sets <code class="inline">stale_evidence: true</code>, and forces re-confirmation before re-entry into Confirmed scope.</p>
        </div>
        <div class="callout warn" style="font-size:7.9pt;">
          <strong>Substring Verification vs. Semantic Correctness:</strong> Exact <code class="inline">indexOf</code> matching only proves a string exists in the input&mdash;it does not guarantee meaning. Gate 2 pairs substring proof with 17 curated <code class="inline">DOMAIN_FEATURE_CONCEPTS</code>, action checks, numeric counts, actor checks, and modality filters. Because these guards are heuristic regex/dictionary rules, they can still produce occasional false positives or false negatives on complex prose.
        </div>
      </div>

      <div class="figure">
        <img src="assets/03_evidence_inspector.png" alt="Evidence Review, NOT WANTED redline, Gate Receipt, and Contextual Inspector" style="max-height:112mm;">
        <div class="fig-cap">
          <strong>Fig 7.2 &mdash; Live Evidence Review &amp; Contextual Inspector:</strong> Clicking <code class="inline">&ldquo;We don&rsquo;t need customer accounts.&rdquo;</code> highlights span <code class="inline">[133..165]</code> on the locked source panel, expands the Gate Receipt (<em>&ldquo;Negation guard verified client exclusion&rdquo;</em>), and updates the right Inspector with provenance, semantic state, revision history, and blocked quarantine cards.
        </div>
      </div>
    </div>
  </div>
  {footer(7)}
</section>
""")

# ==================== PAGE 8: INNOVATION 2 ====================
pages.append(f"""
<section class="page" id="page-8">
  {header(8, "08. Innovation 2: Scope Collision Lab")}
  <div class="page-body">
    {sec_head("SECTION 08", "Innovation 2: Parallel Scope Simulator & Scope Collision Lab", "Flagship Innovation • Branching Trade-Off Previews")}

    <p style="font-size:8.6pt; line-height:1.36;">
      Informal client requests frequently hinge on compact two-word phrases whose engineering complexity varies by an order of magnitude.
      A phrase like <em>&ldquo;online ordering&rdquo;</em> can mean either a 2-page digital menu sending formatted WhatsApp order texts or a full
      multi-page e-commerce platform with database carts, webhook payment confirmation, and a staff order dashboard.
    </p>

    <p style="font-size:8.6pt; line-height:1.36;">
      The <strong>Parallel Scope Simulator</strong> (<code class="inline">src/engine/simulator.ts</code>) and <strong>Scope Collision Lab</strong>
      (<code class="inline">ScopeLabTab.tsx</code> + <code class="inline">CollisionPreviewWidget.tsx</code>) automatically detect high-variance trigger phrases
      (matching deterministic templates or validated AI <code class="inline">hypothetical_branches</code>), build two contrasting interactive interpretations
      (<strong>Scenario A</strong> vs. <strong>Scenario B</strong>), and isolate both strictly outside Confirmed Scope until the client picks a path.
    </p>

    <h2>Case Comparison: Restaurant &ldquo;online ordering&rdquo; (<code class="inline">sim_online_ordering</code>)</h2>
    <table class="compact" style="font-size:7.35pt; line-height:1.22;">
      <thead>
        <tr>
          <th style="width:19%;">Engineering Dimension</th>
          <th style="width:40%;">Scenario A: Lightweight Menu + WhatsApp / Form Order</th>
          <th style="width:41%;">Scenario B: Full Cart, Checkout &amp; Order Admin</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Scope Summary</strong></td>
          <td>Digital menu with item selection composing a pre-filled WhatsApp or email order summary (<span class="badge b-teal">Low &bull; Compact MVP</span>).</td>
          <td>Persistent shopping cart, checkout form, automated payment webhooks &amp; staff queue (<span class="badge b-red">High &bull; Full Platform</span>).</td>
        </tr>
        <tr>
          <td><strong>User Workflow</strong></td>
          <td>Browse menu &rarr; select item quantities &rarr; enter name, phone, delivery note &rarr; send summary to WhatsApp/email.</td>
          <td>Add items to persistent cart &rarr; pay via embedded card/UPI gateway &rarr; receive live order ID &amp; update staff queue.</td>
        </tr>
        <tr>
          <td><strong>Pages &amp; Components</strong></td>
          <td>2–3 pages (Home, Menu, Order Summary); Menu Grid, Quantity Stepper, Order Summary Formatter.</td>
          <td>6+ pages (Menu, Cart, Checkout, Tracker, Staff Admin); Persistent Cart, Webhook Handler, Order Queue.</td>
        </tr>
        <tr>
          <td><strong>Backend &amp; Integrations</strong></td>
          <td>None or static JSON menu; WhatsApp deep link or simple email form relay; Cash/offline UPI link.</td>
          <td>Items DB, Orders DB, Payment Status, Customer Records; Payment Gateway API + Webhooks + Transactional Email.</td>
        </tr>
        <tr>
          <td><strong>Responsibilities &amp; DoD</strong></td>
          <td>Client supplies menu &amp; prices; staff confirm orders manually. <em>DoD:</em> selected items produce formatted handoff.</td>
          <td>Client owns merchant KYC &amp; tax rules; builder implements webhook state machine. <em>DoD:</em> paid webhook persists Paid order.</td>
        </tr>
      </tbody>
    </table>

    <h2>Hypothetical Safety &amp; Interactive Decision Controls</h2>
    <div class="grid-2" style="align-items:start;">
      <div>
        <div class="card" style="font-size:7.6pt; margin-bottom:1.4mm; padding:1.7mm 2.4mm;">
          <h3>Strict Hypothetical Isolation Firewall</h3>
          <p style="margin-bottom:0.8mm;">
            Every generated branch carries <code class="inline">hypothetical: true</code> and <code class="inline">provenance: &quot;hypothetical&quot;</code>.
            Inside <code class="inline">compile.ts</code>, <code class="inline">assertNotHypothetical()</code> throws immediately if a simulator scenario is ever passed to
            brief compilation, and Gate 0 in <code class="inline">gate.ts</code> quarantines any hypothetical object.
          </p>
          <h3 style="margin-top:1mm;">Option A / Option B / Other / Not Sure Flow</h3>
          <p style="margin-bottom:0;">
            Clicking <strong>Propose Option A/B [Unconfirmed]</strong> adds a <code class="inline">Builder-Proposed [Unconfirmed]</code> record via
            <code class="inline">proposeFromScenarioChoice()</code>. Selecting <strong>A</strong>, <strong>B</strong>, <strong>Other</strong>, or <strong>Not sure</strong>
            logs an explicit <code class="inline">DecisionResolution</code> cleanly.
          </p>
        </div>
        <div class="figure">
          <img src="assets/05_scope_lab_decision.png" alt="Scope Lab workflows and A/B/Other/Not sure controls" style="max-height:36mm;">
          <div class="fig-cap"><strong>Fig 8.2:</strong> Full workflow/integration breakdown and explicit <code class="inline">A / B / Other / Not sure</code> decision controls.</div>
        </div>
      </div>

      <div class="figure">
        <img src="assets/04_scope_lab_top.png" alt="Scope Collision Lab interactive A vs B cards" style="max-height:86mm;">
        <div class="fig-cap">
          <strong>Fig 8.1 &mdash; Live Scope Collision Lab on <code class="inline">@49..64 &ldquo;online ordering&rdquo;</code>:</strong> Interactive React widgets allow testing item count changes (2 &times; $12 = $24) side-by-side to contrast a WhatsApp handoff against an online checkout gateway.
        </div>
      </div>
    </div>
  </div>
  {footer(8)}
</section>
""")

# ==================== PAGE 9: INNOVATION 3 ====================
pages.append(f"""
<section class="page" id="page-9">
  {header(9, "09. Innovation 3: Clarification Engine & Auction")}
  <div class="page-body">
    {sec_head("SECTION 09", "Innovation 3: Clarification Engine & Assumption Auction", "Flagship Innovation • DAG Optimisation & Budget Packing")}

    <p>
      Instead of overwhelming busy clients with flat 15-item questionnaires, BriefReady models unsettled scope decisions as a
      validated <strong>Directed Acyclic Graph (DAG)</strong> (<code class="inline">src/engine/graph.ts</code>), compresses redundant follow-ups via
      <strong>Greedy Marginal-Coverage Selection</strong> (<code class="inline">src/engine/rank.ts</code>), and lets builders cap outreach through the
      <strong>Assumption Auction</strong> (<code class="inline">src/engine/auction.ts</code>).
    </p>

    <div class="grid-2">
      <div class="card">
        <h3>Exact Scoring &amp; Uncertainty Discount Math</h3>
        <pre class="code" style="font-size:7pt;">// Step t: evaluate every unsuppressed candidate question q
score(q) = SUM_{{d in U, r(q,d) > 0}} (remaining[d] * r(q,d)) / effort[q]

// After picking argmax q* (ties: higher rawScore, then id):
for each d covered with relevance r = r(q*, d) > 0:
  remaining[d] = remaining[d] * max(0.05, 1 - 0.85 * r)
// Note: discounting NEVER marks decision d resolved!</pre>
        <p style="font-size:7.8pt; margin-top:1.4mm;">
          <strong>Suppression Rule:</strong> If a question's primary target (<code class="inline">r &ge; 0.8</code>) depends on any unresolved parent decision in
          <code class="inline">node.parents</code>, it is placed in <code class="inline">suppressed</code> until parents settle. Exact duplicate prompts or identical
          coverage signatures are deduplicated automatically.
        </p>
      </div>

      <div class="card">
        <h3>Worked Numerical Example (Illustrative Values)</h3>
        <p style="font-size:7.9pt;">
          Suppose unresolved weights are <code class="inline">D1_FLOW=5</code> (Ordering Model, parent of <code class="inline">D2_PAYMENTS=4</code>) and <code class="inline">D5_LAUNCH=5</code>:
        </p>
        <table class="compact" style="font-size:7.35pt; margin-top:1mm;">
          <thead><tr><th>Question</th><th>Coverage &amp; Effort</th><th>Pass 1 Score</th><th>Decision</th></tr></thead>
          <tbody>
            <tr><td><strong>Q1</strong> Flow</td><td><code class="inline">D1(1.0), D2(0.5)</code>, eff=<code class="inline">1.0</code></td><td><code class="inline">(5&times;1 + 4&times;0.5)/1 = 7.00</code></td><td><span class="badge b-teal">Pick #1 (P0)</span></td></tr>
            <tr><td><strong>Q2</strong> Launch</td><td><code class="inline">D5(1.0)</code>, eff=<code class="inline">1.0</code></td><td><code class="inline">(5&times;1.0)/1 = 5.00</code></td><td><span class="badge b-teal">Pick #2 (P0)</span></td></tr>
            <tr><td><strong>Q5</strong> Gateway</td><td><code class="inline">D2(1.0)</code> (parent <code class="inline">D1</code> open), eff=<code class="inline">1.8</code></td><td><code class="inline">(4&times;1.0)/1.8 = 2.22</code></td><td><span class="badge b-amber">Suppressed</span></td></tr>
          </tbody>
        </table>
        <p style="font-size:7.6pt; color:var(--ink-muted); margin-top:1mm;">
          After picking Q1, <code class="inline">remaining[D2]</code> drops from <code class="inline">4.0</code> to <code class="inline">4.0 &times; (1 - 0.85&times;0.5) = 2.30</code>, automatically deprioritizing overlapping questions.
        </p>
      </div>
    </div>

    <h2>Assumption Auction &amp; Live Decision Graph</h2>
    <div class="grid-2" style="align-items:start;">
      <div>
        <div class="card" style="font-size:7.75pt; margin-bottom:1.8mm; padding:2.1mm 2.8mm;">
          <p style="margin-bottom:0;">
            <strong>Assumption Auction (<code class="inline">runAssumptionAuction</code>):</strong> Users choose a maximum question budget (<code class="inline">1, 3, 5, All</code> or custom).
            The engine slices the top marginal-gain questions, computes <strong>Weighted Coverage %</strong> across all unresolved weights, sums effort points,
            and flags <em>Uncovered Critical Decisions</em> (<code class="inline">importance &ge; 4</code> or children with coverage <code class="inline">&lt; 0.8</code>).
          </p>
        </div>
        <div class="figure">
          <img src="assets/07_clarify_dag.png" alt="Live Decision Dependency Graph and Suppressed Decisions" style="max-height:53mm;">
          <div class="fig-cap"><strong>Fig 9.2:</strong> Live Decision DAG showing open parents (<code class="inline">D1_FLOW</code>, <code class="inline">D5_LAUNCH</code>), answered exclusion (<code class="inline">D3_AUTH</code>), and suppressed children (<code class="inline">D2_PAYMENTS</code>, <code class="inline">D8_DOD</code>).</div>
        </div>
      </div>

      <div class="figure">
        <img src="assets/08_clarify_budget2.png" alt="Assumption Auction Budget 2 with Marginal Gain Formula" style="max-height:89mm;">
        <div class="fig-cap">
          <strong>Fig 9.1 &mdash; Live Assumption Auction (Budget = 2):</strong> Packs top-2 P0 questions (57% weighted coverage, 2 effort pts), renders exact formula math under <em>&ldquo;Why this rank&rdquo;</em>, marks question #3 <code class="inline">DEFERRED</code>, and alerts that <code class="inline">D4_PAGES</code> &amp; <code class="inline">D2_PAYMENTS</code> remain outside the 2-question budget.
        </div>
      </div>
    </div>

    <div class="callout" style="padding:1.8mm 2.8mm; font-size:8pt;">
      <strong>Compression Without Unmeasured Claims:</strong> By suppressing parent-blocked child questions and ranking by marginal gain per effort unit, the engine reduces redundant follow-ups structurally&mdash;without claiming an unmeasured field-study percentage reduction.
    </div>
  </div>
  {footer(9)}
</section>
""")

# ==================== PAGE 10: ADDITIONAL INTELLIGENCE INNOVATIONS ====================
pages.append(f"""
<section class="page" id="page-10">
  {header(10, "10. Silent Assumptions & DoD Compiler")}
  <div class="page-body">
    {sec_head("SECTION 10", "Additional Round 2 Intelligence Innovations", "Silent Assumption Detector & Definition-of-Done Compiler")}

    <p>
      During Round 2, BriefReady expanded beyond extraction and question ranking with two deterministic intelligence layers designed to stop
      implicit engineering scope creep and ambiguous project completion disputes.
    </p>

    <div class="grid-2">
      <!-- Silent Assumption Detector -->
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5mm;">
          <h3 style="margin:0; font-size:9.8pt; color:var(--teal);">1. Silent Assumption Detector</h3>
          <code class="inline">src/engine/assumptions.ts</code>
        </div>
        <p style="font-size:8.1pt;"><strong>Problem Addressed:</strong> Commercial builds routinely trigger hidden developer expectations (admin panels, automated SMS, inventory tracking, customer logins) that the client never mentioned.</p>
        <p style="font-size:8.1pt;"><strong>Implementation Approach:</strong> Evaluates 6 deterministic <code class="inline">ASSUMPTION_RULES</code> (<code class="inline">assump_accounts</code>, <code class="inline">assump_payments</code>, <code class="inline">assump_admin</code>, <code class="inline">assump_notifications</code>, <code class="inline">assump_inventory</code>, <code class="inline">assump_delivery</code>) against context patterns. Strictly skips any topic already confirmed, resolved in DAG, or explicitly negated (<code class="inline">polarity: &quot;excluded&quot;</code>).</p>
        <p style="font-size:8.1pt;"><strong>User Interaction:</strong> Shown in Evidence Review with <code class="inline">Unverified Assumption</code> badges. Clicking <strong>Convert to clarification</strong> injects a non-duplicate question via <code class="inline">buildQuestionFromAssumption()</code> without mutating Confirmed Scope; clicking <strong>Dismiss</strong> suppresses the alert cleanly.</p>
        <p style="font-size:8.1pt;"><strong>Benefit &amp; Limitations:</strong> Prevents invisible over-building; limited to 6 curated e-commerce/service heuristics and does not inspect novel vertical domains outside those patterns.</p>
      </div>

      <!-- Definition-of-Done Compiler -->
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5mm;">
          <h3 style="margin:0; font-size:9.8pt; color:var(--teal);">2. Definition-of-Done (DoD) Compiler</h3>
          <code class="inline">src/engine/dod.ts</code>
        </div>
        <p style="font-size:8.1pt;"><strong>Problem Addressed:</strong> Clients and builders rarely agree in writing on what proves a feature is &ldquo;done&rdquo;, causing late acceptance disputes.</p>
        <p style="font-size:8.1pt;"><strong>Implementation Approach:</strong> Matches each non-missing, non-excluded requirement against 9 deterministic <code class="inline">DOD_RULES</code> (ordering, booking, contact form, payment, pages, menu, dashboard, ownership, launch) to compile concise <strong>Given&ndash;When&ndash;Then</strong> specs linked 1:1 to <code class="inline">requirementId</code>. <code class="inline">checkUntestableReason()</code> blocks sign-off on stale edits, relative dates, alternatives, conditionals, or conflicts, while statement edits automatically set <code class="inline">needsReview = true</code>.</p>
        <p style="font-size:8.1pt;"><strong>User Interaction:</strong> Builders review specs in Acceptance (<code class="inline">5</code>) and choose <strong>Approve</strong>, <strong>Edit</strong>, or <strong>Reject</strong>. Only conditions with <code class="inline">status === &quot;approved&quot; &amp;&amp; !needsReview</code> enter the exported Final Brief.</p>
        <p style="font-size:8.1pt;"><strong>Benefit &amp; Limitations:</strong> Separates generated suggestions from client/builder sign-off without inventing performance SLAs; generic requirements receive fallback template phrasing needing human refinement.</p>
      </div>
    </div>

    <div class="diagram-box" style="padding:2mm 2.5mm;">
      <div style="font-family:'JetBrains Mono',monospace; font-size:7.1pt; font-weight:700; color:var(--ink-muted); margin-bottom:1mm;">FIG 10.1 &mdash; NON-MUTATING SAFETY FLOW FOR SILENT ASSUMPTIONS &amp; DOD CONDITIONS</div>
      <svg viewBox="0 0 740 66" xmlns="http://www.w3.org/2000/svg">
        <defs><marker id="a10" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#0f766e"/></marker></defs>
        <rect x="6" y="8" width="166" height="50" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="89" y="24" text-anchor="middle" font-size="7.7" font-weight="700" fill="#16181d">Verified Records + Context</text>
        <text x="89" y="37" text-anchor="middle" font-size="6.8" fill="#383e4a">Respects Excluded polarity</text>
        <text x="89" y="49" text-anchor="middle" font-size="6.8" fill="#0f766e">(e.g. &ldquo;no accounts&rdquo; skipped)</text>
        <line x1="172" y1="33" x2="196" y2="33" stroke="#0f766e" stroke-width="1.2" marker-end="url(#a10)"/>

        <rect x="200" y="8" width="174" height="50" rx="4" fill="#fef7ea" stroke="#f3d29b"/>
        <text x="287" y="24" text-anchor="middle" font-size="7.7" font-weight="700" fill="#b45309">Silent Assumptions &amp; Proposed DoD</text>
        <text x="287" y="37" text-anchor="middle" font-size="6.8" fill="#383e4a">Isolated in Review &amp; Acceptance tabs;</text>
        <text x="287" y="49" text-anchor="middle" font-size="6.8" fill="#b45309">Untestable items locked cleanly</text>
        <line x1="374" y1="33" x2="398" y2="33" stroke="#0f766e" stroke-width="1.2" marker-end="url(#a10)"/>

        <rect x="402" y="8" width="166" height="50" rx="4" fill="#ffffff" stroke="#cbc6bc"/>
        <text x="485" y="24" text-anchor="middle" font-size="7.7" font-weight="700" fill="#16181d">Explicit Builder Gate</text>
        <text x="485" y="37" text-anchor="middle" font-size="6.8" fill="#383e4a">Convert to Q / Dismiss &bull; Approve /</text>
        <text x="485" y="49" text-anchor="middle" font-size="6.8" fill="#383e4a">Edit / Reject DoD specs</text>
        <line x1="568" y1="33" x2="592" y2="33" stroke="#0f766e" stroke-width="1.2" marker-end="url(#a10)"/>

        <rect x="596" y="8" width="138" height="50" rx="4" fill="#ecf7f5" stroke="#0f766e"/>
        <text x="665" y="24" text-anchor="middle" font-size="7.7" font-weight="700" fill="#0f766e">Compiled Brief Output</text>
        <text x="665" y="37" text-anchor="middle" font-size="6.8" fill="#383e4a">Only Approved, non-stale</text>
        <text x="665" y="49" text-anchor="middle" font-size="6.8" fill="#383e4a">DoDs appear in final export</text>
      </svg>
    </div>

    <div class="figure">
      <img src="assets/09_acceptance_dod.png" alt="Live Definition-of-Done Compiler Acceptance Tab" style="max-height:84mm;">
      <div class="fig-cap">
        <strong>Fig 10.2 &mdash; Live Acceptance Tab (0/7 Approved):</strong> Shows 1:1 requirement-linked Given–When–Then conditions, explicit <code class="inline">PROPOSED</code> status badges, and untestability blocking on <code class="inline">#rec_6</code> (<em>&ldquo;Untestable against a schedule until an exact calendar date is confirmed&rdquo;</em>).
      </div>
    </div>
  </div>
  {footer(10)}
</section>
""")

# ==================== PAGE 11: SCOPE TIME MACHINE & SUPPORTING CAPABILITIES ====================
pages.append(f"""
<section class="page" id="page-11">
  {header(11, "11. Scope Time Machine Lite & Supporting Capabilities")}
  <div class="page-body">
    {sec_head("SECTION 11", "Scope Time Machine Lite & Supporting Capabilities", "Snapshot Auditing, Delta-Patching & Productivity Controls")}

    <p>
      Around the core engines, BriefReady ships a cohesive set of verified workflow utilities that keep scoping auditable across edits,
      client replies, and exports&mdash;all without a database or user login.
    </p>

    <div class="grid-2">
      <div class="card">
        <h3>Scope Time Machine Lite (<code class="inline">timeline.ts</code>)</h3>
        <p style="font-size:8pt;">
          Records bounded workspace snapshots (<code class="inline">MAX_TIMELINE_SNAPSHOTS = 20</code>, preserving the initial <code class="inline">v1</code> baseline plus the 19
          most recent transitions) on triggers including <code class="inline">initial</code>, <code class="inline">requirement_confirmed</code>, <code class="inline">requirement_edited</code>,
          <code class="inline">decision_resolved</code>, and <code class="inline">reply_patched</code>. Selecting an older snapshot opens a read-only preview banner
          where mutation actions stay disabled until returning to Live.
        </p>
        <p style="font-size:7.6pt; color:var(--amber); margin-top:1mm;">
          <strong>Scope Distinction:</strong> Time Machine Lite provides read-only historical inspection; automated field diffs and downstream blast-radius dependency analysis are deferred to Round 3.
        </p>
      </div>

      <div class="card">
        <h3>Client Reply Delta-Patcher (<code class="inline">patch.ts</code>)</h3>
        <p style="font-size:8pt;">
          When the client replies via chat/email, builders paste the follow-up into Clarifications. <code class="inline">proposeClientReplyPatches()</code> extracts
          matching page counts, ordering flows, dates, or exclusions into <code class="inline">ProposedPatch</code> cards (<code class="inline">Propose &rarr; Approve / Reject</code>),
          detects page-count conflicts cleanly, and stores <code class="inline">reply_offsets</code> strictly anchored to <code class="inline">src_reply_N</code>&mdash;never colliding with
          character offsets in <code class="inline">src_orig</code>.
        </p>
      </div>
    </div>

    <div class="grid-3">
      <div class="card-white" style="font-size:7.9pt;">
        <h3>Contextual Inspector &amp; Manual Review</h3>
        <p>Selecting any claim opens <code class="inline">RightInspectorPane</code> with source quotes, offsets, semantic rating, revision trail (<code class="inline">v1..vN</code>), and <strong>Confirm / Edit / Hold</strong> controls plus search/status filtering in Evidence Review.</p>
      </div>
      <div class="card-white" style="font-size:7.9pt;">
        <h3>Opt-In Local Persistence &amp; Command Palette</h3>
        <p>Toggleable <strong>Save locally</strong> persists <code class="inline">WorkspaceSnapshotSchema</code> (v2, Zod-validated on load) in <code class="inline">localStorage</code> with 1-click purge. <code class="inline">Ctrl/Cmd + K</code> opens instant section/action search.</p>
      </div>
      <div class="card-white" style="font-size:7.9pt;">
        <h3>Reliability Lab &amp; Export Suite</h3>
        <p><strong>Reliability Lab</strong> hosts Gate Quarantine Receipts, a live hallucination injection toggle, and an 11-attack matrix. <strong>Final Brief</strong> offers Focus Mode, Client View, Copy Brief/Checklist/All, <code class="inline">.md</code>, <code class="inline">.txt</code>, and Print-to-PDF.</p>
      </div>
    </div>

    <div class="grid-2" style="align-items:start;">
      <div class="figure">
        <img src="assets/10_final_brief.png" alt="Compiled Final Brief and Deliverables Checklist" style="max-height:92mm;">
        <div class="fig-cap"><strong>Fig 11.1 &mdash; Final Brief Workspace:</strong> Editable brief document separating Confirmed Requirements, Exclusions, and <code class="inline">[To be confirmed]</code> placeholders alongside the split Deliverables Checklist and export bar.</div>
      </div>

      <div class="figure">
        <img src="assets/11_reliability_receipt.png" alt="Reliability Lab Gate Receipt Tab" style="max-height:92mm;">
        <div class="fig-cap"><strong>Fig 11.2 &mdash; Reliability Lab Gate Receipt:</strong> Inspects quarantined claims with exact blocked reasons and includes an interactive checkbox to inject a simulated hallucination live.</div>
      </div>
    </div>
  </div>
  {footer(11)}
</section>
""")

# ==================== PAGE 12: UI/UX — INTELLIGENCE STUDIO ====================
pages.append(f"""
<section class="page" id="page-12">
  {header(12, "12. User Interface & Experience — Intelligence Studio")}
  <div class="page-body">
    {sec_head("SECTION 12", "Intelligence Studio UI/UX Architecture", "Three-Region Workbench, Dual Themes & Responsive Accessibility")}

    <p>
      To elevate the Round 1 wireframe into a cohesive, commercial-grade workbench, BriefReady was redesigned as the <strong>Intelligence Studio</strong>
      while retaining its core <em>Redline Desk</em> semantic identity: treating client prose like a legal source document under inspection.
    </p>

    <div class="grid-2">
      <div class="card">
        <h3>Three-Region Spatial Architecture</h3>
        <ul style="font-size:8pt;">
          <li><strong>Left Navigation Rail + Immutable Source Panel:</strong> Section switcher (with counts &amp; keyboard shortcuts) beside the pinned original transcript + client reply tabs, colour+icon+text redline spans (teal confirmed, amber wavy unclear, red strike <code class="inline">NOT WANTED</code>, dashed tentative), and scrollable Margin Notes.</li>
          <li><strong>Center Analysis Workspace:</strong> Dedicated single-purpose views across Overview, Evidence Review, Scope Lab, Clarifications, Acceptance, Final Brief, and Reliability Lab.</li>
          <li><strong>Right Contextual Inspector:</strong> Collapsible audit panel (<code class="inline">RightInspectorPane</code>) revealing quotes, exact offsets, revision trails, and Gate quarantine alerts without modal interruptions.</li>
        </ul>
      </div>

      <div class="card">
        <h3>Craft, Themes &amp; Accessibility</h3>
        <ul style="font-size:8pt;">
          <li><strong>Obsidian Dark &amp; Warm Paper Light:</strong> Calibrated CSS custom-property palettes toggled live from the top bar without color inversion artifacts.</li>
          <li><strong>Micro-Interactions &amp; Focus Mode:</strong> Subtle fade-up transitions, interactive SVG collision paths, bi-directional click-to-pulse X-ray tethering between document and claim cards, and distraction-free Brief Focus Mode.</li>
          <li><strong>Responsive &amp; Keyboard Ready:</strong> Collapses seamlessly to a <code class="inline">Sources | Workspace | Inspector</code> tab switcher on tablets/mobile (<code class="inline">390&times;844</code>), paired with <code class="inline">Ctrl/Cmd + K</code> Command Palette, non-color-alone <code class="inline">StatusStamp</code> icons/labels, and zero login friction.</li>
        </ul>
      </div>
    </div>

    <div style="display:grid; grid-template-columns: 1.42fr 0.58fr; gap:3mm; align-items:stretch;">
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:2.6mm; align-content:start;">
        <div class="figure">
          <img src="assets/01_landing.png" alt="Screen 0 Zero-Login Intake Screen" style="max-height:56mm;">
          <div class="fig-cap"><strong>Fig 12.1 &mdash; Screen 0 Intake:</strong> Zero-login entry with live ambiguous-phrase radar, PII toggle, 6 samples &amp; instant demo.</div>
        </div>
        <div class="figure">
          <img src="assets/13_overview_light.png" alt="Warm Paper Light Theme Overview" style="max-height:56mm;">
          <div class="fig-cap"><strong>Fig 12.2 &mdash; Warm Paper Light Theme:</strong> High-contrast off-white workspace preserving editorial redline legibility.</div>
        </div>
        <div class="card-white" style="grid-column: 1 / -1; font-size:7.8pt; padding:2.2mm 3mm;">
          <h3>Keyboard Shortcuts, Accessibility &amp; Responsive Design Summary</h3>
          <div class="grid-3" style="gap:2mm; font-size:7.6pt;">
            <div><strong>Navigation:</strong> Quick keyboard tab access, <code class="inline">Ctrl/Cmd + K</code> Command Palette, collapsible nav rail &amp; wide Source view.</div>
            <div><strong>WCAG Affordances:</strong> Colour + icon + text <code class="inline">StatusStamp</code> labels (<code class="inline">CONFIRMED</code>, <code class="inline">UNCLEAR</code>, <code class="inline">EXCLUDED</code>, <code class="inline">BLOCKED</code>).</div>
            <div><strong>Zero Friction:</strong> Opens directly into Intake with 6 presets &amp; <code class="inline">Run instant demo</code>&mdash;no signup, onboarding tour, or DB setup.</div>
          </div>
        </div>
      </div>
      <div class="figure" style="justify-content:center;">
        <img src="assets/14_mobile_workbench.png" alt="Mobile 390x844 Workbench" style="max-height:92mm; width:auto; margin:0 auto;">
        <div class="fig-cap"><strong>Fig 12.3 &mdash; Mobile (390&times;844):</strong> Adaptive switcher + sticky Copy bar.</div>
      </div>
    </div>

    <div class="callout">
      <strong>Human-Centered Technical Clarity:</strong> Ordinary users do not need to understand Zod schemas, DAG mathematics, or character offsets&mdash;yet bi-directional highlighting, plain-English Margin Notes, and interactive A/B widgets translate strict verification directly into actionable confidence.
    </div>
  </div>
  {footer(12)}
</section>
""")

# ==================== PAGE 13: END-TO-END PRACTICAL CASE STUDY ====================
pages.append(f"""
<section class="page" id="page-13">
  {header(13, "13. End-to-End Practical Case Study")}
  <div class="page-body">
    {sec_head("SECTION 13", "End-to-End Live Case Study (Deployed Vercel Build)", "Live Gemini + Gate Session Analysis & Honest Audit")}

    <div class="quote-box" style="font-size:8.2pt;">
      <strong>Test Request Executed Live on <a href="https://briefready-beta-seven.vercel.app/">briefready-beta-seven.vercel.app</a>:</strong>
      &ldquo;We need a modern website for our restaurant with online ordering. Customers should be able to view our menu and place orders easily. We don&rsquo;t need customer accounts. The website should be fast, mobile-friendly and ready as soon as possible. Our team will provide the menu, but we haven&rsquo;t decided about online payments, delivery tracking or order management.&rdquo;
    </div>

    <div class="grid-2" style="grid-template-columns: 1.05fr 0.95fr; align-items:start;">
      <div>
        <h2 style="font-size:9.8pt;">Observed Live Outputs <span class="badge b-teal" style="margin-left:auto;">HTTP 200 &bull; Gemini + Gate</span></h2>
        <table style="font-size:7.6pt;">
          <thead><tr><th style="width:28%;">Output Category</th><th style="width:72%;">Actual Observed Result from Live Session</th></tr></thead>
          <tbody>
            <tr><td><strong>Readiness (Heuristic)</strong></td><td><strong>56%</strong> (<code class="inline">P0 Blockers Open (2) &mdash; Heuristic</code>). Dimensions: Core Features <code class="inline">1.00</code>, Content Owner <code class="inline">1.00</code>, Design <code class="inline">1.00</code>, Timeline <code class="inline">0.35</code>, Scope/Pages <code class="inline">0.00</code>, DoD <code class="inline">0.00</code>. <em>(Heuristic indicator only, not accuracy %.)</em></td></tr>
            <tr><td><strong>Confirmed (3)</strong></td><td>&bull; Online ordering capability (<code class="inline">@49..64</code>)<br>&bull; Website should be fast and mobile-friendly (<code class="inline">@166..209</code>)<br>&bull; Restaurant team will provide the menu (<code class="inline">@241..271</code>)</td></tr>
            <tr><td><strong>Excluded (1)</strong></td><td>&bull; Customer accounts are excluded (<code class="inline">@133..165</code>: <code class="inline">&ldquo;We don&rsquo;t need customer accounts.&rdquo;</code>)</td></tr>
            <tr><td><strong>Unclear (4)</strong></td><td>&bull; Ready as soon as possible (<code class="inline">@214..240</code>, <code class="inline">[RELATIVE_DATE]</code>)<br>&bull; Online payments undecided (<code class="inline">@277..317</code>)<br>&bull; Delivery tracking undecided (<code class="inline">@319..336</code>)<br>&bull; Order management undecided (<code class="inline">@340..357</code>)</td></tr>
            <tr><td><strong>Quarantined (2)</strong></td><td>&bull; <em>Website for a restaurant</em> (<code class="inline">scope_pages</code>): blocked by vague-aesthetic page rule<br>&bull; <em>Customers can view the menu and place orders easily</em>: blocked by <code class="inline">NEGATION_CONFLICT</code></td></tr>
            <tr><td><strong>Scope Lab &amp; Assumptions</strong></td><td>2 Collisions (<code class="inline">online ordering</code> &amp; <code class="inline">accounts</code>); 4 Silent Assumptions (Payment Gateway, Staff Admin, Notifications, Delivery Zones &mdash; accounts skipped via exclusion).</td></tr>
            <tr><td><strong>Clarifications &amp; Auction</strong></td><td>3 Active (<code class="inline">Q1_FLOW: 7.00 [P0]</code>, <code class="inline">Q2_LAUNCH: 5.00 [P0]</code>, <code class="inline">Q3_PAGES: 3.33 [P1]</code>); 2 Suppressed (Payments <code class="inline">2.22</code> wait:<code class="inline">D1_FLOW</code>, DoD <code class="inline">2.00</code> wait:<code class="inline">D5_LAUNCH</code>). Budget=2 gives 57% weighted coverage, 2 pts.</td></tr>
            <tr><td><strong>Acceptance &amp; Final Brief</strong></td><td><strong>0/7 Approved</strong> DoDs (4 blocked on unsettled timeline/payments/tracking/order mgmt). Brief &amp; Deliverables Checklist: 4 Scope Confirmed, 4 Scope Pending.</td></tr>
          </tbody>
        </table>
      </div>

      <div style="display:flex; flex-direction:column; gap:2.4mm;">
        <div class="figure">
          <img src="assets/02_overview_dark.png" alt="Live Case Study Overview Screenshot (56% Readiness)" style="max-height:84mm;">
          <div class="fig-cap"><strong>Fig 13.1 &mdash; Exact Session Overview:</strong> Live <code class="inline">Gemini + Gate</code> mode badge, Margin Notes (9), Scope Time Machine <code class="inline">v1</code>, and 2 Gate blocks.</div>
        </div>

        <div class="card-red" style="font-size:7.8pt;">
          <h3 style="color:var(--red);">Honest Diagnostic of Over-Conservative / False-Positive Classifications</h3>
          <p><strong>1. Intentional Block (<code class="inline">Website for a restaurant</code>):</strong> Gate 2k deliberately blocks <code class="inline">scope_pages</code> claims backed only by vague aesthetic wording (<code class="inline">&ldquo;modern website...&rdquo;</code>) without an explicit page count, so Scope/Pages remains Missing (<code class="inline">0.00</code>).</p>
          <p><strong>2. True False-Positive Quarantine (<code class="inline">Customers can view the menu and place orders easily</code>):</strong> Because Gemini returned <code class="inline">source_quote</code> with a trailing period (<code class="inline">&ldquo;...easily.&rdquo;</code>), <code class="inline">getClauseAround()</code> in <code class="inline">gate.ts</code> began scanning rightward at <code class="inline">end</code> (after the period) into the next sentence (<em>&ldquo;We don&rsquo;t need customer accounts&rdquo;</em>), causing <code class="inline">NEGATION_PATTERN</code> to falsely quarantine a valid required sentence. Additionally, Design Baseline scored <code class="inline">1.00</code> via <code class="inline">fast, mobile-friendly</code> even though <code class="inline">&ldquo;modern&rdquo;</code> stayed an Unclear Margin Note. These observed artifacts are reported unaltered and directly motivate Round 3's Clause-Level Semantic Firewall.</p>
        </div>
      </div>
    </div>
  </div>
  {footer(13)}
</section>
""")

# ==================== PAGE 14: ALGORITHMS, EFFICIENCY & VERCEL FIX ====================
pages.append(f"""
<section class="page" id="page-14">
  {header(14, "14. Algorithms, Efficiency & Production Deployment Fix")}
  <div class="page-body">
    {sec_head("SECTION 14", "Core Algorithms, Computational Efficiency & Vercel Fix", "Verified Implementation Snippets & Deployment Root Cause")}

    <h2>Algorithmic Design &amp; Amortization of AI Cost</h2>
    <p>
      BriefReady runs expensive LLM semantic extraction at most <strong>once per analysis</strong> (plus at most 1 JSON repair inside 12s), then shifts all
      subsequent work to fast deterministic browser algorithms (<code class="inline">2.601 ms</code> measured mean across 50 offline pipeline runs on the restaurant request):
    </p>

    <div class="grid-3">
      <div class="card" style="font-size:7.7pt;">
        <h3>Evidence &amp; Semantic Gates</h3>
        <pre class="code" style="font-size:6.5pt;">const occ = findAllOccurrences(text, quote);
if (occ.length !== 1) return quarantine();
const [start, end] = occ[0];
const clause = getClauseAround(text, start, end);
// Check concepts, actions, numbers,
// actor mismatch, negation, modality,
// conditionals, contradictions.</pre>
        <p style="margin-top:1mm;">Exact substring verification guarantees every accepted span renders verbatim highlights without LLM hallucination.</p>
      </div>

      <div class="card" style="font-size:7.7pt;">
        <h3>Greedy Marginal-Coverage DAG</h3>
        <pre class="code" style="font-size:6.5pt;">// 3-color DFS O(V + E) validates DAG
// Greedy O(Q^2 * D) over small Q (&lt;=15):
const next = cur * Math.max(0.05, 1 - 0.85 * rel);
remaining.set(dId, next);
// Never mutates node.resolved!</pre>
        <p style="margin-top:1mm;">Re-ranks instantly on every client click or resolution without network latency or token spend.</p>
      </div>

      <div class="card" style="font-size:7.7pt;">
        <h3>Compiler Eligibility Invariant</h3>
        <pre class="code" style="font-size:6.5pt;">export function isEligibleForConfirmedBrief(r) {{
  assertNotHypothetical(r);
  if (r.status !== "confirmed") return false;
  if (r.provenance === "builder_proposed") return false;
  if (r.user_edited &amp;&amp; !r.verified) return false;
  if (r.evidence_valid === false || r.stale_evidence)
    return false;
  return true;
}}</pre>
        <p style="margin-top:1mm;">Independent compiler safeguard protects exported briefs even if UI state attempts an unsafe transition.</p>
      </div>
    </div>

    <h2>Production Bug Resolved: Vercel Node ESM Module Resolution</h2>
    <div class="card-white" style="border-left:3.5pt solid var(--red); padding:2.8mm 3.4mm;">
      <h3 style="color:var(--red); margin-bottom:1mm;">Observed Production Error on Vercel</h3>
      <pre class="code" style="border-left-color:var(--red); font-size:7.3pt;">Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/var/task/src/engine/schema.ts' imported from /var/task/api/extract.js.</pre>

      <div class="grid-2" style="margin-top:2.2mm; font-size:8pt;">
        <div>
          <h3>Root Cause Analysis</h3>
          <p>
            <code class="inline">package.json</code> sets <code class="inline">&quot;type&quot;: &quot;module&quot;</code>, while <code class="inline">tsconfig.json</code> used
            <code class="inline">&quot;moduleResolution&quot;: &quot;bundler&quot;</code> and <code class="inline">&quot;allowImportingTsExtensions&quot;: true</code>.
            Originally, <code class="inline">api/extract.ts</code> imported <code class="inline">../src/engine/schema.ts</code> (which in turn imported <code class="inline">./types.ts</code>).
            When Vercel compiled <code class="inline">api/extract.ts</code> to <code class="inline">/var/task/api/extract.js</code> for Node.js ESM execution, the literal
            <code class="inline">.ts</code> import specifier remained un-rewritten inside <code class="inline">extract.js</code>, causing Node ESM resolution to crash because
            <code class="inline">/var/task/src/engine/schema.ts</code> cannot be loaded natively by Vercel's Node runtime. Meanwhile, switching <code class="inline">src/engine/*.ts</code>
            to <code class="inline">.js</code> specifiers would break local <code class="inline">node --experimental-strip-types</code> test/benchmark scripts.
          </p>
        </div>
        <div>
          <h3>Permanent Engineering Fix (Commit <code class="inline">9fb45f5</code>)</h3>
          <p>
            Moved TypeScript handler source cleanly to <code class="inline">src/server/extract.ts</code> (preserving all Zod schemas, rate limits,
            and <code class="inline">../engine/schema.ts</code> imports) and created <code class="inline">scripts/build-api.mjs</code> using <code class="inline">esbuild</code>
            (<code class="inline">bundle: true</code>, <code class="inline">platform: &quot;node&quot;</code>, <code class="inline">target: &quot;node20&quot;</code>, <code class="inline">format: &quot;esm&quot;</code>).
          </p>
          <p>
            Running <code class="inline">npm run build</code> (<code class="inline">npm run build:api &amp;&amp; tsc -b &amp;&amp; vite build</code>) compiles <code class="inline">src/server/extract.ts</code>,
            <code class="inline">src/engine/schema.ts</code>, <code class="inline">types.ts</code>, and <code class="inline">zod</code> into a self-contained ESM function at <code class="inline">api/extract.js</code>
            with zero runtime <code class="inline">.ts</code> imports, while Test 57 + pure Node.js ESM verification validate <code class="inline">POST(Request)</code> directly.
          </p>
        </div>
      </div>
    </div>

    <div class="callout">
      <strong>Verified Cross-Environment Compatibility:</strong> Vite dev middleware (<code class="inline">vite.config.ts</code>), Vitest (<code class="inline">58/58</code>), Node 24 native TypeScript benchmarks (<code class="inline">52/52</code>), and Vercel's production Node.js ESM handler (<code class="inline">api/extract.js</code>) all run cleanly from the exact same shared Zod schemas.
    </div>
  </div>
  {footer(14)}
</section>
""")

# ==================== PAGE 15: TESTING, RELIABILITY, SECURITY & DEPLOYMENT ====================
pages.append(f"""
<section class="page" id="page-15">
  {header(15, "15. Testing, Reliability, Security & Deployment")}
  <div class="page-body">
    {sec_head("SECTION 15", "Verification, Security & Vercel Deployment", "Post-Fix Test Evidence & Credential Hardening")}

    <h2>Latest Verified Automated &amp; Browser Results (Measured After Final Code Edit)</h2>
    <table>
      <thead>
        <tr>
          <th style="width:23%;">Verification Check</th>
          <th style="width:27%;">Command / Environment</th>
          <th style="width:22%;">Measured Result</th>
          <th style="width:28%;">Scope &amp; Distinction</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>TypeScript Check</strong></td>
          <td><code class="inline">npm run typecheck</code> (<code class="inline">tsc --noEmit</code>)</td>
          <td><span class="badge b-teal">0 Errors</span></td>
          <td>Automated check over <code class="inline">src/</code>, <code class="inline">tests/</code>, <code class="inline">scripts/</code>.</td>
        </tr>
        <tr>
          <td><strong>Unit &amp; Regression Suite</strong></td>
          <td><code class="inline">npm test</code> (<code class="inline">vitest run</code>)</td>
          <td><span class="badge b-teal">58 / 58 Passed</span></td>
          <td>Automated (243 ms tests); includes Test 57 testing compiled <code class="inline">api/extract.js</code> <code class="inline">POST</code> + Zod validation.</td>
        </tr>
        <tr>
          <td><strong>Deterministic Benchmark</strong></td>
          <td><code class="inline">npm run benchmark</code></td>
          <td><span class="badge b-teal">52 / 52 (100.0%)</span></td>
          <td>Automated deterministic extractor &amp; gates across <code class="inline">tests/cases.json</code>; does not measure general NLI.</td>
        </tr>
        <tr>
          <td><strong>Hostile &amp; API Failure QA</strong></td>
          <td><code class="inline">node --experimental-strip-types scripts/phase3-qa.ts</code></td>
          <td><span class="badge b-teal">10/10 &bull; 6/6 &bull; 0 Leaks</span></td>
          <td>Automated: 10 hostile inputs, live ranker, 6 <code class="inline">/api/extract</code> fault injections (incl. 429), 0 key/PII/<code class="inline">localhost</code> leaks.</td>
        </tr>
        <tr>
          <td><strong>Production Build &amp; ESM</strong></td>
          <td><code class="inline">npm run build</code> + pure Node ESM test</td>
          <td><span class="badge b-teal">Built 4.92s &bull; ESM OK</span></td>
          <td>Automated: <code class="inline">api/extract.js</code> ESM check (<code class="inline">PURE_NODE_ESM_API_EXTRACT_OK</code>), CSS 22.74 kB, main JS 467.97 kB.</td>
        </tr>
        <tr>
          <td><strong>Break Me Matrix &amp; Live App</strong></td>
          <td><a href="https://briefready-beta-seven.vercel.app/">briefready-beta-seven.vercel.app</a></td>
          <td><span class="badge b-teal">11/11 &bull; HTTP 200 Live</span></td>
          <td>Manual/browser-verified: live <code class="inline">Gemini + Gate</code> extraction, dark/light themes, <code class="inline">390&times;844</code> mobile, 0 console errors.</td>
        </tr>
      </tbody>
    </table>

    <div class="grid-2" style="align-items:start;">
      <div class="figure">
        <img src="assets/12_reliability_matrix.png" alt="Live Pipeline Matrix 11/11 Passing" style="max-height:76mm;">
        <div class="fig-cap"><strong>Fig 15.1 &mdash; In-App Reliability Matrix (11/11):</strong> Live browser execution of fabricated quotes, negation traps, tentative modality, contradictions, prompt injection, actor flips, and numeric inflation.</div>
      </div>

      <div class="card" style="font-size:8pt;">
        <h3>Security, Privacy &amp; Credential Remediation</h3>
        <ul style="font-size:7.8pt;">
          <li><strong>Server-Only Secrets:</strong> <code class="inline">GEMINI_API_KEY</code> is read strictly via <code class="inline">process.env</code> in <code class="inline">api/extract.js</code> / <code class="inline">vite.config.ts</code>; zero <code class="inline">VITE_</code> exposure.</li>
          <li><strong>Incident Remediation:</strong> Removed an accidentally committed key from <code class="inline">.env.example</code> (restored empty placeholder), created gitignored local <code class="inline">.env</code>, verified <code class="inline">.gitignore</code> coverage, and added <code class="inline">AQ.</code> Google API key regex scanning to <code class="inline">scripts/phase3-qa.ts</code>.</li>
          <li><strong>Runtime Safeguards:</strong> 8,000-char UI cap, 32 KB API cap, <code class="inline">&lt;client_request&gt;</code> XML prompt isolation, PII scrubber (<code class="inline">maskPiiBeforeSend</code>), and bounded 30 req/min/IP rate limiter.</li>
          <li><strong>Honest Security Limits:</strong> In-memory rate limits apply per warm serverless container rather than globally across Vercel instances; no product claims perfect security.</li>
        </ul>
      </div>
    </div>

    <div class="callout">
      <strong>GitHub-to-Vercel Deployment:</strong> Public <code class="inline">main</code> integrates cleanly with Vercel via <code class="inline">vercel.json</code> (<code class="inline">framework: &quot;vite&quot;</code>, <code class="inline">outputDirectory: &quot;dist&quot;</code>), giving judges instant no-login public access at <a href="https://briefready-beta-seven.vercel.app/">https://briefready-beta-seven.vercel.app/</a>.
    </div>
  </div>
  {footer(15)}
</section>
""")

# ==================== PAGE 16: COMPLETED FEATURES & KNOWN LIMITATIONS ====================
pages.append(f"""
<section class="page" id="page-16">
  {header(16, "16. Completed Features & Known Limitations")}
  <div class="page-body">
    {sec_head("SECTION 16", "Completed Features Inventory & Honest Limitations", "Verified Round 2 Scope vs. Current Engineering Boundaries")}

    <h2>Structured Inventory of Verified Completed Round 2 Features</h2>
    <table style="font-size:7.9pt;">
      <thead>
        <tr>
          <th style="width:24%;">Subsystem Group</th>
          <th style="width:62%;">Verified Implemented Capabilities (Confirmed in Source &amp; Deployed Build)</th>
          <th style="width:14%;">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. Core Challenge Requirements</strong></td>
          <td>Paste request &amp; 6 realistic presets; immutable side-by-side original quote display; structured extraction across 8 categories; Confirmed / Unclear / Missing / Excluded classification; editable brief + deliverables checklist with <code class="inline">[To be confirmed]</code> locks; prioritized copy-ready questions; zero integrations/login.</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
        <tr>
          <td><strong>2. Evidence Intelligence</strong></td>
          <td>Strict Zod validation; <code class="inline">indexOf</code> offset recomputation; Gate 2 concept, action, numeric, actor, negation, modality, conditional, alternative, relative-date &amp; contradiction guards; Gate Receipts; edit invalidation (<code class="inline">stale_evidence</code>); <code class="inline">compileBrief</code> invariants; PII scrubber; 11 Break Me checks.</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
        <tr>
          <td><strong>3. Scope Simulation</strong></td>
          <td>Scope Collision Lab (<code class="inline">sim_online_ordering</code>, <code class="inline">sim_booking</code>, <code class="inline">sim_payment</code>, <code class="inline">sim_login</code> + AI branches); Scenario A vs. B cards + live interactive previews; A/B/Other/Not Sure resolution; <code class="inline">Propose Option [Unconfirmed]</code>; <code class="inline">assertNotHypothetical()</code> compiler block.</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
        <tr>
          <td><strong>4. Clarification Intelligence</strong></td>
          <td>TS adjacency-list DAG + 3-color DFS validation; domain relevance pruning; greedy marginal-coverage ranking (<code class="inline">P0/P1/P2</code>); parent-child suppression; <strong>Assumption Auction</strong> budget picker; <strong>Silent Assumption Detector</strong> (6 rules); <strong>Client Reply Delta-Patcher</strong> (<code class="inline">reply_offsets</code>).</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
        <tr>
          <td><strong>5. Acceptance &amp; Docs</strong></td>
          <td><strong>Definition-of-Done Compiler</strong> (9 Given–When–Then patterns, untestability gating, <code class="inline">needsReview</code> tracking, Approve/Edit/Reject); 3-tone question copy; Brief Focus Mode &amp; Client View; <code class="inline">.md</code>, <code class="inline">.txt</code>, and Print-to-PDF exports.</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
        <tr>
          <td><strong>6. User Experience</strong></td>
          <td>3-Region Intelligence Studio + Right Contextual Inspector; live 90-term Vagueness Radar; bi-directional X-ray highlighting &amp; Margin Notes; <strong>Scope Time Machine Lite</strong> (20 snapshots); Obsidian Dark &amp; Warm Paper Light; <code class="inline">Ctrl+K</code> Command Palette; responsive mobile layout.</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
        <tr>
          <td><strong>7. Reliability &amp; Deployment</strong></td>
          <td>Stateless Vercel Node ESM <code class="inline">api/extract.js</code> bundle; Gemini <code class="inline">gemini-3.5-flash-lite</code> + 1-repair inside 12s budget; seamless <code class="inline">extractFallback</code> offline mode; opt-in Zod-validated <code class="inline">localStorage</code>; 58/58 Vitest + 52/52 benchmark + live deploy.</td>
          <td><span class="badge b-teal">Complete</span></td>
        </tr>
      </tbody>
    </table>

    <h2>Honest Technical Limitations (Verified in Round 2 Code &amp; Live Testing)</h2>
    <div class="card-red" style="padding:3mm 3.5mm;">
      <ul style="font-size:8.2pt;">
        <li><strong>1. Conservative Gate &amp; Clause-Boundary False Positives:</strong> Because <code class="inline">gate.ts</code> uses deterministic dictionary and punctuation-boundary heuristics, legitimate claims can occasionally be quarantined&mdash;such as the live Case Study false-positive negation trigger when a trailing period caused <code class="inline">getClauseAround()</code> to bleed into the next sentence (<em>&ldquo;We don&rsquo;t need customer accounts&rdquo;</em>).</li>
        <li><strong>2. Heuristic Readiness Score (Not Accuracy %):</strong> The 0–100% Scope Readiness Score strictly reflects weighted coverage across 6 brief pillars (<code class="inline">1.0 / 0.65 / 0.35 / 0.0</code>) with P0/conflict caps; it is a workflow triage indicator, never a statistical confidence score or guarantee of project delivery.</li>
        <li><strong>3. Offline Extraction Depth vs. Gemini:</strong> Deterministic <code class="inline">extractFallback()</code> relies on explicit regex and domain patterns, so freeform phrasing, nested requirements, or novel domains yield fewer records than live <code class="inline">gemini-3.5-flash-lite</code> extraction.</li>
        <li><strong>4. Multilingual &amp; Domain Boundaries:</strong> Code-mixed regional phrasing (e.g., Hinglish outside common tokens), deep multi-clause conditionals, and specialized enterprise domains outside the 17 curated domain concepts still benefit from manual review.</li>
        <li><strong>5. Lightweight Timeline Scope:</strong> Scope Time Machine Lite records read-only snapshots (<code class="inline">max 20</code>); granular field-by-field diffs, rework blast-radius impact tracing, and branch-aware counterfactual question selection remain planned Round 3 upgrades.</li>
      </ul>
    </div>
  </div>
  {footer(16)}
</section>
""")

# ==================== PAGE 17: THREE IMPROVEMENTS FOR ROUND 3 ====================
pages.append(f"""
<section class="page" id="page-17">
  {header(17, "17. Three Major Improvements for Round 3")}
  <div class="page-body">
    {sec_head("SECTION 17", "Three Planned Commitments for Round 3 — The Finish", "Future Engineering Roadmap (Aligned to Submission Form)")}

    <p>
      The following three upgrades are <strong>explicit future commitments for Round 3</strong> (not completed Round 2 capabilities), directly
      targeting the deepest technical limitations uncovered during Round 2 validation and live case-study testing.
    </p>

    <div class="card" style="border-left:3.2pt solid var(--teal);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1mm;">
        <h3 style="margin:0; font-size:9.8pt; color:var(--teal);">Improvement 1 &mdash; Proof-Carrying Brief and Semantic Evidence Firewall</h3>
        <span class="badge b-amber">Planned for Round 3</span>
      </div>
      <div class="grid-2" style="font-size:7.9pt; gap:2.5mm;">
        <div>
          <p><strong>Current Limitation:</strong> Clause boundaries in <code class="inline">getClauseAround()</code> can cross trailing punctuation into neighboring negative sentences (observed in Case Study), and exported briefs lack tamper-evident provenance digests.</p>
          <p><strong>Proposed Implementation:</strong> Upgrade <code class="inline">gate.ts</code> with strict sentence/clause boundary tokenization (fixing trailing-punctuation span edges), clause-scoped negation/modality binding, cross-message (<code class="inline">src_orig</code> vs. <code class="inline">src_reply_N</code>) contradiction matching, and an exportable JSON <strong>Evidence Manifest</strong> hashed with canonical sorting + Web Crypto SHA-256 digest.</p>
        </div>
        <div>
          <p><strong>User Benefit:</strong> Reduces false-positive quarantines on clean client prose while letting freelancers and clients verify that a signed/exported brief matches verified quote receipts.</p>
          <p><strong>Acceptance Criteria:</strong> Zero cross-sentence bleed in trailing-period regression tests; deterministic SHA-256 manifest verification catches any 1-character post-export edit; expanded semantic accuracy benchmark.</p>
          <p><strong>Development Approach:</strong> Build pure TS tokenizer + Web Crypto canonical manifest module with standalone Vitest verification (feasible ~8–10 solo hours).</p>
        </div>
      </div>
    </div>

    <div class="card" style="border-left:3.2pt solid var(--amber);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1mm;">
        <h3 style="margin:0; font-size:9.8pt; color:var(--amber);">Improvement 2 &mdash; Rework Blast Radius and Scope Change Intelligence</h3>
        <span class="badge b-amber">Planned for Round 3</span>
      </div>
      <div class="grid-2" style="font-size:7.9pt; gap:2.5mm;">
        <div>
          <p><strong>Current Limitation:</strong> Scope Time Machine Lite only previews past snapshots in read-only mode; builders cannot inspect exact before/after diffs or see which deliverables, decisions, and DoDs break when a requirement changes.</p>
          <p><strong>Proposed Implementation:</strong> Build a graph traversal impact engine linking <code class="inline">RequirementRecord</code> &harr; <code class="inline">DecisionNode</code> &harr; <code class="inline">AcceptanceCondition</code> &harr; <code class="inline">RankedQuestion</code>. Display crisp structural diffs (<code class="inline">Added / Invalidated / Reopened / DoD Needs Review</code>) and visual dependency impact paths between any two snapshots without fabricating monetary or hour estimates.</p>
        </div>
        <div>
          <p><strong>User Benefit:</strong> Makes the ripple effects of late client changes immediately transparent before the builder agrees to a mid-project revision.</p>
          <p><strong>Acceptance Criteria:</strong> Changing a parent decision or editing a requirement highlights 100% of downstream invalidated deliverables, reopened decisions, and <code class="inline">needsReview</code> DoD conditions across Time Machine diffs.</p>
          <p><strong>Development Approach:</strong> Extend <code class="inline">timeline.ts</code> + <code class="inline">graph.ts</code> with pure diff/reachability functions and interactive visual paths in Overview (~8 solo hours).</p>
        </div>
      </div>
    </div>

    <div class="card" style="border-left:3.2pt solid var(--ink);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1mm;">
        <h3 style="margin:0; font-size:9.8pt; color:var(--ink);">Improvement 3 &mdash; Counterfactual Clarification Optimiser</h3>
        <span class="badge b-amber">Planned for Round 3</span>
      </div>
      <div class="grid-2" style="font-size:7.9pt; gap:2.5mm;">
        <div>
          <p><strong>Current Limitation:</strong> <code class="inline">rankQuestions()</code> optimizes immediate one-step weighted uncertainty coverage without modeling how different possible client answers (Option A vs. Option B) unlock distinct downstream subtrees.</p>
          <p><strong>Proposed Implementation:</strong> Implement branch-aware counterfactual simulation on the decision DAG: for top parent questions, simulate Option A vs. Option B outcomes, compute expected unlocked uncertainty + next-step batch size under each branch, and preview conditional follow-up queues dynamically as answers arrive.</p>
        </div>
        <div>
          <p><strong>User Benefit:</strong> Surfaces high-leverage architectural fork questions earlier and previews exact follow-up branches without extra LLM calls.</p>
          <p><strong>Acceptance Criteria:</strong> Counterfactual lookahead matches exact branch-weighted expectations on multi-level DAG tests and dynamically updates conditional follow-up lists in &lt;5ms.</p>
          <p><strong>Development Approach:</strong> Pure functional rollout over cloned in-memory DAG state (bounded depth &le; 2) inside <code class="inline">rank.ts</code> + Clarifications branch preview (~8 solo hours).</p>
        </div>
      </div>
    </div>
  </div>
  {footer(17)}
</section>
""")

# ==================== PAGE 18: CONCLUSION, CONTRIBUTION & LINKS ====================
pages.append(f"""
<section class="page" id="page-18">
  {header(18, "18. Conclusion, Contributions & Links")}
  <div class="page-body">
    {sec_head("SECTION 18", "Conclusion, Individual Contribution & Disclosures", "Team PC@27 • Final Round 2 Summary")}

    <p>
      <strong>BriefReady &mdash; Intelligence Studio</strong> transforms the official CodeAstra BriefReady challenge from prompt-based summarization into a
      verifiable pre-development engineering discipline. By combining single-call structured Gemini extraction with deterministic verbatim substring
      proof, semantic and negation guards, interactive Scope Collision A/B previews, DAG-compressed Assumption Auctions, Silent Assumption Detection,
      and 1:1 Definition-of-Done compilation, BriefReady ensures builders never silently treat guesses as confirmed scope&mdash;both online and offline.
    </p>

    <h2>Individual Contribution Breakdown (Solo Participant &mdash; Team PC@27)</h2>
    <table style="font-size:7.9pt;">
      <thead><tr><th style="width:28%;">Engineering Workstream</th><th style="width:72%;">Owned Execution by Prajwal Chandak (USN: 1NH25CS532-T)</th></tr></thead>
      <tbody>
        <tr><td><strong>Problem Analysis &amp; Architecture</strong></td><td>Decomposed pre-contract ambiguity risks; designed untrusted-extraction vs. deterministic-compiler separation and TypeScript schemas.</td></tr>
        <tr><td><strong>Algorithms &amp; Verification Core</strong></td><td>Authored verbatim gate pipeline (<code class="inline">gate.ts</code>), 90-term Vagueness Radar, TS DAG + 3-color DFS, greedy ranker, Auction, Silent Assumptions, DoD Compiler, Delta-Patcher, and Time Machine Lite.</td></tr>
        <tr><td><strong>AI Proxy, Full-Stack UI &amp; UX</strong></td><td>Built stateless <code class="inline">/api/extract</code> Gemini proxy, 3-region Intelligence Studio UI, dual dark/light themes, mobile responsive tabs, and Command Palette.</td></tr>
        <tr><td><strong>Testing, Debugging &amp; Deployment</strong></td><td>Wrote 58 Vitest cases, 52 benchmark cases, 11 Break Me checks, QA scripts; diagnosed &amp; fixed Vercel ESM <code class="inline">api/extract.js</code> bundling and credential hygiene.</td></tr>
      </tbody>
    </table>

    <h2>Transparent AI-Assistance &amp; Open-Source Disclosures (General Rules 5 &amp; 7)</h2>
    <div class="card">
      <ul style="font-size:8pt;">
        <li><strong>AI-Assisted Development Disclosure:</strong> Architecture scaffolding, UI refactoring, adversarial debugging, and documentation/report formatting were developed with AI coding assistance (including <strong>Antigravity</strong> and coding assistants) under continuous human architectural direction, verification, and testing. No AI-assisted output was left unverified.</li>
        <li><strong>Runtime AI Service:</strong> Google Gemini <code class="inline">v1beta</code> (<code class="inline">gemini-3.5-flash-lite</code>, <code class="inline">temperature: 0</code>, strict JSON schema) via server-only proxy.</li>
        <li><strong>Open-Source Libraries:</strong> React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, Zod 3.25, Lucide Icons, Vitest 2.1, esbuild 0.25 (plus PyMuPDF/qrcode for report QA).</li>
      </ul>
      <div style="font-size:7.5pt; color:var(--ink-muted); margin-top:1.2mm; border-top:0.6pt solid var(--rule); padding-top:1.2mm;">
        <strong>Technical References:</strong> CodeAstra BriefReady Official Problem Statement &bull; BriefReady Round 1 Proposal (<code class="inline">BriefReady_Codeastra_Round1_Final_Proposal.pdf</code>) &bull; Repository Docs (<code class="inline">README.md</code>, <code class="inline">ARCHITECTURE.md</code>, <code class="inline">TEST_REPORT.md</code>, <code class="inline">DEPLOYMENT.md</code>, <code class="inline">ROUND2_SUBMISSION.md</code>).
      </div>
    </div>

    <!-- Prominent Final Links & QR Footer Block -->
    <div class="grid-2">
      <div class="card-teal" style="display:flex; align-items:center; gap:3.5mm;">
        <div style="padding:1mm; background:#fff; border:0.6pt solid var(--teal-border); border-radius:4px;">
          {QR_LIVE_FOOTER}
        </div>
        <div style="min-width:0;">
          <div style="font-family:'JetBrains Mono',monospace; font-size:7.2pt; font-weight:700; color:var(--teal); text-transform:uppercase;">Live Deployed Application</div>
          <div style="font-size:7.35pt; font-weight:700; margin-top:0.6mm;">
            <a href="https://briefready-beta-seven.vercel.app/">https://briefready-beta-seven.vercel.app/</a>
          </div>
          <div style="font-size:7.3pt; color:var(--ink-2); margin-top:0.8mm;">Zero login &bull; Immediate judge walkthrough</div>
        </div>
      </div>

      <div class="card-white" style="display:flex; align-items:center; gap:3.5mm;">
        <div style="padding:1mm; background:#fff; border:0.6pt solid var(--rule-strong); border-radius:4px;">
          {QR_GITHUB_FOOTER}
        </div>
        <div style="min-width:0;">
          <div style="font-family:'JetBrains Mono',monospace; font-size:7.2pt; font-weight:700; color:var(--ink); text-transform:uppercase;">Public GitHub Repository</div>
          <div style="font-size:7.35pt; font-weight:700; margin-top:0.6mm;">
            <a href="https://github.com/Prajwal-Chandak/Codeastra">https://github.com/Prajwal-Chandak/Codeastra</a>
          </div>
          <div style="font-size:7.3pt; color:var(--ink-2); margin-top:0.8mm;">Team: <strong>PC@27</strong> &bull; Participant: <strong>Prajwal Chandak</strong></div>
        </div>
      </div>
    </div>

    <div style="text-align:center; padding:3.5mm; background:#16181d; color:#ffffff; border-radius:4px; margin-top:auto;">
      <div style="font-size:12pt; font-weight:800; letter-spacing:-0.01em; color:#5eead4;">BriefReady &mdash; Clarity before code.</div>
      <div style="font-size:7.8pt; color:#cbd5e1; margin-top:0.8mm;">
        CodeAstra India 2026 (Round 2: The Build) &bull; Team PC@27 &bull; Prajwal Chandak (1NH25CS532-T) &bull; New Horizon College of Engineering, Bengaluru
      </div>
    </div>
  </div>
  {footer(18)}
</section>
""")

HTML = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>BriefReady — CodeAstra India 2026 Round 2 Final Report</title>
  <style>
{CSS}
  </style>
</head>
<body>
{''.join(pages)}
</body>
</html>
"""

out_html = REPORTS_DIR / "report.html"
out_html.write_text(HTML, encoding="utf-8")
print(f"Wrote {out_html} ({len(pages)} pages, {len(HTML)} chars)")
