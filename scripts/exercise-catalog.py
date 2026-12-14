"""Generate both printable editions from the curriculum the practice page uses."""

import argparse
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab import rl_config
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Flowable, Paragraph, Table, TableStyle

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/catalog"
SITE = "https://s-l-a-k-e-r.github.io/CODEX_C/"
W, H = A4
M = 38
WIDTH = W - 2 * M
INK, MUTED, BLUE, TEAL, GOLD = "#172D40", "#425D70", "#225994", "#0B6A64", "#895D13"
RULE, PAPER = "#CBDAE2", "#F1F5F8"
FENCE = chr(96) * 3

# Vite resolves the same curriculum imports and French overlays as the app.
# Serialize public teaching data only. Reference solutions live in separate fixtures.
EXPORT = """
import { createServer } from 'vite';
const server = await createServer({ configFile: false, logLevel: 'error',
    server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
try {
    const { courses } = await server.ssrLoadModule('/src/data/curriculum.ts');
    process.stdout.write(JSON.stringify(courses));
} finally { await server.close(); }
"""


def para(value, size=9.6, *, bold=False, color=INK, leading=None, markup=False):
    style = ParagraphStyle(
        "text",
        fontName="BodyBold" if bold else "Body",
        fontSize=size,
        leading=leading or size * 1.4,
        textColor=color,
    )
    return Paragraph(value if markup else escape(value).replace("\n", "<br/>"), style)


class CodeLines(Flowable):
    """Preserve whitespace and wrap long lines by their printed character width."""

    def __init__(self, value, size=8):
        super().__init__()
        self.value = value
        self.size = size

    def wrap(self, available, _height):
        char_width = pdfmetrics.stringWidth("M", "Mono", self.size)
        capacity = max(1, int(available / char_width))
        self.lines = []
        for line in self.value.removesuffix("\n").expandtabs(4).split("\n"):
            self.lines.append(line[:capacity])
            remaining = line[capacity:]
            while remaining:
                self.lines.append("↪ " + remaining[: max(1, capacity - 2)])
                remaining = remaining[max(1, capacity - 2) :]
        self.height = len(self.lines) * (self.size + 2.5)
        return available, self.height

    def draw(self):
        self.canv.setFont("Mono", self.size)
        self.canv.setFillColor(INK)
        for i, line in enumerate(self.lines):
            self.canv.drawString(0, self.height - self.size - i * (self.size + 2.5), line)


def table(rows, widths, *, grid=False, panel=False, padding=5):
    commands = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), padding),
        ("RIGHTPADDING", (0, 0), (-1, -1), padding),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]
    if grid:
        commands += [
            ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, PAPER]),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4, RULE),
        ]
    if panel:
        commands.append(("BACKGROUND", (0, 0), (-1, -1), PAPER))
    return Table(rows, colWidths=widths, style=TableStyle(commands))


def section(text):
    return para(text, 10.1, bold=True, color=TEAL)


def link(label, anchor):
    return f'<link href="#{escape(anchor)}" color="{BLUE}">{escape(label)}</link>'


def jump(label, dest):
    return para(link(label, dest), 9, markup=True)


def height(item, width=WIDTH):
    return item.wrap(width, H)[1]


class Edition:
    def __init__(self, language, course):
        self.language, self.course = language, course
        self.fr = language == "fr"
        self.chapters = course["chapters"]
        self.tasks = {e["id"]: e for e in course["exercises"]}
        self.gold = {e["base"]: e for e in self.tasks.values() if e["base"]}
        self.groups = {}
        self.pages = []
        self.page_of = {}
        self.add_page("overview", "overview")
        for ch in self.chapters:
            key = ch["id"]
            self.add_page("chapter", "ch-" + key, ch)
            hints = json.loads(
                (ROOT / "src/data/hints" / (key + ".json")).read_text(encoding="utf-8")
            )
            bases = [e for e in self.tasks.values() if e["chapter"] == key and e["kind"] != "gold"]
            bases.sort(key=lambda e: (e.get("finale", False), e["kind"] == "optional"))
            self.groups[key] = bases
            for base in bases:
                for e in (base, self.gold[base["id"]]):
                    self.exercise_pages(e, ch, hints[e["id"]][language])
        for p in course["projects"]:
            self.add_page("project", "project-" + p["id"], p)

    def tr(self, en, fr):
        return fr if self.fr else en

    def add_page(self, kind, key, *data):
        self.page_of[key] = len(self.pages) + 1
        self.pages.append((kind, key, data))

    def role(self, e):
        if e.get("finale") and e["kind"] == "core":
            return self.tr("Finale", "Défi final")
        return {
            "optional": self.tr("Side quest", "Facultatif"),
            "core": self.tr("Core", "Parcours"),
            "gold": self.tr("Gold", "Or"),
        }[e["kind"]]

    def title(self, data):
        return para(data, 23, bold=True, leading=28)

    def starter(self, files):
        rows = []
        for name, body in files.items():
            rows.append([para(name, 8.5, bold=True, color=BLUE), CodeLines(body, 8)])
        return table(rows, [68, WIDTH - 68], panel=True, padding=7)

    def examples(self, e, width):
        label = self.tr("Input", "Entrée")
        output = self.tr("Expected output", "Sortie attendue")
        rows = [
            [para("#", 7.8, bold=True), para(label, 7.8, bold=True), para(output, 7.8, bold=True)]
        ]
        for i, test in enumerate(e["tests"], 1):
            cells = []
            for field in ("input", "output"):
                value = test[field]
                cells.append(
                    CodeLines(value, 7.6)
                    if value
                    else para(self.tr("(empty)", "(vide)"), 7.8, color=MUTED)
                )
            rows.append([para(str(i), 7.8, color=MUTED), *cells])
        return table(rows, [18, (width - 18) * 0.46, (width - 18) * 0.54], grid=True, padding=3)

    def hint_blocks(self, hints):
        rows = []
        for i, hint in enumerate(hints, 1):
            blocks = []
            pieces = re.split(FENCE + r"c\n(.*?)\n" + FENCE + "\n?", hint, flags=re.DOTALL)
            for n, piece in enumerate(pieces):
                if piece.strip():
                    blocks.append(CodeLines(piece, 7.8) if n % 2 else para(piece.strip(), 9.1))
            rows.append([para(str(i), 9, bold=True, color=TEAL), blocks])
        return rows

    def exercise_pages(self, e, ch, hints):
        key = e["id"]
        twin = self.tasks[e["base"]] if e["base"] else self.gold[key]
        twin_label = (
            self.tr("Original", "Défi d’origine")
            if e["base"]
            else self.tr("Gold extension", "Version or")
        )
        items = [
            self.title(e["title"]),
            jump(twin_label + "  ·  " + twin["title"], twin["id"]),
            para(e["brief"], 11),
            table(
                [
                    [section(self.tr("Input", "Entrée")), para(e["input"])],
                    [section(self.tr("Output", "Sortie")), para(e["output"])],
                ],
                [64, WIDTH - 64],
                panel=True,
            ),
        ]
        left = WIDTH * 0.45
        right = WIDTH - left - 12
        cases = self.examples(e, left)
        hint_table = table(self.hint_blocks(hints), [16, right - 16], padding=2)
        items.append(
            table(
                [
                    [
                        [section(self.tr("Published cases", "Cas de test")), cases],
                        "",
                        [section(self.tr("Progressive hints", "Indices progressifs")), hint_table],
                    ]
                ],
                [left, 12, right],
                padding=0,
            )
        )
        start = table(
            [
                [
                    [
                        section(self.tr("Starter files", "Fichiers de départ")),
                        self.starter(e["starter"]),
                    ]
                ]
            ],
            [WIDTH],
            padding=0,
        )
        items.append(start)
        # Keep each section intact. New content may need a continuation page.
        groups = [[]]
        space = H - 136
        for item in items:
            need = height(item) + 10
            if need > H - 136:
                raise ValueError(f"{key}: section exceeds a printable page")
            if need > space:
                groups.append([])
                space = H - 136
            groups[-1].append(item)
            space -= need
        for n, group in enumerate(groups):
            self.add_page("exercise", key if not n else f"{key}-part-{n+1}", e, ch, group, n)

    def draw(self):
        path = OUT / f"CODEX_C_Exercises_{self.language.upper()}.pdf"
        c = Canvas(
            str(path),
            pagesize=A4,
            invariant=1,
            pageCompression=1,
            lang="fr-FR" if self.fr else "en",
        )
        c.setTitle(self.tr("CODEX C · Exercise catalog", "CODEX C · Catalogue des exercices"))
        c.setCreator("CODEX C")
        c.setAuthor("CODEX C · Simon Céleste Vandamme")
        for number, (kind, key, data) in enumerate(self.pages, 1):
            c.bookmarkPage(key)
            top = self.tr("Exercise catalog", "Catalogue des exercices")
            c.setFillColor(INK)
            c.rect(0, H - 5, W, 5, stroke=0, fill=1)
            c.setFont("BodyBold", 10)
            c.drawString(M, H - 32, "CODEX C")
            c.setFillColor(MUTED)
            c.setFont("Body", 8.5)
            c.drawRightString(W - M, H - 32, top + "   /   " + self.language.upper())
            c.setStrokeColor(RULE)
            c.line(M, 37, W - M, 37)
            c.setFont("Body", 8)
            c.drawString(M, 23, self.tr("Chapter index", "Sommaire des chapitres"))
            c.linkRect("", "overview", (M, 18, M + 110, 34), relative=0, thickness=0)
            c.drawRightString(W - M, 23, f"{number} / {len(self.pages)}")
            if kind == "overview":
                title, level, items = top, 0, self.overview()
                kicker = self.tr("C17  /  CLASSROOM EDITION", "C17  /  ÉDITION ENSEIGNEMENT")
            elif kind == "chapter":
                (ch,) = data
                title, level, items = ch["title"], 0, self.chapter(ch)
                kicker = self.tr("CHAPTER ", "CHAPITRE ") + f"{self.chapters.index(ch)+1:02d}"
            elif kind == "exercise":
                e, ch, items, part = data
                title, level = e["title"], 2 if e["base"] else 1
                kicker = ch["title"] + "   /   " + self.role(e)
                if part:
                    kicker += "   /   " + self.tr("continued", "suite")
                    items = [para(title, 14, bold=True)] + items
                self.external(c, e["id"])
            else:
                (p,) = data
                title, level, items = p["title"], 0, self.project(p)
                kicker = self.tr("OPEN PROJECT", "PROJET LIBRE")
                self.external(c, "project:" + p["id"])
            if kind != "exercise" or not data[-1]:
                c.addOutlineEntry(title, key, level, closed=True)
            c.setFont("BodyBold", 9)
            c.setFillColor(TEAL)
            c.drawString(M, H - 64, kicker)
            y = H - 76
            for item in items:
                h = height(item)
                y -= h
                if y < 43:
                    raise ValueError(f"Page {number} ({key}) overlaps its footer at {y:.1f}")
                item.drawOn(c, M, y)
                y -= 10
            c.showPage()
        c.save()
        print(f"{path.name} · {len(self.tasks)} exercises · {len(self.pages)} pages")

    def external(self, c, key):
        caption = self.tr("Open workspace", "Ouvrir l’atelier")
        c.setFont("Body", 8)
        c.setFillColor(BLUE)
        c.drawCentredString(W / 2, 23, caption)
        c.linkURL(SITE + "#workspace/" + key, (W / 2 - 55, 17, W / 2 + 55, 34), thickness=0)

    def overview(self):
        counts = Counter(e["kind"] for e in self.tasks.values())
        top = self.tr("Exercise catalog", "Catalogue des exercices")
        desc = self.tr(
            "Select a chapter to see its exercise pairs. Each worksheet contains the task, every published test case, three hints and the starter files. In code and examples, ↪ continues a long line.",
            "Choisis un chapitre pour voir ses exercices et leurs versions or. Chaque fiche regroupe l’énoncé, tous les cas de test publiés, trois indices et les fichiers de départ. Dans le code et les exemples, ↪ indique la suite d’une ligne longue.",
        )
        stats = [
            ("core", self.tr("Core, incl. finales", "Parcours, finales incluses")),
            ("optional", self.tr("Optional", "Facultatifs")),
            ("gold", self.tr("Gold", "Or")),
        ]
        cells = [
            [
                para(str(len(self.tasks)), 21, bold=True, color=BLUE),
                para(self.tr("Exercises", "Exercices"), 8.5),
            ]
        ]
        cells += [
            [para(str(counts[key]), 21, bold=True, color=BLUE), para(label, 8.5)]
            for key, label in stats
        ]
        rows = []
        for i, ch in enumerate(self.chapters, 1):
            bases = self.groups[ch["id"]]
            rows.append(
                [
                    para(f"{i:02d}", 8.5, color=MUTED),
                    jump(ch["title"], "ch-" + ch["id"]),
                    para(str(len(bases) * 2), 8.5),
                    para(str(self.page_of["ch-" + ch["id"]]), 8.5),
                ]
            )
        headings = ["", self.tr("Chapter", "Chapitre"), self.tr("Exercises", "Exercices"), "Page"]
        rows.insert(0, [para(s, 8, bold=True) for s in headings])
        projects = self.tr("Open projects", "Projets libres")
        project_links = "   ·   ".join(
            link(p["title"], "project-" + p["id"]) for p in self.course["projects"]
        )
        return [
            self.title(top),
            para(desc, 11),
            table([cells], [WIDTH / 4] * 4, panel=True, padding=8),
            table(rows, [26, WIDTH - 122, 60, 36], grid=True),
            section(projects),
            para(project_links, 9.5, markup=True),
            para(
                self.tr(
                    "Teaching materials by CODEX C. Course credits and source notes are available in the repository.",
                    "Supports pédagogiques de CODEX C. Les crédits et les références du cours figurent dans le dépôt.",
                ),
                8,
                color=MUTED,
            ),
            para(
                '<link href="https://github.com/S-L-A-K-E-R/CODEX_C/blob/main/ATTRIBUTION.md" color="'
                + BLUE
                + '">github.com/S-L-A-K-E-R/CODEX_C · '
                + self.tr("Course credits", "Crédits pédagogiques")
                + "</link>",
                8,
                markup=True,
            ),
        ]

    def chapter(self, ch):
        rows = [
            [
                para(v, 8.5, bold=True)
                for v in [
                    self.tr("Path", "Parcours"),
                    self.tr("Exercise", "Exercice"),
                    self.tr("Gold extension", "Version or"),
                ]
            ]
        ]
        for base in self.groups[ch["id"]]:
            gold = self.gold[base["id"]]

            def entry(e):
                return [
                    jump(e["title"] + f'   ·   p. {self.page_of[e["id"]]}', e["id"]),
                    para(e["brief"], 8.1, color=MUTED),
                ]

            rows.append(
                [
                    para(self.role(base), 8, bold=True, color=GOLD if base.get("finale") else TEAL),
                    entry(base),
                    entry(gold),
                ]
            )
        return [
            self.title(ch["title"]),
            para(ch["subtitle"], 12),
            para("  ·  ".join(ch["concepts"]), 10, color=BLUE),
            table(rows, [66, (WIDTH - 66) / 2, (WIDTH - 66) / 2], grid=True),
            para(
                self.tr(
                    "Complete the first core challenge to open the side quests. Each completed original opens its own gold extension. The finale unlocks after all three regular core challenges.",
                    "Termine le premier exercice du parcours pour ouvrir les défis facultatifs. Chaque exercice réussi débloque sa version or. Le défi final s’ouvre après les trois exercices du parcours.",
                ),
                9,
                color=MUTED,
            ),
        ]

    def project(self, p):
        rows = [
            [para(f"{i:02d}", 9, bold=True, color=TEAL), para(s, 10)]
            for i, s in enumerate(p["deliverables"], 1)
        ]
        return [
            self.title(p["title"]),
            para(p["description"], 12),
            para(
                "  ·  ".join(c["title"] for c in self.chapters if c["id"] in p["chapters"]),
                9.5,
                color=BLUE,
            ),
            section(self.tr("Milestones", "Étapes")),
            table(rows, [30, WIDTH - 30], grid=True),
            section(self.tr("Starter file", "Fichier de départ")),
            self.starter({"main.c": p["starter"]}),
        ]


def main():
    rl_config.useA85 = 0
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--font-dir",
        type=Path,
        default=Path("/usr/share/fonts/truetype/dejavu"),
        help="Directory containing DejaVuSans, DejaVuSans-Bold and DejaVuSansMono TTF files",
    )
    args = parser.parse_args()
    for alias, name in [
        ("Body", "DejaVuSans"),
        ("BodyBold", "DejaVuSans-Bold"),
        ("Mono", "DejaVuSansMono"),
    ]:
        pdfmetrics.registerFont(TTFont(alias, str(args.font_dir / (name + ".ttf"))))
    data = subprocess.run(
        ["node", "--input-type=module", "-e", EXPORT], cwd=ROOT, check=True, stdout=subprocess.PIPE
    )
    OUT.mkdir(parents=True, exist_ok=True)
    for lang, course in json.loads(data.stdout).items():
        Edition(lang, course).draw()


if __name__ == "__main__":
    main()
