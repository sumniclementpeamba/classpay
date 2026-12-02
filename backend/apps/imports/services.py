import csv
import io
import re

from django.conf import settings
from django.db import IntegrityError, transaction
from openpyxl import load_workbook

from apps.accounts.models import User, UserRole
from apps.imports.models import ImportBatch
from apps.students.models import Gender, Student


# Index number construction — final format: UEB + unique + 26
INDEX_PREFIX = getattr(settings, "STUDENT_INDEX_PREFIX", "UEB")
INDEX_YEAR_SUFFIX = getattr(settings, "STUDENT_INDEX_YEAR_SUFFIX", "26")

# Detects a value already in final form, so we don't double-wrap.
_FULL_INDEX_RE = re.compile(
    rf"^{re.escape(INDEX_PREFIX)}\d+{re.escape(INDEX_YEAR_SUFFIX)}$"
)

REQUIRED_HEADERS = {"full_name", "gender", "index_number"}
ALLOWED_HEADERS = {"full_name", "gender", "email", "phone", "index_number"}

HEADER_ALIASES = {
    "name": "full_name",
    "student_name": "full_name",
    "student name": "full_name",
    "student": "full_name",
    "sex": "gender",
    "index": "index_number",
    "index no": "index_number",
    "index no.": "index_number",
    "index number": "index_number",
    "index_number": "index_number",
    "student_index": "index_number",
    "student index": "index_number",
}

GENDER_MAP = {
    "m": Gender.MALE,
    "male": Gender.MALE,
    "man": Gender.MALE,
    "boy": Gender.MALE,
    "f": Gender.FEMALE,
    "female": Gender.FEMALE,
    "woman": Gender.FEMALE,
    "girl": Gender.FEMALE,
    "o": Gender.OTHER,
    "other": Gender.OTHER,
}


def normalize_index_number(raw):
    """Convert CSV input to the final format: UEB + unique + 26.

    Accepts:
        09001       → UEB0900126
        UEB09001    → UEB0900126
        ueb09001    → UEB0900126
        UEB0900126  → UEB0900126   (already complete — used as-is)

    Empty input returns "".
    """
    if raw is None:
        return ""
    s = str(raw).strip().upper()
    if not s:
        return ""

    # Already complete? Don't touch it.
    if _FULL_INDEX_RE.match(s):
        return s

    # Strip the prefix if the user typed it (e.g. UEB09001 → 09001)
    if s.startswith(INDEX_PREFIX):
        s = s[len(INDEX_PREFIX):]

    return f"{INDEX_PREFIX}{s}{INDEX_YEAR_SUFFIX}"


def _normalize_header(h):
    if h is None:
        return ""
    raw = str(h).strip().lower()
    return HEADER_ALIASES.get(raw, raw)


def _normalize_gender(raw):
    if raw is None:
        return "", None
    v = str(raw).strip().lower()
    if not v:
        return "", None
    normalized = GENDER_MAP.get(v)
    if normalized is None:
        return "", f"Unrecognized gender '{raw}' (use Male, Female, or Other)"
    return normalized, None


def _row_to_parsed(row_num, values):
    full_name = values.get("full_name", "").strip()
    gender, gender_error = _normalize_gender(values.get("gender", ""))
    raw_index = values.get("index_number", "").strip()

    # Build the final index form here so the preview shows what will be saved.
    index_number = normalize_index_number(raw_index)

    error = ""
    if not full_name:
        error = "Name is empty"
    elif not raw_index:
        error = "Index number is empty"
    elif gender_error:
        error = gender_error

    return {
        "row_num": row_num,
        "full_name": full_name,
        "gender": gender,
        "email": values.get("email", "").strip(),
        "phone": values.get("phone", "").strip(),
        "index_number": index_number,
        "error": error,
    }


def _parse_xlsx(file_bytes):
    wb = load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True)
    sheet = wb.active
    rows_iter = sheet.iter_rows(values_only=True)
    header_row = next(rows_iter, None)
    if not header_row:
        raise ValueError("Empty spreadsheet.")
    headers = [_normalize_header(h) for h in header_row]

    missing = REQUIRED_HEADERS - set(headers)
    if missing:
        raise ValueError(
            f"Missing required columns: {', '.join(sorted(missing))}. "
            "The file must have at least 'name', 'gender', and 'index_number'."
        )

    col = {h: i for i, h in enumerate(headers) if h in ALLOWED_HEADERS}

    parsed = []
    for row_num, row in enumerate(rows_iter, start=2):
        if row is None or all(c is None or str(c).strip() == "" for c in row):
            continue
        values = {}
        for h, i in col.items():
            v = row[i] if i < len(row) else None
            values[h] = str(v).strip() if v is not None else ""
        parsed.append(_row_to_parsed(row_num, values))
    return parsed


def _parse_csv(file_bytes):
    try:
        text = file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = file_bytes.decode("latin-1")

    reader = csv.reader(io.StringIO(text))
    all_rows = list(reader)
    if not all_rows:
        raise ValueError("Empty CSV file.")

    header_row = all_rows[0]
    headers = [_normalize_header(h) for h in header_row]

    missing = REQUIRED_HEADERS - set(headers)
    if missing:
        raise ValueError(
            f"Missing required columns: {', '.join(sorted(missing))}. "
            "The file must have at least 'name', 'gender', and 'index_number'."
        )

    col = {h: i for i, h in enumerate(headers) if h in ALLOWED_HEADERS}

    parsed = []
    for row_num, row in enumerate(all_rows[1:], start=2):
        if not row or all(not str(c).strip() for c in row):
            continue
        values = {}
        for h, i in col.items():
            values[h] = row[i] if i < len(row) else ""
        parsed.append(_row_to_parsed(row_num, values))
    return parsed


def parse_file(filename, file_bytes):
    lower = filename.lower()
    if lower.endswith(".csv"):
        return _parse_csv(file_bytes)
    if lower.endswith(".xlsx"):
        return _parse_xlsx(file_bytes)
    raise ValueError("Unsupported file type. Upload a .csv or .xlsx file.")


@transaction.atomic
def confirm_import(batch):
    """Create Students + passwordless Users.

    index_number is already normalised to UEB<unique><26> by _row_to_parsed.
    Duplicates within the file or against existing rows are skipped here.
    """
    created = []
    skipped = 0

    for row in batch.parsed_rows:
        if row.get("error"):
            skipped += 1
            continue

        index_number = row.get("index_number", "").strip().upper()
        if not index_number:
            skipped += 1
            row["error"] = "Index number is empty"
            continue

        if Student.objects.filter(index_number=index_number).exists():
            skipped += 1
            row["error"] = f"Index number '{index_number}' already exists"
            continue

        try:
            user = User.objects.create_user(
                username=index_number,
                password=None,
                role=UserRole.STUDENT,
                full_name=row["full_name"],
                email=row.get("email", ""),
            )
            Student.objects.create(
                index_number=index_number,
                full_name=row["full_name"],
                gender=row.get("gender", ""),
                email=row.get("email", ""),
                phone=row.get("phone", ""),
                user=user,
            )
        except IntegrityError:
            skipped += 1
            row["error"] = "Duplicate index number or username"
            continue

        created.append(
            {"index_number": index_number, "full_name": row["full_name"]}
        )

    batch.status = ImportBatch.Status.CONFIRMED
    batch.created_count = len(created)
    batch.parsed_rows = batch.parsed_rows
    if skipped:
        batch.error_message = f"{skipped} row(s) skipped. See preview for details."
    batch.save(
        update_fields=[
            "status", "created_count", "parsed_rows",
            "error_message", "updated_at",
        ]
    )
    return created 
