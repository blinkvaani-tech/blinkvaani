"""Build a public source release without private runtime data or local weights."""
import json
import os
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
NAME = "BlinkVaani-AI-Final-Year-Project"


def files():
    selected = set()
    for pattern in (
        "*.bat", "*requirements.txt", "README.md", "BLINKVAANI.md", "DEPLOYMENT.md",
        "SECURITY.md", "SEO.md", "SEO-AUDIT.md", "SEO-KEYWORDS.md",
        "SEARCH-CONSOLE-SETUP.md", "PERFORMANCE-REPORT.md",
        "render.yaml", "Dockerfile", ".dockerignore", ".env.example",
        "main.py", "test_model.py", "environment.yml", "BlinkVaani_Study.ipynb", ".gitignore",
    ):
        selected.update(ROOT.glob(pattern))

    folders = {
        "blinkvaani": {".py", ".sql"},
        "tests": {".py"},
        "frontend/src": {".ts", ".tsx"},
        "frontend/functions": {".ts"},
        "frontend/worker": {".ts"},
        "frontend/scripts": {".cjs"},
        "frontend/tests": {".cjs"},
        "frontend/public/chunks": {".js", ".css", ".webp"},
        "assets": {".webp", ".png", ".jpg", ".svg", ".md", ".gitkeep"},
        "notebooks": {".ipynb"},
        ".github/workflows": {".yml"},
    }
    for folder, extensions in folders.items():
        for path in (ROOT / folder).rglob("*"):
            parts = path.relative_to(ROOT).parts
            if path.suffix in extensions and not any(
                (p.startswith(".") and p != ".github") or p == "__pycache__" for p in parts
            ):
                selected.add(path)

    for name in (
        "index.html", "style.css", "workspace.css", "public.css", "app.js",
        "favicon.svg", "favicon.ico", "favicon-48x48.png", "apple-touch-icon.png",
        "android-chrome-192x192.png", "android-chrome-512x512.png", "site.webmanifest", "og-image.png",
    ):
        candidate = ROOT / "frontend" / "public" / name
        if candidate.is_file():
            selected.add(candidate)

    selected.update(
        ROOT / path for path in (
            "blinkvaani/seo_routes.json", "scripts/package_release.py", "scripts/submit_indexnow.py",
            "frontend/package.json", "frontend/package-lock.json",
            "frontend/tsconfig.json", "frontend/wrangler.jsonc", "sample/astronaut.jpg",
        )
    )
    selected.update(
        ROOT / "documentation" / name for name in (
            "ASSET-PROVENANCE.md", "BlinkSpeak-report.pdf", "BlinkSpeak-viva.pptx",
            "BlinkSpeak-walkthrough.mp4", "DEVELOPER-GUIDE.md", "DEVELOPMENT.md",
            "FINAL-REPORT.md", "FRONTEND-NOTICES.txt", "GOOGLE-LOGIN.md", "POSTGRESQL.md",
            "PRESENTATION-GUIDE.md", "PROJECT.md", "SYSTEM-DIAGRAMS.md", "VERIFICATION.md", "VIVA.md",
        )
    )
    for path in selected:
        if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(ROOT):
            raise ValueError(f"Unexpected release path: {path.name}")
        if path.suffix == ".ipynb":
            cells = json.loads(path.read_text(encoding="utf8"))["cells"]
            if any(cell.get("outputs") for cell in cells):
                raise ValueError(f"Clear notebook outputs before packaging: {path.name}")
    return sorted(selected)


def main():
    members = files()
    with tempfile.NamedTemporaryFile(dir=ROOT, suffix=".zip.tmp", delete=False) as temp:
        path = Path(temp.name)
    try:
        with ZipFile(path, "w", ZIP_DEFLATED, compresslevel=6) as archive:
            for file in members:
                archive.write(file, Path(NAME) / file.relative_to(ROOT))
        with ZipFile(path) as archive:
            if archive.testzip():
                raise ValueError("Release archive failed its CRC check.")
        os.replace(path, ROOT / (NAME + ".zip"))
        print(f"Packaged {len(members)} files in {NAME}.zip")
    finally:
        path.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
