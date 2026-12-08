"""ClassPay receipt generation utilities.

Drop this module into the Django app that contains the Receipt model.
Produces a crisp, fintech-grade single-page A5 PDF receipt with custom
vector branding, rounded cards, subtle security watermarking, and QR verification.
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
# ClassPay Visual Palette (Fintech Slate & Emerald)
# ---------------------------------------------------------------------------
NAVY = colors.HexColor("#0F172A")        # Deep slate-navy primary ink
NAVY_ACCENT = colors.HexColor("#1E3A8A") # Brand royal navy
BLUE = colors.HexColor("#2563EB")        # Interactive / link blue
BLUE_SOFT = colors.HexColor("#EFF6FF")   # Soft badge fill
EMERALD = colors.HexColor("#059669")     # Verified / Paid green
EMERALD_BG = colors.HexColor("#ECFDF5")  # Soft emerald pill fill
EMERALD_BD = colors.HexColor("#A7F3D0")  # Soft emerald border
INK = colors.HexColor("#1E293B")         # Body dark slate
SLATE = colors.HexColor("#475569")       # Secondary text
MUTED = colors.HexColor("#94A3B8")       # Eyebrow labels & captions
LINE = colors.HexColor("#E2E8F0")        # Crisp 0.5pt divider hairlines
CARD_BG = colors.HexColor("#F8FAFC")     # Subtle card surface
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
# Custom Flowables & Vector Components
# ---------------------------------------------------------------------------
class RoundedCard(Flowable):
    """A container flowable with smooth rounded corners, background fill, and border."""

    def __init__(
        self,
        inner_flowable,
        width,
        bg_color=CARD_BG,
        border_color=LINE,
        border_width=0.6,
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
            fill=1 if self.bg_color else 0,
        )
        self.inner.drawOn(c, self.pad_x, self.pad_y)
        c.restoreState()


class BrandHeader(Flowable):
    """Custom vector header with ClassPay emblem, title, and receipt badge."""

    def __init__(self, width, receipt_number):
        super().__init__()
        self.width = width
        self.height = 17 * mm
        self.receipt_number = receipt_number

    def draw(self):
        c = self.canv
        c.saveState()

        # Left: Rounded icon mark
        icon_size = 9.5 * mm
        icon_y = self.height - icon_size - 1 * mm
        c.setFillColor(NAVY)
        c.roundRect(0, icon_y, icon_size, icon_size, 2.2 * mm, stroke=0, fill=1)

        # Inner monogram accent (stylized 'C' / check bars)
        c.setStrokeColor(WHITE)
        c.setLineWidth(1.5)
        c.setLineCap(1)
        c.arc(2.2 * mm, icon_y + 2.2 * mm, 7.3 * mm, icon_y + 7.3 * mm, 45, 270)
        c.setStrokeColor(colors.HexColor("#34D399"))  # Emerald dot/accent
        c.setFillColor(colors.HexColor("#34D399"))
        c.circle(6.8 * mm, icon_y + 4.75 * mm, 0.9 * mm, stroke=0, fill=1)

        # Brand Name & Subtitle
        text_x = icon_size + 3.2 * mm
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 15.5)
        c.drawString(text_x, icon_y + 4.8 * mm, "ClassPay")

        c.setFillColor(SLATE)
        c.setFont("Helvetica", 7.2)
        c.drawString(text_x, icon_y + 1.1 * mm, "Academic & Class Collections")

        # Right: Official Receipt Eyebrow + Receipt Number
        c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold", 6.8)
        c.drawRightString(self.width, icon_y + 6.4 * mm, "OFFICIAL PAYMENT RECEIPT")

        c.setFillColor(NAVY)
        c.setFont("Courier-Bold", 11.5)
        c.drawRightString(self.width, icon_y + 1.4 * mm, self.receipt_number)

        # Bottom subtle architectural rule
        c.setStrokeColor(LINE)
        c.setLineWidth(0.75)
        c.line(0, 0.8 * mm, self.width, 0.8 * mm)

        c.restoreState()


class HairlineDivider(Flowable):
    """Crisp 0.5pt horizontal rule with optional dashed style."""

    def __init__(self, width, color=LINE, thickness=0.5, dashed=False):
        super().__init__()
        self.width = width
        self.height = 1
        self.color = color
        self.thickness = thickness
        self.dashed = dashed

    def draw(self):
        c = self.canv
        c.saveState()
        c.setStrokeColor(self.color)
        c.setLineWidth(self.thickness)
        if self.dashed:
            c.setDash(2, 2)
        c.line(0, 0, self.width, 0)
        c.restoreState()


# ---------------------------------------------------------------------------
# Small Helpers & Typography Styles
# ---------------------------------------------------------------------------
def _safe(value, fallback="—"):
    if value is None or str(value).strip() == "":
        value = fallback
    return escape(str(value), quote=False)


def _money(value):
    amount = Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"GHS {amount:,.2f}"


def _qr_drawing(data, size=19 * mm):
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
            fontSize=6.6, leading=8.5, textColor=MUTED, tracking=0.6,
        ),
        "eyebrow_right": ParagraphStyle(
            "EyebrowRight", parent=base, fontName="Helvetica-Bold",
            fontSize=6.6, leading=8.5, alignment=TA_RIGHT, textColor=MUTED, tracking=0.6,
        ),
        "hero_amount": ParagraphStyle(
            "HeroAmount", parent=base, fontName="Helvetica-Bold",
            fontSize=20, leading=23, textColor=NAVY,
        ),
        "hero_words": ParagraphStyle(
            "HeroWords", parent=base, fontName="Helvetica-Oblique",
            fontSize=7.4, leading=9.8, textColor=SLATE,
        ),
        "pill_paid": ParagraphStyle(
            "PillPaid", parent=base, fontName="Helvetica-Bold",
            fontSize=7.5, leading=9.5, alignment=TA_CENTER, textColor=EMERALD,
        ),
        "field_val": ParagraphStyle(
            "FieldVal", parent=base, fontName="Helvetica-Bold",
            fontSize=8.8, leading=11.5, textColor=INK,
        ),
        "field_val_right": ParagraphStyle(
            "FieldValRight", parent=base, fontName="Helvetica-Bold",
            fontSize=8.8, leading=11.5, alignment=TA_RIGHT, textColor=INK,
        ),
        "field_sub": ParagraphStyle(
            "FieldSub", parent=base, fontName="Helvetica",
            fontSize=7.4, leading=9.8, textColor=SLATE,
        ),
        "field_sub_right": ParagraphStyle(
            "FieldSubRight", parent=base, fontName="Helvetica",
            fontSize=7.4, leading=9.8, alignment=TA_RIGHT, textColor=SLATE,
        ),
        "mono_val": ParagraphStyle(
            "MonoVal", parent=base, fontName="Courier-Bold",
            fontSize=7.6, leading=9.8, textColor=INK,
        ),
        "mono_val_right": ParagraphStyle(
            "MonoValRight", parent=base, fontName="Courier-Bold",
            fontSize=7.6, leading=9.8, alignment=TA_RIGHT, textColor=INK,
        ),
        "item_title": ParagraphStyle(
            "ItemTitle", parent=base, fontName="Helvetica-Bold",
            fontSize=8.8, leading=11.5, textColor=NAVY,
        ),
        "item_amount": ParagraphStyle(
            "ItemAmount", parent=base, fontName="Helvetica-Bold",
            fontSize=9.2, leading=11.5, alignment=TA_RIGHT, textColor=NAVY,
        ),
        "verify_head": ParagraphStyle(
            "VerifyHead", parent=base, fontName="Helvetica-Bold",
            fontSize=7.8, leading=10, textColor=NAVY,
        ),
        "verify_text": ParagraphStyle(
            "VerifyText", parent=base, fontName="Helvetica",
            fontSize=6.9, leading=9.2, textColor=SLATE,
        ),
        "footer_note": ParagraphStyle(
            "FooterNote", parent=base, fontName="Helvetica",
            fontSize=6.6, leading=8.5, alignment=TA_CENTER, textColor=MUTED,
        ),
    }


# ---------------------------------------------------------------------------
# PDF Receipt Builder
# ---------------------------------------------------------------------------
def build_receipt_pdf(receipt):
    """Build and return a single-page A5 fintech-style PDF for a Receipt instance."""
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
    category_name = _safe(getattr(getattr(payment, "category", None), "name", None), "Class Dues / Payment")
    payment_reference = _safe(getattr(payment, "paystack_reference", None))
    rep_name = _safe(getattr(rep, "display_name", None) if rep else "ClassPay Automated")
    paid_date = _safe(paid_at.strftime("%d %b %Y"))
    paid_time = _safe(paid_at.strftime("%I:%M %p").lstrip("0"))

    PAGE_W, PAGE_H = A5
    MARGIN_X = 12 * mm
    MARGIN_TOP = 10 * mm
    MARGIN_BOTTOM = 10 * mm
    CONTENT_W = PAGE_W - (2 * MARGIN_X)

    st = _styles()
    story = []

    # 1. Bespoke Vector Header
    story.append(BrandHeader(CONTENT_W, receipt_no))
    story.append(Spacer(1, 4.5 * mm))

    # 2. Hero Payment Summary Card (Amount + Paid Pill + Words)
    paid_pill = RoundedCard(
        Paragraph("✓  PAID", st["pill_paid"]),
        width=24 * mm,
        bg_color=EMERALD_BG,
        border_color=EMERALD_BD,
        border_width=0.6,
        radius=9,
        pad_x=4,
        pad_y=3.5,
    )

    hero_inner_w = CONTENT_W - 22
    hero_top = Table(
        [[
            [
                Paragraph("AMOUNT PAID", st["eyebrow"]),
                Spacer(1, 2),
                Paragraph(_money(amount), st["hero_amount"]),
            ],
            paid_pill,
        ]],
        colWidths=[hero_inner_w - 25 * mm, 25 * mm],
    )
    hero_top.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ALIGN", (1, 0), (1, 0), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    hero_stack = Table(
        [
            [hero_top],
            [Spacer(1, 4)],
            [HairlineDivider(hero_inner_w, color=LINE, thickness=0.5, dashed=True)],
            [Spacer(1, 4)],
            [Paragraph(f"<b>In words:</b> {_safe(amount_to_words(amount))}", st["hero_words"])],
        ],
        colWidths=[hero_inner_w],
    )
    hero_stack.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    story.append(
        RoundedCard(
            hero_stack,
            width=CONTENT_W,
            bg_color=CARD_BG,
            border_color=LINE,
            border_width=0.7,
            radius=7,
            pad_x=11,
            pad_y=9,
        )
    )
    story.append(Spacer(1, 4.5 * mm))

    # 3. Payment Item Breakdown
    story.append(Paragraph("PAYMENT FOR", st["eyebrow"]))
    story.append(Spacer(1, 2 * mm))

    item_row = Table(
        [[
            [
                Paragraph(category_name, st["item_title"]),
                Spacer(1, 1.5),
                Paragraph("Verified academic collection · Single settlement", st["field_sub"]),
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
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(item_row)
    story.append(HairlineDivider(CONTENT_W, color=LINE, thickness=0.6))
    story.append(Spacer(1, 4 * mm))

    # 4. Clean 2x2 Transaction Metadata Grid (No Clunky Boxes)
    col_half = CONTENT_W * 0.50
    meta_grid = Table(
        [
            [
                [
                    Paragraph("PAID BY (STUDENT)", st["eyebrow"]),
                    Spacer(1, 1.5),
                    Paragraph(student_name, st["field_val"]),
                    Paragraph(f"Index No: {student_id}", st["field_sub"]),
                ],
                [
                    Paragraph("DATE & TIME", st["eyebrow_right"]),
                    Spacer(1, 1.5),
                    Paragraph(f"{paid_date} · {paid_time}", st["field_val_right"]),
                    Paragraph("Channel: Paystack", st["field_sub_right"]),
                ],
            ],
            [
                [
                    Spacer(1, 4),
                    Paragraph("RECORDED / COLLECTED BY", st["eyebrow"]),
                    Spacer(1, 1.5),
                    Paragraph(rep_name, st["field_val"]),
                    Paragraph("Authorised Class Representative", st["field_sub"]),
                ],
                [
                    Spacer(1, 4),
                    Paragraph("TRANSACTION REFERENCE", st["eyebrow_right"]),
                    Spacer(1, 1.5),
                    Paragraph(payment_reference, st["mono_val_right"]),
                    Paragraph("Electronic settlement · No signature needed", st["field_sub_right"]),
                ],
            ],
        ],
        colWidths=[col_half, col_half],
    )
    meta_grid.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(meta_grid)
    story.append(Spacer(1, 4.5 * mm))

    # 5. Rounded QR Verification Card
    qr_size = 18.5 * mm
    qr_widget = _qr_drawing(verify_url, size=qr_size)
    safe_verify_url = _safe(verify_url)

    verify_inner_w = CONTENT_W - 20
    qr_table = Table(
        [[
            qr_widget,
            [
                Paragraph("Scan to Verify Authenticity", st["verify_head"]),
                Spacer(1, 1.5),
                Paragraph(
                    "Scan this QR code with any camera or visit the verification link below to confirm this receipt on ClassPay.",
                    st["verify_text"],
                ),
                Spacer(1, 2),
                Paragraph(
                    f'<link href="{safe_verify_url}" color="#2563EB"><b>{safe_verify_url}</b></link>',
                    st["verify_text"],
                ),
            ],
        ]],
        colWidths=[qr_size + 4 * mm, verify_inner_w - (qr_size + 4 * mm)],
    )
    qr_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    story.append(
        RoundedCard(
            qr_table,
            width=CONTENT_W,
            bg_color=BLUE_SOFT,
            border_color=colors.HexColor("#DBEAFE"),
            border_width=0.6,
            radius=6,
            pad_x=10,
            pad_y=7.5,
        )
    )
    story.append(Spacer(1, 3 * mm))

    # 6. Minimalist Footer
    story.append(
        Paragraph(
            f"Computer-generated receipt · Retain for your academic records · © {timezone.now().year} ClassPay",
            st["footer_note"],
        )
    )

    # -----------------------------------------------------------------------
    # Page Chrome & Anti-Tamper Watermark
    # -----------------------------------------------------------------------
    def draw_page_chrome(canvas, doc):
        canvas.saveState()

        # Top subtle brand accent bar
        canvas.setFillColor(NAVY)
        canvas.rect(0, PAGE_H - 3.5, PAGE_W, 3.5, stroke=0, fill=1)
        canvas.setFillColor(EMERALD)
        canvas.rect(0, PAGE_H - 3.5, PAGE_W * 0.28, 3.5, stroke=0, fill=1)

        # Subtle diagonal security watermark in center of page
        canvas.saveState()
        canvas.translate(PAGE_W / 2.0, PAGE_H / 2.0)
        canvas.rotate(32)
        canvas.setFillColor(colors.Color(0.06, 0.09, 0.16, alpha=0.03))
        canvas.setFont("Helvetica-Bold", 34)
        canvas.drawCentredString(0, 0, "CLASSPAY VERIFIED")
        canvas.restoreState()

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
        subject="Official Payment Receipt",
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
