import io
from decimal import Decimal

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
    Frame,
    HRFlowable,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

from .models import Receipt


# ---------------------------------------------------------------------------
# Brand palette (matches the frontend design system)
# ---------------------------------------------------------------------------
NAVY = colors.HexColor("#0a2047")
BLUE = colors.HexColor("#1f4e94")
BLUE_SOFT = colors.HexColor("#eef4fb")
GREEN = colors.HexColor("#16a34a")
GREEN_SOFT = colors.HexColor("#ecfdf5")
GRAY_900 = colors.HexColor("#0f172a")
GRAY_700 = colors.HexColor("#334155")
GRAY_500 = colors.HexColor("#64748b")
GRAY_400 = colors.HexColor("#94a3b8")
GRAY_200 = colors.HexColor("#e2e8f0")
GRAY_100 = colors.HexColor("#f1f5f9")
WHITE = colors.white


# ---------------------------------------------------------------------------
# Receipt numbering
# ---------------------------------------------------------------------------

def generate_receipt_number():
    year_code = str(timezone.now().year)[-2:]
    prefix = f"RCP-{year_code}"
    with transaction.atomic():
        last = (
            Receipt.objects.filter(receipt_number__startswith=prefix)
            .order_by("-receipt_number")
            .first()
        )
        n = int(last.receipt_number[len(prefix):]) + 1 if last else 1
        return f"{prefix}{n:06d}"


@transaction.atomic
def issue_receipt(payment):
    existing = Receipt.objects.filter(payment=payment).first()
    if existing:
        return existing
    return Receipt.objects.create(
        payment=payment,
        receipt_number=generate_receipt_number(),
    )


# ---------------------------------------------------------------------------
# Amount in words
# ---------------------------------------------------------------------------

ONES = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
    "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
    "Sixteen", "Seventeen", "Eighteen", "Nineteen",
]
TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy",
        "Eighty", "Ninety"]


def _below_1000(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    return ONES[n // 100] + " Hundred" + (
        " " + _below_1000(n % 100) if n % 100 else ""
    )


def amount_to_words(amount):
    amount = Decimal(amount)
    cedis = int(amount)
    pesewas = int((amount - cedis) * 100)
    if cedis == 0:
        words = "Zero"
    else:
        parts = []
        millions, cedis = divmod(cedis, 1_000_000)
        thousands, cedis = divmod(cedis, 1_000)
        if millions:
            parts.append(_below_1000(millions) + " Million")
        if thousands:
            parts.append(_below_1000(thousands) + " Thousand")
        if cedis:
            parts.append(_below_1000(cedis))
        words = " ".join(parts)
    result = f"{words} Ghana Cedis"
    if pesewas:
        result += f" and {_below_1000(pesewas)} Pesewas"
    return result + " Only"


# ---------------------------------------------------------------------------
# QR helper
# ---------------------------------------------------------------------------

def _qr_drawing(data, size=20 * mm):
    qr = QrCodeWidget(data, barWidth=1, barHeight=1)
    bounds = qr.getBounds()
    w = bounds[2] - bounds[0]
    h = bounds[3] - bounds[1]
    d = Drawing(size, size, transform=[size / w, 0, 0, size / h, 0, 0])
    d.add(qr)
    return d


# ---------------------------------------------------------------------------
# PDF
# ---------------------------------------------------------------------------

def build_receipt_pdf(receipt):
    payment = receipt.payment
    student = payment.student
    rep = payment.rep
    paid_at = payment.paid_at or timezone.now()
    frontend_url = getattr(settings, "FRONTEND_URL", "https://classpay.app")
    verify_url = f"{frontend_url.rstrip('/')}/verify/{receipt.receipt_number}"

    buffer = io.BytesIO()
    PAGE_W, PAGE_H = A5
    MARGIN = 13 * mm
    CONTENT_W = PAGE_W - 2 * MARGIN

    styles = getSampleStyleSheet()

    # -- Styles --
    brand = ParagraphStyle(
        "brand", parent=styles["Normal"],
        fontName="Helvetica-Bold", fontSize=17, leading=19, textColor=WHITE,
    )
    brand_tag = ParagraphStyle(
        "brand_tag", parent=styles["Normal"],
        fontName="Helvetica", fontSize=7, leading=9,
        textColor=colors.HexColor("#c7d6f0"),
    )
    receipt_label = ParagraphStyle(
        "receipt_label", parent=styles["Normal"],
        fontName="Helvetica", fontSize=7, leading=9,
        textColor=colors.HexColor("#c7d6f0"), alignment=TA_RIGHT,
    )
    receipt_number = ParagraphStyle(
        "receipt_number", parent=styles["Normal"],
        fontName="Helvetica-Bold", fontSize=12, leading=14,
        textColor=WHITE, alignment=TA_RIGHT,
    )
    section_label = ParagraphStyle(
        "section_label", parent=styles["Normal"],
        fontName="Helvetica", fontSize=7, leading=9, textColor=GRAY_500,
    )
    section_value = ParagraphStyle(
        "section_value", parent=styles["Normal"],
        fontName="Helvetica-Bold", fontSize=11, leading=13, textColor=GRAY_900,
    )
    section_sub = ParagraphStyle(
        "section_sub", parent=styles["Normal"],
        fontName="Helvetica", fontSize=8, leading=10, textColor=GRAY_500,
    )
    body = ParagraphStyle(
        "body", parent=styles["Normal"],
        fontName="Helvetica", fontSize=9, leading=12, textColor=GRAY_700,
    )
    body_bold = ParagraphStyle(
        "body_bold", parent=body, fontName="Helvetica-Bold",
    )
    small = ParagraphStyle(
        "small", parent=styles["Normal"],
        fontName="Helvetica", fontSize=7, leading=9, textColor=GRAY_500,
    )
    small_center = ParagraphStyle(
        "small_center", parent=small, alignment=TA_CENTER,
    )
    paid_badge = ParagraphStyle(
        "paid_badge", parent=styles["Normal"],
        fontName="Helvetica-Bold", fontSize=9, leading=11,
        textColor=GREEN, alignment=TA_CENTER,
    )
    amount_val = ParagraphStyle(
        "amount_val", parent=body_bold,
        fontSize=10, alignment=TA_RIGHT, textColor=GRAY_900,
    )
    total_val = ParagraphStyle(
        "total_val", parent=body_bold,
        fontSize=13, alignment=TA_RIGHT, textColor=GREEN,
    )

    story = []

    # =====================================================================
    # 1. Header band
    # =====================================================================
    header = Table(
        [[
            [
                Paragraph("ClassPay", brand),
                Paragraph("Class payments, simplified", brand_tag),
            ],
            [
                Paragraph("OFFICIAL RECEIPT", receipt_label),
                Paragraph(receipt.receipt_number, receipt_number),
            ],
        ]],
        colWidths=[CONTENT_W * 0.55, CONTENT_W * 0.45],
    )
    header.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), NAVY),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (0, 0), 12),
        ("RIGHTPADDING", (0, 0), (0, 0), 6),
        ("LEFTPADDING", (1, 0), (1, 0), 6),
        ("RIGHTPADDING", (1, 0), (1, 0), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 11),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 11),
    ]))
    story.append(header)
    story.append(Spacer(1, 5 * mm))

    # =====================================================================
    # 2. Status row — PAID badge + date issued
    # =====================================================================
    badge = Table(
        [[Paragraph("✓  PAID", paid_badge)]],
        colWidths=[22 * mm],
    )
    badge.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), GREEN_SOFT),
        ("BOX", (0, 0), (-1, -1), 0.5, GREEN),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))

    status_row = Table(
        [[
            badge,
            [
                Paragraph("DATE ISSUED", section_label),
                Paragraph(paid_at.strftime("%d %b %Y · %H:%M"), body_bold),
            ],
        ]],
        colWidths=[CONTENT_W * 0.35, CONTENT_W * 0.65],
    )
    status_row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(status_row)
    story.append(Spacer(1, 5 * mm))

    # =====================================================================
    # 3. Payer + reference row
    # =====================================================================
    payer = Table(
        [[
            [
                Paragraph("PAID BY", section_label),
                Spacer(1, 2),
                Paragraph(student.full_name, section_value),
                Paragraph(f"Index: {student.index_number}", section_sub),
            ],
            [
                Paragraph("PAYMENT REFERENCE", section_label),
                Spacer(1, 2),
                Paragraph(payment.paystack_reference or "—", body_bold),
                Paragraph("Paystack · Ghana", section_sub),
            ],
        ]],
        colWidths=[CONTENT_W * 0.6, CONTENT_W * 0.4],
    )
    payer.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(payer)
    story.append(Spacer(1, 4 * mm))
    story.append(HRFlowable(width="100%", thickness=0.5, color=GRAY_200))
    story.append(Spacer(1, 3 * mm))

    # =====================================================================
    # 4. Line item table
    # =====================================================================
    line_header = Table(
        [[
            Paragraph("DESCRIPTION", section_label),
            Paragraph(
                "AMOUNT",
                ParagraphStyle("amt_hdr", parent=section_label, alignment=TA_RIGHT),
            ),
        ]],
        colWidths=[CONTENT_W * 0.72, CONTENT_W * 0.28],
    )
    line_header.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), GRAY_100),
        ("LEFTPADDING", (0, 0), (0, 0), 8),
        ("RIGHTPADDING", (1, 0), (1, 0), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(line_header)

    item_row = Table(
        [[
            [
                Paragraph(payment.category.name, body_bold),
                Paragraph("Class payment", small),
            ],
            Paragraph(f"GHS {payment.amount:,.2f}", amount_val),
        ]],
        colWidths=[CONTENT_W * 0.72, CONTENT_W * 0.28],
    )
    item_row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (0, 0), 8),
        ("RIGHTPADDING", (1, 0), (1, 0), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, GRAY_200),
    ]))
    story.append(item_row)

    total_row = Table(
        [[
            Paragraph("TOTAL PAID", body_bold),
            Paragraph(f"GHS {payment.amount:,.2f}", total_val),
        ]],
        colWidths=[CONTENT_W * 0.72, CONTENT_W * 0.28],
    )
    total_row.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), GREEN_SOFT),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (0, 0), 8),
        ("RIGHTPADDING", (1, 0), (1, 0), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(total_row)
    story.append(Spacer(1, 2 * mm))
    story.append(Paragraph(
        f"<i>Amount in words:</i> {amount_to_words(payment.amount)}",
        small,
    ))
    story.append(Spacer(1, 5 * mm))

    # =====================================================================
    # 5. Received by + signature
    # =====================================================================
    rep_name = rep.display_name if rep else "ClassPay"
    received_by = Table(
        [[
            [
                Paragraph("RECEIVED BY", section_label),
                Spacer(1, 2),
                Paragraph(rep_name, section_value),
                Paragraph("on behalf of ClassPay", section_sub),
            ],
            [
                Paragraph("AUTHORISED SIGNATURE", section_label),
                Spacer(1, 10),
                HRFlowable(width="95%", thickness=0.5, color=GRAY_400),
            ],
        ]],
        colWidths=[CONTENT_W * 0.55, CONTENT_W * 0.45],
    )
    received_by.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(received_by)
    story.append(Spacer(1, 5 * mm))

    # =====================================================================
    # 6. Footer with QR code
    # =====================================================================
    story.append(HRFlowable(width="100%", thickness=0.5, color=GRAY_200))
    story.append(Spacer(1, 2 * mm))

    qr = _qr_drawing(verify_url, size=18 * mm)
    footer = Table(
        [[
            qr,
            [
                Paragraph("Verify this receipt", body_bold),
                Spacer(1, 2),
                Paragraph(
                    "Scan the QR code or visit the URL below to verify "
                    "authenticity of this payment.",
                    small,
                ),
                Spacer(1, 3),
                Paragraph(verify_url, small),
            ],
        ]],
        colWidths=[CONTENT_W * 0.22, CONTENT_W * 0.78],
    )
    footer.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (0, 0), 0),
        ("RIGHTPADDING", (0, 0), (0, 0), 8),
        ("LEFTPADDING", (1, 0), (1, 0), 0),
    ]))
    story.append(footer)
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph(
        "This is a computer-generated receipt. No physical signature is "
        f"required. © {timezone.now().year} ClassPay · classpay.app",
        small_center,
    ))

    # =====================================================================
    # Watermark
    # =====================================================================
    def _watermark(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica-Bold", 110)
        canvas.setFillColor(GREEN)
        try:
            canvas.setFillAlpha(0.05)
        except AttributeError:
            pass
        page_w, page_h = doc.pagesize
        canvas.translate(page_w / 2, page_h / 2)
        canvas.rotate(45)
        canvas.drawCentredString(0, 0, "PAID")
        canvas.restoreState()

    doc = BaseDocTemplate(
        buffer,
        pagesize=A5,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN,
        title=f"Receipt {receipt.receipt_number}",
        author="ClassPay",
        subject="Payment Receipt",
    )
    frame = Frame(
        MARGIN, MARGIN,
        PAGE_W - 2 * MARGIN,
        PAGE_H - 2 * MARGIN,
        id="main",
    )
    doc.addPageTemplates([
        PageTemplate(id="Receipt", frames=[frame], onPage=_watermark),
    ])
    doc.build(story)

    return buffer.getvalue()
