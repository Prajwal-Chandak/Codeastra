import subprocess
import sys
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parent.parent
REPORTS_DIR = Path(__file__).resolve().parent
HTML_PATH = REPORTS_DIR / "report.html"
RAW_PDF = REPORTS_DIR / "raw_report.pdf"
FINAL_PDF = ROOT / "BriefReady_CodeAstra_Round2_Final_Report.pdf"
QA_DIR = REPORTS_DIR / "qa_pages"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

# 1. Generate HTML
subprocess.run([sys.executable, str(REPORTS_DIR / "generate_report.py")], check=True)

# 2. Render HTML -> raw PDF via Chrome Headless
cmd = [
    CHROME,
    "--headless=new",
    "--disable-gpu",
    "--allow-file-access-from-files",
    "--no-pdf-header-footer",
    f"--print-to-pdf={RAW_PDF}",
    HTML_PATH.as_uri(),
]
subprocess.run(cmd, check=True)

# 3. Post-process with PyMuPDF: Metadata, Bookmarks (TOC), Link Audit, PNG QA export
doc = pymupdf.open(RAW_PDF)
print(f"Rendered PDF pages: {len(doc)}")

toc = [
    [1, "01. Cover & Submission Details", 1],
    [1, "02. Executive Summary", 2],
    [1, "03. Problem Statement & Challenges", 3],
    [1, "04. Evolution: Round 1 vs. Round 2", 4],
    [1, "05. Complete Product Workflow", 5],
    [1, "06. Technical Architecture & Stack", 6],
    [1, "07. Innovation 1: Evidence-Locked Requirement Compiler", 7],
    [1, "08. Innovation 2: Parallel Scope Simulator & Collision Lab", 8],
    [1, "09. Innovation 3: Clarification Engine & Assumption Auction", 9],
    [1, "10. Additional Innovations: Silent Assumptions & DoD Compiler", 10],
    [1, "11. Scope Time Machine Lite & Supporting Capabilities", 11],
    [1, "12. Intelligence Studio UI/UX Architecture", 12],
    [1, "13. End-to-End Practical Case Study (Live App)", 13],
    [1, "14. Algorithms, Efficiency & Vercel Deployment Fix", 14],
    [1, "15. Testing, Reliability, Security & Deployment", 15],
    [1, "16. Completed Features Inventory & Known Limitations", 16],
    [1, "17. Three Major Commitments for Round 3", 17],
    [1, "18. Conclusion, Contribution & Official Links", 18],
]
doc.set_toc(toc[: len(doc)])

# Add clickable internal LINK_GOTO annotations on Page 1 Contents table entries
p1 = doc[0]
for title_prefix, target_page_1idx in [
    ("02. Executive Summary", 2),
    ("03. Problem Statement", 3),
    ("04. Evolution: Round 1 vs. Round 2", 4),
    ("05. Complete End-to-End Product Workflow", 5),
    ("06. Hybrid System Architecture & Stack", 6),
    ("07. Innovation 1: Evidence-Locked Compiler", 7),
    ("08. Innovation 2: Scope Collision Lab", 8),
    ("09. Innovation 3: Clarification Engine & Auction", 9),
    ("10. Silent Assumptions & DoD Compiler", 10),
    ("11. Time Machine Lite & Supporting Modules", 11),
    ("12. Intelligence Studio UI/UX Design", 12),
    ("13. End-to-End Live Practical Case Study", 13),
    ("14. Algorithms, Efficiency & Vercel Fix", 14),
    ("15. Testing, Security & Deployment", 15),
    ("16. Completed Inventory & Limitations", 16),
    ("17. Three Commitments for Round 3", 17),
    ("18. Conclusion, Contributions & Disclosures", 18),
    ("01. Cover & Verified Submission Dossier", 1),
]:
    rects = p1.search_for(title_prefix)
    if rects:
        r = rects[0]
        # Expand rect slightly horizontally to cover the row label + page number cleanly
        wide_r = pymupdf.Rect(r.x0 - 2, r.y0 - 1, r.x0 + 235, r.y1 + 1)
        p1.insert_link({
            "kind": pymupdf.LINK_GOTO,
            "from": wide_r,
            "page": target_page_1idx - 1,
            "to": pymupdf.Point(0, 0),
        })

doc.set_metadata({
    "title": "BriefReady — Intelligence Studio | CodeAstra India 2026 Round 2 Final Report",
    "author": "Prajwal Chandak (Team PC@27, USN: 1NH25CS532-T)",
    "subject": "CodeAstra India 2026 — Round 2 Final Implementation Report",
    "keywords": "BriefReady, CodeAstra India 2026, Scope Intelligence, Intelligence Studio, PC@27",
})

doc.save(FINAL_PDF, garbage=4, deflate=True)
doc.close()

# Re-open saved final PDF to verify links and render every page for inspection
final_doc = pymupdf.open(FINAL_PDF)
QA_DIR.mkdir(parents=True, exist_ok=True)
for old in QA_DIR.glob("*.png"):
    old.unlink()

uri_links = []
internal_links = 0
for i, page in enumerate(final_doc):
    links = page.get_links()
    for ln in links:
        if "uri" in ln:
            uri_links.append((i + 1, ln["uri"]))
        elif ln.get("kind") == pymupdf.LINK_GOTO:
            internal_links += 1
    pix = page.get_pixmap(dpi=135)
    pix.save(QA_DIR / f"page_{i+1:02d}.png")

print(f"Final PDF saved: {FINAL_PDF} ({FINAL_PDF.stat().st_size / 1024:.1f} KB)")
print(f"Total pages: {len(final_doc)} | TOC entries: {len(final_doc.get_toc())}")
print(f"Internal links: {internal_links} | External URI links ({len(uri_links)}):")
for pg, u in uri_links:
    print(f"  Page {pg:02d}: {u}")
