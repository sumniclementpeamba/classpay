import io
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A5
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle,
)

from .models import Receipt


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
# PDF
# ---------------------------------------------------------------------------

def build_receipt_pdf(receipt):
    """Return PDF bytes for a receipt, styled like an official bank slip."""
    payment = receipt.payment
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A5,
        leftMargin=15 * mm, rightMargin=15 * mm,
        topMargin=12 * mm, bottomMargin=12 * mm,
        title=f"Receipt {receipt.receipt_number}",
    )
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle(
        "H1", parent=styles["Heading1"], fontSize=16, leading=20,
        textColor=colors.HexColor("#0a2047"), spaceAfter=2,
    )
    small = ParagraphStyle("Small", parent=styles["Normal"], fontSize=8,
                           leading=10, textColor=colors.HexColor("#475569"))
    label = ParagraphStyle("Label", parent=styles["Normal"], fontSize=8,
                           textColor=colors.HexColor("#64748b"))
    value = ParagraphStyle("Value", parent=styles["Normal"], fontSize=10,
                           leading=13, textColor=colors.HexColor("#0f172a"))

    rep_name = payment.rep.display_name if payment.rep else "ClassPay"
    paid_at = payment.paid_at or timezone.now()

    elements = []

    # Header
    header = Table(
        [[
            Paragraph("CLASSPAY", h1),
            Paragraph(
                f"<b>OFFICIAL RECEIPT</b><br/>"
                f"<font size=8 color='#64748b'>{receipt.receipt_number}</font>",
                ParagraphStyle("Right", parent=styles["Normal"], alignment=2,
                               fontSize=10, leading=12),
            ),
        ]],
        colWidths=[80 * mm, 60 * mm],
    )
    header.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, -1), 1.2, colors.HexColor("#0a2047")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(header)
    elements.append(Spacer(1, 6 * mm))

    # Payer block
    payer = Table(
        [
            [Paragraph("PAID BY", label), Paragraph("STUDENT ID", label)],
            [Paragraph(payment.student.full_name, value),
             Paragraph(payment.student.index_number, value)],
        ],
        colWidths=[90 * mm, 50 * mm],
    )
    payer.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    elements.append(payer)
    elements.append(Spacer(1, 4 * mm))

    # Payment details
    details = Table(
        [
            [Paragraph("DESCRIPTION", label), Paragraph("AMOUNT", label)],
            [
                Paragraph(
                    f"{payment.category.name}<br/>"
                    f"<font size=8 color='#64748b'>Reference: "
                    f"{payment.paystack_reference or '—'}</font>",
                    value,
                ),
                Paragraph(f"<b>GHS {payment.amount:,.2f}</b>", value),
            ],
        ],
        colWidths=[105 * mm, 35 * mm],
    )
    details.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.5, colors.HexColor("#cbd5e1")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(details)
    elements.append(Spacer(1, 3 * mm))

    # Amount in words
    elements.append(Paragraph(
        f"<b>Amount in words:</b> {amount_to_words(payment.amount)}", small,
    ))
    elements.append(Spacer(1, 4 * mm))

    # Received by
    received = Table(
        [
            [Paragraph("RECEIVED BY", label), Paragraph("DATE", label)],
            [
                Paragraph(f"{rep_name}<br/>"
                          f"<font size=8 color='#64748b'>on behalf of ClassPay</font>",
                          value),
                Paragraph(paid_at.strftime("%d %b %Y, %H:%M"), value),
            ],
        ],
        colWidths=[90 * mm, 50 * mm],
    )
    received.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    elements.append(received)
    elements.append(Spacer(1, 10 * mm))

    # Signature + stamp
    sig = Table(
        [[
            Paragraph("_________________________<br/>Authorised signature",
                      label),
            Paragraph(
                "<font size=9 color='#16a34a'><b>✓ PAID</b></font>",
                ParagraphStyle("Stamp", parent=styles["Normal"], alignment=2),
            ),
        ]],
        colWidths=[90 * mm, 50 * mm],
    )
    sig.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "BOTTOM")]))
    elements.append(sig)
    elements.append(Spacer(1, 6 * mm))

    elements.append(Paragraph(
        "This is a computer-generated receipt. Keep it as proof of payment. "
        "Verify authenticity at classpay.app/verify.",
        ParagraphStyle("Footer", parent=small, alignment=1),
    ))

    doc.build(elements)
    return buffer.getvalue() 