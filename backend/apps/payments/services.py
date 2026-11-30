import hashlib
import hmac
import logging
import uuid
from decimal import Decimal
from urllib.parse import urlparse

import requests
from django.conf import settings
from django.utils import timezone

from .models import CourseRep, Payment

log = logging.getLogger(__name__)

PAYSTACK_INIT = "https://api.paystack.co/transaction/initialize"
PAYSTACK_VERIFY = "https://api.paystack.co/transaction/verify/{}"
PAYSTACK_SUBACCOUNT = "https://api.paystack.co/subaccount"

PLATFORM_FEE_RATE = Decimal("0.02")   # your 2%
PAYSTACK_FEE_RATE = Decimal("0.0195") # 1.95% Ghana


def paystack_configured():
    return bool(settings.PAYSTACK_SECRET_KEY)


def compute_split_amounts(amount):
    """Return (platform_fee, rep_share) before Paystack's own fee."""
    if amount is None:
        return Decimal("0.00"), Decimal("0.00")
    amount = Decimal(amount)
    platform_fee = (amount * PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
    rep_share = amount - platform_fee
    return platform_fee, rep_share


def compute_net_to_rep(amount):
    """What the rep actually receives after Paystack fee + GHS 1 MoMo transfer."""
    amount = Decimal(amount)
    platform_fee, rep_share = compute_split_amounts(amount)
    paystack_fee = (amount * PAYSTACK_FEE_RATE).quantize(Decimal("0.01"))
    net = rep_share - paystack_fee - Decimal("1.00")
    return max(net, Decimal("0.00"))


def _is_valid_email(email: str) -> bool:
    if not email or "@" not in email:
        return False
    local, _, domain = email.partition("@")
    if not local or "." not in domain:
        return False
    tld = domain.rsplit(".", 1)[-1].lower()
    return len(tld) >= 2 and tld not in {"local", "localhost", "test"}


def _is_public_url(url: str) -> bool:
    try:
        host = urlparse(url).hostname or ""
    except Exception:
        return False
    host = host.lower()
    if host in {"localhost", "127.0.0.1", "0.0.0.0"}:
        return False
    if host.startswith("192.168.") or host.startswith("10."):
        return False
    return "." in host


def create_paystack_subaccount(rep: CourseRep):
    """Create a subaccount that settles to the rep's MoMo/bank.
    The rep does NOT need their own Paystack account."""
    if not paystack_configured():
        log.error("Paystack is not configured; cannot create subaccount.")
        return None
    if rep.paystack_subaccount_code:
        return rep.paystack_subaccount_code

    email = (rep.user.email or "").strip()
    if not _is_valid_email(email):
        email = f"{rep.user.username.lower()}@reps.classpay.app"

    payload = {
        "business_name": rep.display_name,
        "settlement_bank": rep.settlement_bank,   # MTN / VOD / ATL
        "account_number": rep.account_number,
        "percentage_charge": float(PLATFORM_FEE_RATE * 100),  # 2.0
        "primary_contact_email": email,
        "primary_contact_phone": rep.account_number,
        "currency": "GHS",
    }
    headers = {
        "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
        "Content-Type": "application/json",
    }
    try:
        r = requests.post(
            PAYSTACK_SUBACCOUNT, json=payload, headers=headers, timeout=15
        )
    except requests.RequestException as exc:
        log.exception("Paystack subaccount network error: %s", exc)
        return None
    if not r.ok:
        log.error("Paystack subaccount %s: %s payload=%s", r.status_code, r.text, payload)
        return None
    try:
        data = r.json()
    except ValueError:
        log.error("Paystack subaccount non-JSON: %s", r.text[:500])
        return None
    if not data.get("status"):
        log.error("Paystack subaccount failed: %s", data)
        return None
    code = data["data"].get("subaccount_code")
    if not code:
        log.error("Paystack subaccount missing code: %s", data)
        return None
    rep.paystack_subaccount_code = code
    if not rep.account_name and data["data"].get("account_name"):
        rep.account_name = data["data"]["account_name"]
    rep.save(update_fields=[
        "paystack_subaccount_code", "account_name", "updated_at",
    ])
    return code


def initialize_paystack(payment, callback_url):
    """Initialise a Paystack transaction with optional split."""
    if not paystack_configured():
        return None

    email = (payment.student.email or "").strip()
    if not _is_valid_email(email):
        email = f"{payment.student.index_number.lower()}@students.classpay.app"

    try:
        amount_pesewas = int((payment.amount * 100).to_integral_value())
    except Exception:
        log.error("Cannot convert amount %r to pesewas", payment.amount)
        return None
    if amount_pesewas < 10:
        log.error("Amount too small for Paystack: GHS %s", payment.amount)
        return None

    ref = f"PAY-{uuid.uuid4().hex[:20].upper()}"
    payload = {
        "email": email,
        "amount": amount_pesewas,
        "currency": "GHS",
        "reference": ref,
        "metadata": {
            "student_index": payment.student.index_number,
            "category": payment.category.name,
            "payment_id": str(payment.id),
        },
    }

    if payment.rep and payment.rep.paystack_subaccount_code:
        payload["subaccount"] = payment.rep.paystack_subaccount_code
        # Rep absorbs Paystack's 1.95%, so your 2% is clean.
        payload["bearer"] = "subaccount"

    if callback_url and _is_public_url(callback_url):
        payload["callback_url"] = callback_url

    headers = {
        "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
        "Content-Type": "application/json",
    }
    try:
        r = requests.post(PAYSTACK_INIT, json=payload, headers=headers, timeout=15)
    except requests.RequestException as exc:
        log.exception("Paystack network error: %s", exc)
        return None
    if not r.ok:
        log.error("Paystack init %s: %s payload=%s", r.status_code, r.text, payload)
        return None
    try:
        data = r.json()
    except ValueError:
        log.error("Paystack non-JSON: %s", r.text[:500])
        return None
    if not data.get("status"):
        log.error("Paystack init failed: %s", data)
        return None

    payment.paystack_reference = ref
    payment.save(update_fields=["paystack_reference", "updated_at"])
    return {
        "authorization_url": data["data"]["authorization_url"],
        "access_code": data["data"].get("access_code"),
        "reference": ref,
    }


def verify_paystack(reference):
    if not paystack_configured():
        return False
    try:
        r = requests.get(
            PAYSTACK_VERIFY.format(reference),
            headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
            timeout=15,
        )
        r.raise_for_status()
        data = r.json()
        return bool(data.get("status") and data["data"].get("status") == "success")
    except Exception as exc:
        log.exception("Paystack verify error: %s", exc)
        return False


def verify_webhook_signature(body, signature):
    if not settings.PAYSTACK_SECRET_KEY:
        return False
    expected = hmac.new(
        settings.PAYSTACK_SECRET_KEY.encode(), body, hashlib.sha512
    ).hexdigest()
    return hmac.compare_digest(expected, signature or "")


def mark_payment_paid(payment):
    from apps.receipts.services import issue_receipt

    if payment.status == Payment.Status.PAID:
        return payment
    payment.status = Payment.Status.PAID
    payment.paid_at = timezone.now()
    payment.save(update_fields=["status", "paid_at", "updated_at"])
    issue_receipt(payment)
    return payment 