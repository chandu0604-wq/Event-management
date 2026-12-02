from io import BytesIO
import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.core.config import get_settings


def generate_certificate_pdf(
    certificate_uid: str,
    recipient_name: str,
    roll_no: str | None,
    event_name: str,
    event_date: str,
    college_name: str,
    dept_name: str,
    role_label: str,
    issued_at_str: str,
) -> bytes:
    """Generate a high-end Sapthagiri NPS University PDF certificate with embedded QR verification code."""
    settings = get_settings()
    verify_url = f"{settings.APP_BASE_URL.rstrip('/')}/verify/{certificate_uid}"

    qr = qrcode.QRCode(version=1, box_size=8, border=2)
    qr.add_data(verify_url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#0F172A", back_color="white").convert("RGB")

    qr_buffer = BytesIO()
    qr_img.save(qr_buffer, format="PNG")
    qr_buffer.seek(0)

    buffer = BytesIO()
    width, height = landscape(A4)
    c = canvas.Canvas(buffer, pagesize=landscape(A4))
    c.setTitle(f"CAMPUSX Certificate - {certificate_uid}")

    # Deep Navy Background
    c.setFillColor(colors.HexColor("#070B16"))
    c.rect(0, 0, width, height, fill=1, stroke=0)

    # Subtle Geometric Accent Panels
    c.setFillColor(colors.HexColor("#0F172A"))
    c.roundRect(14 * mm, 14 * mm, width - 28 * mm, height - 28 * mm, 10, fill=1, stroke=0)

    # Electric Blue & Violet Outer/Inner Borders
    c.setStrokeColor(colors.HexColor("#3B82F6"))
    c.setLineWidth(2.2)
    c.roundRect(14 * mm, 14 * mm, width - 28 * mm, height - 28 * mm, 10, fill=0, stroke=1)

    c.setStrokeColor(colors.HexColor("#8B5CF6"))
    c.setLineWidth(0.8)
    c.roundRect(18 * mm, 18 * mm, width - 36 * mm, height - 36 * mm, 8, fill=0, stroke=1)

    # Top Header Band
    c.setFillColor(colors.HexColor("#60A5FA"))
    c.setFont("Helvetica-Bold", 11)
    c.drawCentredString(width / 2, height - 31 * mm, "CAMPUSX  |  OFFICIAL VERIFIED CREDENTIAL")

    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 20)
    c.drawCentredString(width / 2, height - 41 * mm, college_name.upper())

    c.setFillColor(colors.HexColor("#94A3B8"))
    c.setFont("Helvetica", 11)
    c.drawCentredString(width / 2, height - 48 * mm, f"Department of {dept_name}")

    # Title
    c.setFillColor(colors.HexColor("#A78BFA"))
    c.setFont("Helvetica-Bold", 30)
    c.drawCentredString(width / 2, height - 67 * mm, "CERTIFICATE OF ACHIEVEMENT")

    # Divider Line
    c.setStrokeColor(colors.HexColor("#3B82F6"))
    c.setLineWidth(1.2)
    c.line(width / 2 - 70 * mm, height - 72 * mm, width / 2 + 70 * mm, height - 72 * mm)

    # Body Copy
    c.setFillColor(colors.HexColor("#CBD5E1"))
    c.setFont("Helvetica", 13)
    c.drawCentredString(width / 2, height - 86 * mm, "This certificate is proudly presented to")

    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 28)
    c.drawCentredString(width / 2, height - 101 * mm, recipient_name)

    if roll_no:
        c.setFillColor(colors.HexColor("#60A5FA"))
        c.setFont("Helvetica-Bold", 11)
        c.drawCentredString(width / 2, height - 109 * mm, f"USN / Roll No: {roll_no}")

    c.setFillColor(colors.HexColor("#CBD5E1"))
    c.setFont("Helvetica", 13)
    c.drawCentredString(
        width / 2,
        height - 122 * mm,
        f"for outstanding involvement as {role_label} in",
    )

    c.setFillColor(colors.HexColor("#93C5FD"))
    c.setFont("Helvetica-Bold", 19)
    c.drawCentredString(width / 2, height - 134 * mm, event_name)

    c.setFillColor(colors.HexColor("#94A3B8"))
    c.setFont("Helvetica", 11)
    c.drawCentredString(
        width / 2,
        height - 143 * mm,
        f"Conducted on {event_date}  •  Issued on {issued_at_str}",
    )

    # Signatures & QR Block
    sig_y = 35 * mm
    c.setStrokeColor(colors.HexColor("#475569"))
    c.setLineWidth(0.9)
    c.line(34 * mm, sig_y + 10 * mm, 92 * mm, sig_y + 10 * mm)
    c.line(110 * mm, sig_y + 10 * mm, 168 * mm, sig_y + 10 * mm)

    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 10)
    c.drawCentredString(63 * mm, sig_y + 4 * mm, "Dean of Innovation & Events")
    c.drawCentredString(139 * mm, sig_y + 4 * mm, "Faculty Coordinator, SNPSU")

    c.setFillColor(colors.HexColor("#94A3B8"))
    c.setFont("Helvetica", 8.5)
    c.drawCentredString(63 * mm, sig_y - 1 * mm, "Sapthagiri NPS University")
    c.drawCentredString(139 * mm, sig_y - 1 * mm, dept_name)

    # QR Code Frame on bottom-right
    qr_size = 28 * mm
    qr_x = width - 58 * mm
    qr_y = 26 * mm
    c.setFillColor(colors.white)
    c.roundRect(qr_x - 2 * mm, qr_y - 2 * mm, qr_size + 4 * mm, qr_size + 4 * mm, 4, fill=1, stroke=0)
    c.drawImage(ImageReader(qr_buffer), qr_x, qr_y, width=qr_size, height=qr_size)

    c.setFillColor(colors.HexColor("#CBD5E1"))
    c.setFont("Helvetica-Bold", 8)
    c.drawCentredString(qr_x + qr_size / 2, qr_y - 6 * mm, "SCAN TO VERIFY")

    # Certificate UID badge on bottom-left
    c.setFillColor(colors.HexColor("#64748B"))
    c.setFont("Helvetica", 8.5)
    c.drawString(34 * mm, 23 * mm, f"Certificate ID: {certificate_uid}")

    c.showPage()
    c.save()
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
