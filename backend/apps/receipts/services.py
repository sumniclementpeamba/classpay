"""ClassPay receipt generation utilities.

Drop this module into the Django app that contains the Receipt model.
Produces a modern, single-page A5 PDF receipt with a fintech-inspired
layout, QR verification, and 'Powered by NexKraft Technologies Ghana'
footer attribution.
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
# Fintech Palette (Obsidian, Indigo & Emerald)
# ---------------------------------------------------------------------------
OBSIDIAN = colors.HexColor("#0B1120")
OBSIDIAN_PILL = colors.HexColor("#162033")
OBSIDIAN_BORDER = colors.HexColor("#24324D")
INDIGO = colors.HexColor("#3B82F6")
SKY_ACCENT = colors.HexColor("#60A5FA")
EMERALD = colors.HexColor("#059669")
EMERALD_SOFT = colors.HexColor("#ECFDF5")
EMERALD_LINE = colors.HexColor("#A7F3D0")
INK = colors.HexColor("#0F172A")
SLATE = colors.HexColor("#475569")
MUTED = colors.HexColor("#64748B")
LINE = colors.HexColor("#E2E8F0")
SURFACE = colors.HexColor("#F8FAFC")
WHITE = colors.white


# ---------------------------------------------------------------------------
# Receipt Numbering & Issuance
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
    """Return the existing receipt for a payment, or create one."""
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
    """Convert a monetary amount to words without floating-point rounding."""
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
class RoundedBox(Flowable):
    """Rounded card container with optional border and fill."""

    def __init__(
        self,
        inner_flowable,
        width,
        bg_color=WHITE,
        border_color=LINE,
        border_width=0.65,
        radius=6,
        pad_x=10,
        pad_y=8,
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
        if self.bg_color:
            c.setFillColor(self.bg_color)
        has_border = bool(self.border_color and self.border_width > 0)
        if has_border:
            c.setStrokeColor(self.border_color)
            c.setLineWidth(self.border_width)
        c.roundRect(
            0,
            0,
            self.width,
            self.height,
            self.radius,
            stroke=1 if has_border else 0,
            fill=1 if self.bg_color else 0,
        )
        self.inner.drawOn(c, self.pad_x, self.pad_y)
        c.restoreState()


class TechHeaderBanner(Flowable):
    """Full-bleed dark fintech header with vector emblem and receipt badge."""

    def __init__(self, page_width, margin_x, receipt_number):
        super().__init__()
        self.page_width = page_width
        self.margin_x = margin_x
        self.width = page_width - (2 * margin_x)
        self.height = 32 * mm
        self.receipt_number = receipt_number

    def draw(self):
        c = self.canv
        c.saveState()
        c.translate(-self.margin_x, 0)

        # Dark header canvas
        c.setFillColor(OBSIDIAN)
        c.rect(0, 0, self.page_width, self.height, stroke=0, fill=1)

        # Subtle geometric grid dots on right side
        c.setFillColor(colors.Color(1, 1, 1, alpha=0.07))
        for gx in range(int(self.page_width * 0.56), int(self.page_width - 8 * mm), 8):
            for gy in range(8, int(self.height - 7), 8):
                c.circle(gx, gy, 0.55, stroke=0, fill=1)

        # Accent bottom rule
        c.setFillColor(INDIGO)
        c.rect(0, 0, self.page_width * 0.70, 2.2, stroke=0, fill=1)
        c.setFillColor(colors.HexColor("#10B981"))
        c.rect(self.page_width * 0.70, 0, self.page_width * 0.30, 2.2, stroke=0, fill=1)

        left_x = self.margin_x
        right_x = self.page_width - self.margin_x
        base_y = 12.5 * mm

        # Vector brand mark
        mark_s = 9 * mm
        c.setFillColor(INDIGO)
        c.roundRect(left_x, base_y, mark_s, mark_s, 2.2 * mm, stroke=0, fill=1)
        c.setStrokeColor(WHITE)
        c.setLineWidth(1.5)
        c.setLineCap(1)
        c.arc(left_x + 2 * mm, base_y + 2 * mm, left_x + 7 * mm, base_y + 7 * mm, 45, 270)
        c.setFillColor(colors.HexColor("#34D399"))
        c.circle(left_x + 6.5 * mm, base_y + 4.5 * mm, 0.9 * mm, stroke=0, fill=1)

        # Brand title & tagline
        c.setFillColor(WHITE)
        c.setFont("Helvetica-Bold", 15)
        c.drawString(left_x + mark_s + 3 * mm, base_y + 4.6 * mm, "ClassPay")

        c.setFillColor(colors.HexColor("#94A3B8"))
        c.setFont("Helvetica", 7.0)
        c.drawString(left_x + mark_s + 3 * mm, base_y + 0.8 * mm, "Smart Class & Academic Payments")

        # Right-aligned receipt label & pill
        c.setFillColor(SKY_ACCENT)
        c.setFont("Helvetica-Bold", 6.4)
        c.drawRightString(right_x, base_y + 6.5 * mm, "OFFICIAL PAYMENT RECEIPT")

        pill_w = 34 * mm
        pill_h = 6 * mm
        pill_x = right_x - pill_w
        pill_y = base_y - 0.5 * mm
        c.setFillColor(OBSIDIAN_PILL)
        c.setStrokeColor(OBSIDIAN_BORDER)
        c.setLineWidth(0.7)
        c.roundRect(pill_x, pill_y, pill_w, pill_h, 3 * mm, stroke=1, fill=1)

        c.setFillColor(WHITE)
        c.setFont("Courier-Bold", 9.6)
        c.drawCentredString(pill_x + (pill_w / 2.0), pill_y + 1.7 * mm, self.receipt_number)

        c.restoreState()


class HairlineRule(Flowable):
    """Thin horizontal rule with optional dashed styling."""

    def __init__(self, width, color=LINE, thickness=0.6, dashed=False):
        super().__init__()
        self.width = width
        self.height = 1.2
        self.color = color
        self.thickness = thickness
        self.dashed = dashed

    def draw(self):
        c = self.canv
        c.saveState()
        c.setStrokeColor(self.color)
        c.setLineWidth(self.thickness)
        if self.dashed:
            c.setDash(2.5, 2.5)
        c.line(0, 0.5, self.width, 0.5)
        c.restoreState()


# ---------------------------------------------------------------------------
# Formatting Helpers & Paragraph Styles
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
            fontSize=6.4, leading=8.2, textColor=MUTED, tracking=0.6,
        ),
        "eyebrow_right": ParagraphStyle(
            "EyebrowRight", parent=base, fontName="Helvetica-Bold",
            fontSize=6.4, leading=8.2, alignment=TA_RIGHT, textColor=MUTED, tracking=0.6,
        ),
        "hero_amount": ParagraphStyle(
            "HeroAmount", parent=base, fontName="Helvetica-Bold",
            fontSize=20.5, leading=23.5, textColor=INK,
        ),
        "hero_words": ParagraphStyle(
            "HeroWords", parent=base, fontName="Helvetica-Oblique",
            fontSize=7.2, leading=9.5, textColor=SLATE,
        ),
        "paid_badge": ParagraphStyle(
            "PaidBadge", parent=base, fontName="Helvetica-Bold",
            fontSize=7.0, leading=8.8, alignment=TA_CENTER, textColor=EMERALD,
        ),
        "item_title": ParagraphStyle(
            "ItemTitle", parent=base, fontName="Helvetica-Bold",
            fontSize=9.0, leading=11.5, textColor=INK,
        ),
        "item_sub": ParagraphStyle(
            "ItemSub", parent=base, fontName="Helvetica",
            fontSize=7.2, leading=9.4, textColor=SLATE,
        ),
        "item_amount": ParagraphStyle(
            "ItemAmount", parent=base, fontName="Helvetica-Bold",
            fontSize=9.3, leading=11.5, alignment=TA_RIGHT, textColor=INK,
        ),
        "val_left": ParagraphStyle(
            "ValLeft", parent=base, fontName="Helvetica-Bold",
            fontSize=8.7, leading=11.2, textColor=INK,
        ),
        "val_right": ParagraphStyle(
            "ValRight", parent=base, fontName="Helvetica-Bold",
            fontSize=8.7, leading=11.2, alignment=TA_RIGHT, textColor=INK,
        ),
        "sub_left": ParagraphStyle(
            "SubLeft", parent=base, fontName="Helvetica",
            fontSize=7.2, leading=9.4, textColor=SLATE,
        ),
        "sub_right": ParagraphStyle(
            "SubRight", parent=base, fontName="Helvetica",
            fontSize=7.2, leading=9.4, alignment=TA_RIGHT, textColor=SLATE,
        ),
        "mono_right": ParagraphStyle(
            "MonoRight", parent=base, fontName="Courier-Bold",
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
        "powered_by": ParagraphStyle(
            "PoweredBy", parent=base, fontName="Helvetica-Bold",
            fontSize=7.4, leading=9.5, alignment=TA_CENTER, textColor=INK,
        ),
        "footer_note": ParagraphStyle(
            "FooterNote", parent=base, fontName="Helvetica",
            fontSize=6.4, leading=8.2, alignment=TA_CENTER, textColor=MUTED,
        ),
    }


# ---------------------------------------------------------------------------
# PDF Builder
# ---------------------------------------------------------------------------
def build_receipt_pdf(receipt):
    """Build and return a single-page A5 PDF receipt."""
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
    category_name = _safe(getattr(getattr(payment, "category", None), "name", None), "Class payment")
    payment_reference = _safe(getattr(payment, "paystack_reference", None))
    rep_name = _safe(getattr(rep, "display_name", None) if rep else "ClassPay")
    paid_date = _safe(paid_at.strftime("%d %b %Y"))
    paid_time = _safe(paid_at.strftime("%I:%M %p").lstrip("0"))

    PAGE_W, PAGE_H = A5
    MARGIN_X = 11 * mm
    MARGIN_TOP = 0 * mm
    MARGIN_BOTTOM = 8 * mm
    CONTENT_W = PAGE_W - (2 * MARGIN_X)

    st = _styles()
    story = []

    # 1. Header Banner
    story.append(TechHeaderBanner(PAGE_W, MARGIN_X, receipt_no))
    story.append(Spacer(1, -9 * mm))

    # 2. Hero Payment Summary Card
    paid_badge = RoundedBox(
        Paragraph("✓  PAYMENT PAID", st["paid_badge"]),
        width=31 * mm,
        bg_color=EMERALD_SOFT,
        border_color=EMERALD_LINE,
        border_width=0.65,
        radius=8,
        pad_x=4,
        pad_y=3.5,
    )

    card_inner_w = CONTENT_W - 22
    top_summary = Table(
        [[
            [
                Paragraph("AMOUNT PAID", st["eyebrow"]),
                Spacer(1, 2),
                Paragraph(_money(amount), st["hero_amount"]),
            ],
            paid_badge,
        ]],
        colWidths=[card_inner_w - 32 * mm, 32 * mm],
    )
    top_summary.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ALIGN", (1, 0), (1, 0), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    hero_body = Table(
        [
            [top_summary],
            [Spacer(1, 4.5)],
            [HairlineRule(card_inner_w, color=LINE, thickness=0.5, dashed=True)],
            [Spacer(1, 4.5)],
            [Paragraph(f"<b>Amount in words:</b> {_safe(amount_to_words(amount))}", st["hero_words"])],
        ],
        colWidths=[card_inner_w],
    )
    hero_body.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    story.append(
        RoundedBox(
            hero_body,
            width=CONTENT_W,
            bg_color=WHITE,
            border_color=LINE,
            border_width=0.75,
            radius=7,
            pad_x=11,
            pad_y=9,
        )
    )
    story.append(Spacer(1, 4 * mm))

    # 3. Payment Line Item
    story.append(Paragraph("PAYMENT ITEM", st["eyebrow"]))
    story.append(Spacer(1, 1.5 * mm))

    item_row = Table(
        [[
            [
                Paragraph(category_name, st["item_title"]),
                Spacer(1, 1.5),
                Paragraph("Class payment · Electronic settlement", st["item_sub"]),
            ],
            Paragraph(_money(amount), st["item_amount"]),
        ]],
        colWidths=[CONTENT_W * 0.72, CONTENT_W * 0.28],
    )
    item_row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(item_row)
    story.append(HairlineRule(CONTENT_W, color=LINE, thickness=0.6))
    story.append(Spacer(1, 3.5 * mm))

    # 4. Transaction & Payer Metadata Grid
    half_w = CONTENT_W * 0.50
    meta_grid = Table(
        [
            [
                [
                    Paragraph("STUDENT", st["eyebrow"]),
                    Spacer(1, 1.5),
                    Paragraph(student_name, st["val_left"]),
                    Paragraph(f"Student ID: {student_id}", st["sub_left"]),
                ],
                [
                    Paragraph("PAYMENT DATE", st["eyebrow_right"]),
                    Spacer(1, 1.5),
                    Paragraph(f"{paid_date} · {paid_time}", st["val_right"]),
                    Paragraph("Payment channel: Paystack", st["sub_right"]),
                ],
            ],
            [
                [
                    Spacer(1, 5),
                    Paragraph("RECORDED BY", st["eyebrow"]),
                    Spacer(1, 1.5),
                    Paragraph(rep_name, st["val_left"]),
                    Paragraph("ClassPay payment administrator", st["sub_left"]),
                ],
                [
                    Spacer(1, 5),
                    Paragraph("PAYMENT REFERENCE", st["eyebrow_right"]),
                    Spacer(1, 1.5),
                    Paragraph(payment_reference, st["mono_right"]),
                    Paragraph("No physical signature required", st["sub_right"]),
                ],
            ],
        ],
        colWidths=[half_w, half_w],
    )
    meta_grid.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 1),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    story.append(meta_grid)
    story.append(Spacer(1, 4 * mm))

    # 5. QR Verification Card
    qr_size = 18 * mm
    qr_widget = _qr_drawing(verify_url, size=qr_size)
    safe_verify_url = _safe(verify_url)
    qr_inner_w = CONTENT_W - 20

    verify_row = Table(
        [[
            qr_widget,
            [
                Paragraph("VERIFY THIS RECEIPT", st["verify_title"]),
                Spacer(1, 1.5),
                Paragraph(
                    "Scan the QR code or open the link below to confirm this receipt against the ClassPay payment record.",
                    st["verify_body"],
                ),
                Spacer(1, 2),
                Paragraph(
                    f'<link href="{safe_verify_url}" color="#2563EB"><b>{safe_verify_url}</b></link>',
                    st["verify_body"],
                ),
            ],
        ]],
        colWidths=[qr_size + 4 * mm, qr_inner_w - (qr_size + 4 * mm)],
    )
    verify_row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    story.append(
        RoundedBox(
            verify_row,
            width=CONTENT_W,
            bg_color=SURFACE,
            border_color=LINE,
            border_width=0.65,
            radius=6,
            pad_x=10,
            pad_y=7,
        )
    )
    story.append(Spacer(1, 3 * mm))

    # 6. Bottom Attribution & Legal Footer
    story.append(
        Paragraph(
            'Powered by <font color="#2563EB">NexKraft Technologies Ghana</font>',
            st["powered_by"],
        )
    )
    story.append(Spacer(1, 1 * mm))
    story.append(
        Paragraph(
            f"Computer-generated receipt · Keep this document as proof of payment · © {timezone.now().year} ClassPay",
            st["footer_note"],
        )
    )

    # -----------------------------------------------------------------------
    # Page Chrome & Subtle Watermark
    # -----------------------------------------------------------------------
    def draw_page_chrome(canvas, doc):
        canvas.saveState()

        canvas.saveState()
        canvas.translate(PAGE_W / 2.0, PAGE_H * 0.44)
        canvas.rotate(30)
        canvas.setFillColor(colors.Color(0.06, 0.09, 0.16, alpha=0.025))
        canvas.setFont("Helvetica-Bold", 32)
        canvas.drawCentredString(0, 0, "CLASSPAY VERIFIED")
        canvas.restoreState()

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
        author="ClassPay · NexKraft Technologies Ghana",
        subject="Official payment receipt",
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
