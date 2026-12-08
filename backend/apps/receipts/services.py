"""ClassPay Next-Gen Receipt Generation Utilities.

Drop this module into the Django app containing the Receipt model.
Generates a modern, fintech-grade single-page A5 PDF receipt featuring:
- Obsidian hero banner with vector micro-dot matrix & bespoke brand emblem
- Overlapping wallet-pass amount card with emerald settlement pill
- Ticket-style perforated divider with die-cut side notches
- Bento-style typography grid & cryptographic verification QR card
"""

import io
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from html import escape

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A5
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate,
    Flowable,
    Frame,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

from .models import Receipt


# ---------------------------------------------------------------------------
# Modern Fintech Palette (Obsidian, Electric Indigo & Emerald)
# ---------------------------------------------------------------------------
OBSIDIAN = colors.HexColor("#090D16")       # Ultra-dark hero canvas
OBSIDIAN_CARD = colors.HexColor("#131A29")  # Elevated dark pill fill
OBSIDIAN_LINE = colors.HexColor("#1E293B")  # Subtle dark border
INDIGO = colors.HexColor("#4F46E5")         # Brand electric accent
SKY_GLOW = colors.HexColor("#38BDF8")       # Highlight accent
EMERALD = colors.HexColor("#10B981")        # Verified status green
EMERALD_DARK = colors.HexColor("#047857")   # Deep emerald text
EMERALD_BG = colors.HexColor("#ECFDF5")     # Soft emerald pill fill
EMERALD_BD = colors.HexColor("#A7F3D0")     # Emerald pill stroke
INK = colors.HexColor("#0F172A")            # Primary dark ink
SLATE = colors.HexColor("#475569")          # Secondary body text
MUTED = colors.HexColor("#94A3B8")          # Eyebrow labels
HAIRLINE = colors.HexColor("#E2E8F0")       # Crisp 0.5pt dividers
SURFACE = colors.HexColor("#F8FAFC")        # Soft card background
WHITE = colors.white


# ---------------------------------------------------------------------------
# Concurrency-Safe Receipt Numbering
# ---------------------------------------------------------------------------
def generate_receipt_number():
    """Generate a sequential, concurrency-safe receipt number for the current year."""
    year_code = str(timezone.now().year)[-2:]
    prefix = f"RCP-{year_code}"

    with transaction.atomic():
        last = (
            Receipt.objects.select_for_update()
            .filter(receipt_number__startswith=prefix)
            .order_by("-receipt_number")
            .first()
        )
        next_number = int(last.receipt_number[len(prefix):]) + 1 if last else 1
        return f"{prefix}{next_number:06d}"


@transaction.atomic
def issue_receipt(payment):
    """Return the existing receipt for a payment, or atomically issue a new one."""
    existing = Receipt.objects.filter(payment=payment).first()
    if existing:
        return existing

    return Receipt.objects.create(
        payment=payment,
        receipt_number=generate_receipt_number(),
    )


# ---------------------------------------------------------------------------
# Amount in Words
# ---------------------------------------------------------------------------
ONES = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
    "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
    "Sixteen", "Seventeen", "Eighteen", "Nineteen",
]
TENS = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
]


def _below_1000(number):
    number = int(number)
    if number <= 0:
        return ""
    if number < 20:
        return ONES[number]
    if number < 100:
        return TENS[number // 10] + (f" {ONES[number % 10]}" if number % 10 else "")
    remainder = number % 100
    return ONES[number // 100] + " Hundred" + (f" {_below_1000(remainder)}" if remainder else "")


def _integer_to_words(number):
    number = int(number)
    if number == 0:
        return "Zero"
    if number < 0:
        return "Minus " + _integer_to_words(abs(number))

    scales = (
        (1_000_000_000_000, "Trillion"),
        (1_000_000_000, "Billion"),
        (1_000_000, "Million"),
        (1_000, "Thousand"),
    )
    parts = []
    remainder = number

    for scale_value, scale_name in scales:
        quantity, remainder = divmod(remainder, scale_value)
        if quantity:
            parts.append(f"{_integer_to_words(quantity)} {scale_name}")

    if remainder:
        parts.append(_below_1000(remainder))
    return " ".join(parts)


def amount_to_words(amount):
    """Convert a monetary amount to Ghana Cedis/Pesewas in words."""
    try:
        value = Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except (InvalidOperation, TypeError, ValueError):
        raise ValueError(f"Invalid monetary amount: {amount!r}")

    negative = value < 0
    value = abs(value)
    cedis = int(value)
    pesewas = int((value - Decimal(cedis)) * 100)

    words = f"{_integer_to_words(cedis)} Ghana Cedis"
    if pesewas:
        words += f" and {_integer_to_words(pesewas)} Pesewas"
    if negative:
        words = "Minus " + words
    return words + " Only"


# ---------------------------------------------------------------------------
# Custom Vector Flowables
# ---------------------------------------------------------------------------
class ModernCard(Flowable):
    """Elevated container with rounded corners, crisp stroke, and subtle shadow."""

    def __init__(
        self,
        inner_flowable,
        width,
        bg_color=WHITE,
        border_color=HAIRLINE,
        border_width=0.65,
        radius=7,
        pad_x=11,
        pad_y=9,
        shadow=False,
    ):
        super().__init__()
        self.inner = inner_flowable
        self.width = width
        self.bg_color = bg_color
        self.border_color = border_color
        self.border_width = border_width
        self.radius = radius
        self.pad_x = pad_x
        self.pad_y = pad_y
        self.shadow = shadow
        self._inner_w = width - (2 * pad_x)
        _, self._inner_h = self.inner.wrap(self._inner_w, 1000)
        self.height = self._inner_h + (2 * pad_y)

    def wrap(self, availWidth, availHeight):
        _, self._inner_h = self.inner.wrap(self._inner_w, availHeight)
        self.height = self._inner_h + (2 * self.pad_y)
        return self.width, self.height

    def draw(self):
        c = self.canv
        c.saveState()

        if self.shadow:
            c.setFillColor(colors.Color(0.06, 0.09, 0.16, alpha=0.045))
            c.roundRect(1.2, -1.5, self.width, self.height, self.radius, stroke=0, fill=1)

        c.setFillColor(self.bg_color)
        if self.border_color and self.border_width > 0:
            c.setStrokeColor(self.border_color)
            c.setLineWidth(self.border_width)
        else:
            c.setStrokeColor(colors.transparent)
            c.setLineWidth(0)

        c.roundRect(
            0,
            0,
            self.width,
            self.height,
            self.radius,
            stroke=1 if (self.border_color and self.border_width > 0) else 0,
            fill=1,
        )
        self.inner.drawOn(c, self.pad_x, self.pad_y)
        c.restoreState()


class TicketPerforation(Flowable):
    """Fintech ticket-style perforated divider with die-cut side notches."""

    def __init__(self, width, bg_color=WHITE, line_color=HAIRLINE):
        super().__init__()
        self.width = width
        self.height = 6 * mm
        self.bg_color = bg_color
        self.line_color = line_color

    def draw(self):
        c = self.canv
        c.saveState()
        mid_y = self.height / 2.0

        # Dashed perforation line
        c.setStrokeColor(self.line_color)
        c.setLineWidth(0.75)
        c.setDash(3, 3)
        c.line(3 * mm, mid_y, self.width - 3 * mm, mid_y)
        c.setDash()

        # Left & Right subtle semicircular ticket notches
        notch_r = 2.2 * mm
        c.setFillColor(SURFACE)
        c.setStrokeColor(self.line_color)
        c.setLineWidth(0.6)
        c.circle(0, mid_y, notch_r, stroke=1, fill=1)
        c.circle(self.width, mid_y, notch_r, stroke=1, fill=1)

        # Mask outer halves of circles so they look like inward cut-outs
        c.setFillColor(self.bg_color)
        c.rect(-notch_r - 1, mid_y - notch_r - 1, notch_r + 1, (notch_r * 2) + 2, stroke=0, fill=1)
        c.rect(self.width, mid_y - notch_r - 1, notch_r + 1, (notch_r * 2) + 2, stroke=0, fill=1)

        c.restoreState()


class ObsidianHeroBanner(Flowable):
    """Full-bleed dark fintech top header with geometric dot-matrix & brand mark."""

    def __init__(self, page_width, margin_x, receipt_number):
        super().__init__()
        self.page_width = page_width
        self.margin_x = margin_x
        self.width = page_width - (2 * margin_x)
        self.height = 33 * mm
        self.receipt_number = receipt_number

    def draw(self):
        c = self.canv
        c.saveState()

        # Shift left by margin_x to draw full-bleed across the top of the A5 page
        c.translate(-self.margin_x, 0)

        # Main Obsidian background
        c.setFillColor(OBSIDIAN)
        c.rect(0, 0, self.page_width, self.height, stroke=0, fill=1)

        # Subtle modern geometric accent glow (top-right vector arcs)
        c.setStrokeColor(colors.Color(0.22, 0.74, 0.97, alpha=0.08))
        c.setLineWidth(14)
        c.circle(self.page_width - 10 * mm, self.height - 2 * mm, 24 * mm, stroke=1, fill=0)
        c.setStrokeColor(colors.Color(0.31, 0.27, 0.90, alpha=0.10))
        c.setLineWidth(8)
        c.circle(self.page_width - 10 * mm, self.height - 2 * mm, 14 * mm, stroke=1, fill=0)

        # Subtle micro-dot matrix on the right half
        c.setFillColor(colors.Color(1, 1, 1, alpha=0.07))
        for gx in range(int(self.page_width * 0.55), int(self.page_width - 8 * mm), 9):
            for gy in range(10, int(self.height - 8), 9):
                c.circle(gx, gy, 0.55, stroke=0, fill=1)

        # Bottom gradient-style accent strip (Indigo -> Emerald)
        c.setFillColor(INDIGO)
        c.rect(0, 0, self.page_width * 0.65, 2.2, stroke=0, fill=1)
        c.setFillColor(EMERALD)
        c.rect(self.page_width * 0.65, 0, self.page_width * 0.35, 2.2, stroke=0, fill=1)

        # Inner content alignment
        left_x = self.margin_x
        right_x = self.page_width - self.margin_x
        top_y = self.height - 9.5 * mm

        # Brand Emblem (Rounded Indigo/Emerald square with stylized 'C')
        badge_s = 9.5 * mm
        badge_y = top_y - badge_s + 2 * mm
        c.setFillColor(INDIGO)
        c.roundRect(left_x, badge_y, badge_s, badge_s, 2.4 * mm, stroke=0, fill=1)

        c.setStrokeColor(WHITE)
        c.setLineWidth(1.6)
        c.setLineCap(1)
        c.arc(left_x + 2.2 * mm, badge_y + 2.2 * mm, left_x + 7.3 * mm, badge_y + 7.3 * mm, 42, 276)
        c.setFillColor(EMERALD)
        c.circle(left_x + 6.9 * mm, badge_y + 4.75 * mm, 1.0 * mm, stroke=0, fill=1)

        # Brand Name & Descriptor
        brand_x = left_x + badge_s + 3.2 * mm
        c.setFillColor(WHITE)
        c.setFont("Helvetica-Bold", 15.5)
        c.drawString(brand_x, badge_y + 4.9 * mm, "ClassPay")

        c.setFillColor(colors.HexColor("#94A3B8"))
        c.setFont("Helvetica", 7.2)
        c.drawString(brand_x, badge_y + 1.1 * mm, "Digital Collections & Ledger")

        # Right: Official Receipt Label + Dark Frosted Pill for Receipt No.
        c.setFillColor(SKY_GLOW)
        c.setFont("Helvetica-Bold", 6.5)
        c.drawRightString(right_x, badge_y + 6.8 * mm, "OFFICIAL PAYMENT RECEIPT")

        pill_w = 34 * mm
        pill_h = 6.2 * mm
        pill_x = right_x - pill_w
        pill_y = badge_y - 0.5 * mm
        c.setFillColor(OBSIDIAN_CARD)
        c.setStrokeColor(OBSIDIAN_LINE)
        c.setLineWidth(0.7)
        c.roundRect(pill_x, pill_y, pill_w, pill_h, 3.1 * mm, stroke=1, fill=1)

        c.setFillColor(WHITE)
        c.setFont("Courier-Bold", 9.8)
        c.drawCentredString(pill_x + (pill_w / 2.0), pill_y + 1.8 * mm, self.receipt_number)

        c.restoreState()


class SecuritySeal(Flowable):
    """Minimalist geometric authenticity seal drawn next to QR details."""

    def __init__(self, size=14 * mm):
        super().__init__()
        self.width = size
        self.height = size

    def draw(self):
        c = self.canv
        c.saveState()
        cx, cy = self.width / 2.0, self.height / 2.0
        r_outer = (self.width / 2.0) - 1
        r_inner = r_outer - 2.3

        c.setStrokeColor(colors.HexColor("#CBD5E1"))
        c.setLineWidth(0.7)
        c.circle(cx, cy, r_outer, stroke=1, fill=0)

        c.setDash(1.5, 1.5)
        c.setStrokeColor(EMERALD)
        c.circle(cx, cy, r_inner, stroke=1, fill=0)
        c.setDash()

        # Center checkmark
        c.setStrokeColor(EMERALD_DARK)
        c.setLineWidth(1.4)
        c.setLineCap(1)
        c.setLineJoin(1)
        p = c.beginPath()
        p.moveTo(cx - 2.4, cy - 0.2)
        p.lineTo(cx - 0.6, cy - 2.0)
        p.lineTo(cx + 2.8, cy + 2.2)
        c.drawPath(p, stroke=1, fill=0)

        c.restoreState()


# ---------------------------------------------------------------------------
# Typography & Helpers
# ---------------------------------------------------------------------------
def _safe(value, fallback="—"):
    if value is None or str(value).strip() == "":
        value = fallback
    return escape(str(value), quote=False)


def _money(value):
    amount = Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"GHS {amount:,.2f}"


def _qr_drawing(data, size=18 * mm):
    qr = QrCodeWidget(data)
    x1, y1, x2, y2 = qr.getBounds()
    width = x2 - x1
    height = y2 - y1
    drawing = Drawing(
        size,
        size,
        transform=[size / width, 0, 0, size / height, -x1 * size / width, -y1 * size / height],
    )
    drawing.add(qr)
    return drawing


def _styles():
    base = getSampleStyleSheet()["Normal"]
    return {
        "eyebrow": ParagraphStyle(
            "Eyebrow", parent=base, fontName="Helvetica-Bold",
            fontSize=6.4, leading=8.2, textColor=MUTED, tracking=0.7,
        ),
        "eyebrow_right": ParagraphStyle(
            "EyebrowRight", parent=base, fontName="Helvetica-Bold",
            fontSize=6.4, leading=8.2, alignment=TA_RIGHT, textColor=MUTED, tracking=0.7,
        ),
        "hero_amount": ParagraphStyle(
            "HeroAmount", parent=base, fontName="Helvetica-Bold",
            fontSize=21, leading=24, textColor=INK,
        ),
        "hero_words": ParagraphStyle(
            "HeroWords", parent=base, fontName="Helvetica-Oblique",
            fontSize=7.3, leading=9.6, textColor=SLATE,
        ),
        "status_pill": ParagraphStyle(
            "StatusPill", parent=base, fontName="Helvetica-Bold",
            fontSize=7.0, leading=8.8, alignment=TA_CENTER, textColor=EMERALD_DARK,
        ),
        "item_title": ParagraphStyle(
            "ItemTitle", parent=base, fontName="Helvetica-Bold",
            fontSize=9.2, leading=12, textColor=INK,
        ),
        "item_sub": ParagraphStyle(
            "ItemSub", parent=base, fontName="Helvetica",
            fontSize=7.3, leading=9.5, textColor=SLATE,
        ),
        "item_amount": ParagraphStyle(
            "ItemAmount", parent=base, fontName="Helvetica-Bold",
            fontSize=9.5, leading=12, alignment=TA_RIGHT, textColor=INK,
        ),
        "field_val": ParagraphStyle(
            "FieldVal", parent=base, fontName="Helvetica-Bold",
            fontSize=8.7, leading=11.2, textColor=INK,
        ),
        "field_val_right": ParagraphStyle(
            "FieldValRight", parent=base, fontName="Helvetica-Bold",
            fontSize=8.7, leading=11.2, alignment=TA_RIGHT, textColor=INK,
        ),
        "field_sub": ParagraphStyle(
            "FieldSub", parent=base, fontName="Helvetica",
            fontSize=7.2, leading=9.4, textColor=SLATE,
        ),
        "field_sub_right": ParagraphStyle(
            "FieldSubRight", parent=base, fontName="Helvetica",
            fontSize=7.2, leading=9.4, alignment=TA_RIGHT, textColor=SLATE,
        ),
        "mono_val": ParagraphStyle(
            "MonoVal", parent=base, fontName="Courier-Bold",
            fontSize=7.5, leading=9.6, textColor=INK,
        ),
        "mono_val_right": ParagraphStyle(
            "MonoValRight", parent=base, fontName="Courier-Bold",
            fontSize=7.5, leading=9.6, alignment=TA_RIGHT, textColor=INK,
        ),
        "verify_title": ParagraphStyle(
            "VerifyTitle", parent=base, fontName="Helvetica-Bold",
            fontSize=7.8, leading=10, textColor=INK,
        ),
        "verify_body": ParagraphStyle(
            "VerifyBody", parent=base, fontName="Helvetica",
            fontSize=6.8, leading=9.0, textColor=SLATE,
        ),
        "footer_note": ParagraphStyle(
            "FooterNote", parent=base, fontName="Helvetica",
            fontSize=6.5, leading=8.4, alignment=TA_CENTER, textColor=MUTED,
        ),
    }


# ---------------------------------------------------------------------------
# Main PDF Builder
# ---------------------------------------------------------------------------
def build_receipt_pdf(receipt):
    """Build and return an ultra-modern, single-page A5 PDF receipt."""
    payment = receipt.payment
    student = payment.student
    rep = payment.rep

    paid_at = payment.paid_at or timezone.now()
    if timezone.is_aware(paid_at):
        paid_at = timezone.localtime(paid_at)

    frontend_url = getattr(settings, "FRONTEND_URL", "https://classpay.app")
    verify_url = f"{frontend_url.rstrip('/')}/verify/{receipt.receipt_number}"

    amount = Decimal(str(payment.amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    receipt_no = _safe(receipt.receipt_number)
    student_name = _safe(getattr(student, "full_name", None))
    student_id = _safe(getattr(student, "index_number", None))
    category_name = _safe(getattr(getattr(payment, "category", None), "name", None), "Class Collection")
    payment_reference = _safe(getattr(payment, "paystack_reference", None))
    rep_name = _safe(getattr(rep, "display_name", None) if rep else "ClassPay Automated")
    paid_date = _safe(paid_at.strftime("%d %b %Y"))
    paid_time = _safe(paid_at.strftime("%I:%M %p").lstrip("0"))

    PAGE_W, PAGE_H = A5
    MARGIN_X = 11 * mm
    MARGIN_TOP = 0 * mm       # Top banner sits flush against the top edge
    MARGIN_BOTTOM = 8 * mm
    CONTENT_W = PAGE_W - (2 * MARGIN_X)

    st = _styles()
    story = []

    # 1. Full-Bleed Obsidian Hero Banner
    story.append(ObsidianHeroBanner(PAGE_W, MARGIN_X, receipt_no))

    # Negative spacer so the Wallet Pass Card overlaps the dark header cleanly
    story.append(Spacer(1, -9.5 * mm))

    # 2. Floating Wallet-Pass Hero Card
    status_pill = ModernCard(
        Paragraph("●  PAID &amp; VERIFIED", st["status_pill"]),
        width=33 * mm,
        bg_color=EMERALD_BG,
        border_color=EMERALD_BD,
        border_width=0.65,
        radius=9,
        pad_x=4,
        pad_y=3.5,
    )

    card_inner_w = CONTENT_W - 24
    amount_row = Table(
        [[
            [
                Paragraph("TOTAL AMOUNT SETTLED", st["eyebrow"]),
                Spacer(1, 2),
                Paragraph(_money(amount), st["hero_amount"]),
            ],
            status_pill,
        ]],
        colWidths=[card_inner_w - 34 * mm, 34 * mm],
    )
    amount_row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ALIGN", (1, 0), (1, 0), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    hero_card_content = Table(
        [
            [amount_row],
            [Spacer(1, 5)],
            [Paragraph(f"<b>Amount in words:</b> {_safe(amount_to_words(amount))}", st["hero_words"])],
        ],
        colWidths=[card_inner_w],
    )
    hero_card_content.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    story.append(
        ModernCard(
            hero_card_content,
            width=CONTENT_W,
            bg_color=WHITE,
            border_color=HAIRLINE,
            border_width=0.75,
            radius=8,
            pad_x=12,
            pad_y=9.5,
            shadow=True,
        )
    )
    story.append(Spacer(1, 3.5 * mm))

    # 3. Payment Purpose Section
    story.append(Paragraph("PAYMENT DESCRIPTION", st["eyebrow"]))
    story.append(Spacer(1, 1.5 * mm))

    item_table = Table(
        [[
            [
                Paragraph(category_name, st["item_title"]),
                Spacer(1, 1.5),
                Paragraph("Academic &amp; class collection · Instant digital settlement", st["item_sub"]),
            ],
            Paragraph(_money(amount), st["item_amount"]),
        ]],
        colWidths=[CONTENT_W * 0.72, CONTENT_W * 0.28],
    )
    item_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 1),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    story.append(item_table)

    # Ticket-Style Perforated Tear Line
    story.append(TicketPerforation(CONTENT_W, bg_color=WHITE, line_color=HAIRLINE))
    story.append(Spacer(1, 1.5 * mm))

    # 4. Bento-Style 2x2 Transaction Audit Grid
    half_w = CONTENT_W * 0.50
    bento_grid = Table(
        [
            [
                [
                    Paragraph("STUDENT / PAYER", st["eyebrow"]),
                    Spacer(1, 1.5),
                    Paragraph(student_name, st["field_val"]),
                    Paragraph(f"Student ID: <b>{student_id}</b>", st["field_sub"]),
                ],
                [
                    Paragraph("SETTLEMENT TIMESTAMP", st["eyebrow_right"]),
                    Spacer(1, 1.5),
                    Paragraph(f"{paid_date} · {paid_time}", st["field_val_right"]),
                    Paragraph("Gateway: Paystack", st["field_sub_right"]),
                ],
            ],
            [
                [
                    Spacer(1, 5),
                    Paragraph("COLLECTED / RECORDED BY", st["eyebrow"]),
                    Spacer(1, 1.5),
                    Paragraph(rep_name, st["field_val"]),
                    Paragraph("Verified Class Representative", st["field_sub"]),
                ],
                [
                    Spacer(1, 5),
                    Paragraph("PAYSTACK REFERENCE", st["eyebrow_right"]),
                    Spacer(1, 1.5),
                    Paragraph(payment_reference, st["mono_val_right"]),
                    Paragraph("Electronic proof · No signature required", st["field_sub_right"]),
                ],
            ],
        ],
        colWidths=[half_w, half_w],
    )
    bento_grid.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 1),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    story.append(bento_grid)
    story.append(Spacer(1, 4 * mm))

    # 5. Cryptographic Verification QR Card + Vector Seal
    qr_size = 18 * mm
    qr_widget = _qr_drawing(verify_url, size=qr_size)
    seal_widget = SecuritySeal(size=12 * mm)
    safe_verify_url = _safe(verify_url)

    qr_inner_w = CONTENT_W - 20
    text_col_w = qr_inner_w - qr_size - 12 * mm - 8 * mm

    qr_row = Table(
        [[
            qr_widget,
            [
                Paragraph("Instant Ledger Verification", st["verify_title"]),
                Spacer(1, 1.5),
                Paragraph(
                    "Scan the QR code or tap the link below to verify this receipt against ClassPay's live payment ledger.",
                    st["verify_body"],
                ),
                Spacer(1, 2),
                Paragraph(
                    f'<link href="{safe_verify_url}" color="#4F46E5"><b>{safe_verify_url}</b></link>',
                    st["verify_body"],
                ),
            ],
            seal_widget,
        ]],
        colWidths=[qr_size + 4 * mm, text_col_w, 12 * mm + 4 * mm],
    )
    qr_row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (2, 0), (2, 0), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    story.append(
        ModernCard(
            qr_row,
            width=CONTENT_W,
            bg_color=SURFACE,
            border_color=HAIRLINE,
            border_width=0.65,
            radius=7,
            pad_x=10,
            pad_y=7.5,
        )
    )
    story.append(Spacer(1, 2.8 * mm))

    # 6. Minimalist Legal Footer
    story.append(
        Paragraph(
            f"System-generated electronic receipt · Valid without physical signature · © {timezone.now().year} ClassPay",
            st["footer_note"],
        )
    )

    # -----------------------------------------------------------------------
    # Background Watermark & Bottom Accent Chrome
    # -----------------------------------------------------------------------
    def draw_page_chrome(canvas, doc):
        canvas.saveState()

        # Faint diagonal security watermark across center
        canvas.saveState()
        canvas.translate(PAGE_W / 2.0, PAGE_H * 0.44)
        canvas.rotate(30)
        canvas.setFillColor(colors.Color(0.06, 0.09, 0.16, alpha=0.025))
        canvas.setFont("Helvetica-Bold", 32)
        canvas.drawCentredString(0, 0, "CLASSPAY VERIFIED")
        canvas.restoreState()

        # Subtle bottom brand hairline
        canvas.setFillColor(OBSIDIAN)
        canvas.rect(0, 0, PAGE_W, 2.5, stroke=0, fill=1)

        canvas.restoreState()

    buffer = io.BytesIO()
    doc = BaseDocTemplate(
        buffer,
        pagesize=A5,
        leftMargin=MARGIN_X,
        rightMargin=MARGIN_X,
        topMargin=MARGIN_TOP,
        bottomMargin=MARGIN_BOTTOM,
        title=f"ClassPay Receipt {receipt.receipt_number}",
        author="ClassPay",
        subject="Official Digital Payment Receipt",
        pageCompression=1,
    )
    frame = Frame(
        MARGIN_X,
        MARGIN_BOTTOM,
        CONTENT_W,
        PAGE_H - MARGIN_TOP - MARGIN_BOTTOM,
        id="receipt-frame",
        leftPadding=0,
        rightPadding=0,
        topPadding=0,
        bottomPadding=0,
    )
    doc.addPageTemplates([
        PageTemplate(id="ClassPayReceipt", frames=[frame], onPage=draw_page_chrome),
    ])
    doc.build(story)
    return buffer.getvalue()
