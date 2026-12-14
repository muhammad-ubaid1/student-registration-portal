from io import BytesIO
from pathlib import Path
import os
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image

styles = getSampleStyleSheet()
TITLE = ParagraphStyle('TitleCenter', parent=styles['Title'], alignment=TA_CENTER, fontSize=18, leading=22)
SUBTITLE = ParagraphStyle('Subtitle', parent=styles['Normal'], alignment=TA_CENTER, fontSize=9, textColor=colors.grey)
SMALL = ParagraphStyle('Small', parent=styles['Normal'], fontSize=8, leading=10)


def _doc(buffer, title, pagesize=A4):
    return SimpleDocTemplate(buffer, pagesize=pagesize, rightMargin=12*mm, leftMargin=12*mm, topMargin=14*mm, bottomMargin=12*mm, title=title)


def _header(story, title, subtitle=None):
    story.append(Paragraph(title, TITLE))
    if subtitle:
        story.append(Spacer(1, 2*mm))
        story.append(Paragraph(subtitle, SUBTITLE))
    story.append(Spacer(1, 6*mm))


def _table(data, widths=None):
    table = Table(data, colWidths=widths, repeatRows=1)
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1f2937')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#9ca3af')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 7.5),
        ('LEADING', (0, 0), (-1, -1), 9),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f3f4f6')]),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    return table


def students_pdf(rows):
    buffer = BytesIO()
    doc = _doc(buffer, 'Students Report', landscape(A4))
    story = []
    _header(story, 'Student Registration Portal — Students Report', f'Generated {datetime.now():%d %b %Y, %H:%M}')
    data = [['Enrolment', 'Name', 'Father Name', 'Email', 'Phone', 'Department', 'Sem.', 'Gender', 'Date of Birth']]
    for s in rows:
        dob = s.get('date_of_birth')

        if dob:
            if hasattr(dob, 'strftime'):
                dob = dob.strftime('%Y-%m-%d')
            else:
                dob = str(dob)[:10]
        else:
            dob = ''

        data.append([
            s.get('enrolment_no', ''),
            s.get('full_name', ''),
            s.get('father_name', '') or '',
            s.get('email', ''),
            s.get('phone', '') or '',
            s.get('department', '') or '',
            s.get('semester', '') or '',
            s.get('gender', '') or '',
            dob
        ])

        # data.append([s.get('enrolment_no',''), s.get('full_name',''), s.get('father_name','') or '', s.get('email',''), s.get('phone','') or '', s.get('department','') or '', s.get('semester','') or '', s.get('gender','') or '', s.get('date_of_birth','') ])
    story.append(_table(data, [24*mm, 35*mm, 30*mm, 48*mm, 27*mm, 35*mm, 12*mm, 18*mm, 30*mm]))
    doc.build(story)
    return buffer.getvalue()


def courses_pdf(rows):
    buffer = BytesIO()
    doc = _doc(buffer, 'Courses Report', A4)
    story = []
    _header(story, 'Student Registration Portal — Courses Report', f'Generated {datetime.now():%d %b %Y, %H:%M}')
    data = [['Course No.', 'Course Name','Department', 'Semester', 'Credits']]
    for c in rows:
        data.append([c.get('course_no',''), c.get('course_name',''),c.get('department',''), c.get('semester',''), c.get('credits','')])
    story.append(_table(data, [35*mm, 50*mm,45*mm, 20*mm, 20*mm]))
    doc.build(story)
    return buffer.getvalue()


def registration_pdf(payload):
    buffer = BytesIO()
    doc = _doc(buffer, 'Student Registration')
    story = []
    student = payload.get('student', {})
    reg = payload.get('registration', {})
    _header(story, 'Student Course Registration', 'Official registration record')

    info = [
        ['Enrolment No.', str(student.get('enrolment_no','')), 'Program', str(student.get('program','') or '')],
        ['Student Name', str(student.get('full_name','')), 'Semester', str(student.get('semester','') or '')],
        ['Father Name', str(student.get('father_name','') or ''), 'Email', str(student.get('email',''))],
        ['Phone', str(student.get('phone','') or ''), 'Status', str(reg.get('status',''))],
    ]
    info_table = Table(info, colWidths=[32*mm, 62*mm, 28*mm, 53*mm])
    info_table.setStyle(TableStyle([
        ('GRID', (0,0), (-1,-1), 0.4, colors.HexColor('#9ca3af')),
        ('BACKGROUND', (0,0), (0,-1), colors.HexColor('#f3f4f6')),
        ('BACKGROUND', (2,0), (2,-1), colors.HexColor('#f3f4f6')),
        ('FONTNAME', (0,0), (0,-1), 'Helvetica-Bold'),
        ('FONTNAME', (2,0), (2,-1), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,-1), 8.5),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(info_table)
    story.append(Spacer(1, 7*mm))

    data = [['#', 'Course No.', 'Course Name', 'Mode', 'Credits']]
    total = 0
    for idx, c in enumerate(reg.get('courses', []), 1):
        credits = int(c.get('credits', 0))
        total += credits
        data.append([idx, c.get('courseNo',''), c.get('courseName',''), c.get('mode',''), credits])
    data.append(['', '', '', 'Total Credits', total])
    table = _table(data, [12*mm, 30*mm, 90*mm, 24*mm, 25*mm])
    table.setStyle(TableStyle([
        ('BACKGROUND', (3,-1), (-1,-1), colors.HexColor('#e5e7eb')),
        ('FONTNAME', (3,-1), (-1,-1), 'Helvetica-Bold')
    ]))
    story.append(table)
    story.append(Spacer(1, 6*mm))
    submitted = reg.get('submittedAt') or ''
    story.append(Paragraph(f'Submitted at: {submitted}', SMALL))
    story.append(Spacer(1, 12*mm))
    story.append(Paragraph('This document was generated electronically by the Student Registration Portal.', SMALL))
    doc.build(story)
    return buffer.getvalue()



def _resolve_profile_picture(photo_value):
    """Resolve a profile picture stored under ../server/uploads/."""

    if not photo_value:
        return None

    raw = str(photo_value).strip()
    if not raw:
        return None

    filename = Path(raw.replace("\\", "/")).name
    if not filename:
        return None

    project_root = Path(__file__).resolve().parent.parent
    image_path = project_root / "server" / "uploads" / filename

    if image_path.is_file():
        print(image_path)
        return str(image_path)


    return None


def _load_profile_picture(photo_value):
    """Load a profile picture directly from ../server/uploads/."""

    photo_path = _resolve_profile_picture(photo_value)

    if not photo_path:
        return None

    try:
        return Image(
            photo_path,
            width=35 * mm,
            height=45 * mm,
        )
    except Exception as exc:
        print(f"Could not load profile picture: {exc}")
        return None



def student_detail_pdf(payload):
    """
    Generate the Admin student-details PDF.

    Layout:
        ALIGARH MUSLIM UNIVERSITY
        STUDENT REGISTRATION CARD

        [ Photo ] [ Student details ]

        REGISTERED COURSES
        Course No. | Course Name | Mode | Credits
    """
    buffer = BytesIO()

    doc = _doc(
        buffer,
        'Student Registration Card',
        A4,
    )

    story = []

    student = payload.get('student', {}) or {}
    reg = payload.get('registration', {}) or {}

    # ------------------------------------------------------------
    # Styles
    # ------------------------------------------------------------
    university_style = ParagraphStyle(
        'UniversityName',
        parent=styles['Title'],
        alignment=TA_CENTER,
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#111827'),
        spaceAfter=2 * mm,
    )

    card_style = ParagraphStyle(
        'RegistrationCardTitle',
        parent=styles['Heading2'],
        alignment=TA_CENTER,
        fontSize=13,
        leading=16,
        textColor=colors.HexColor('#1f2937'),
        spaceAfter=2 * mm,
    )

    generated_style = ParagraphStyle(
        'GeneratedDate',
        parent=styles['Normal'],
        alignment=TA_CENTER,
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#6b7280'),
    )

    detail_label_style = ParagraphStyle(
        'DetailLabel',
        parent=styles['Normal'],
        fontSize=8.5,
        leading=10.5,
        textColor=colors.HexColor('#4b5563'),
        spaceAfter=0,
    )

    detail_value_style = ParagraphStyle(
        'DetailValue',
        parent=styles['Normal'],
        fontSize=9,
        leading=11.5,
        textColor=colors.HexColor('#111827'),
        spaceAfter=0,
    )

    section_style = ParagraphStyle(
        'CourseSectionTitle',
        parent=styles['Heading2'],
        fontSize=12,
        leading=15,
        textColor=colors.HexColor('#111827'),
        spaceBefore=0,
        spaceAfter=3 * mm,
    )

    # ------------------------------------------------------------
    # Header
    # ------------------------------------------------------------
    story.append(
        Paragraph(
            'ZAKIR HUSAIN COLLEGE OF ENGG AND TECHNOLOGY, ALIGARH MUSLIM UNIVERSITY ',
            university_style,
        )
    )

    story.append(
        Paragraph(
            'STUDENT REGISTRATION CARD',
            card_style,
        )
    )

    story.append(
        Paragraph(
            f'Generated {datetime.now():%d %b %Y, %H:%M}',
            generated_style,
        )
    )

    story.append(Spacer(1, 7 * mm))

    # ------------------------------------------------------------
    # Profile photo
    # ------------------------------------------------------------
    photo_value = (
        student.get('profile_picture')
        or student.get('profilePicture')
        or student.get('profile_picture_url')
        or student.get('profilePictureUrl')
    )

    photo = _load_profile_picture(photo_value)

    if photo is None:
        photo = Paragraph(
            'Photo',
            ParagraphStyle(
                'PhotoPlaceholder',
                parent=detail_value_style,
                alignment=TA_CENTER,
                fontSize=9,
                leading=11,
                textColor=colors.HexColor('#6b7280'),
            ),
        )

    # ------------------------------------------------------------
    # Student details
    # ------------------------------------------------------------
    def detail_row(label, value):
        return [
            Paragraph(str(label), detail_label_style),
            Paragraph(
                str(value or '—'),
                detail_value_style,
            ),
        ]

    # Requested fields only.
    # Phone, address and registration status are omitted.
    # Department supports the new schema; program is a fallback
    # for older records.
    detail_data = [
        detail_row(
            'Enrolment No.',
            student.get('enrolment_no', ''),
        ),
        detail_row(
            'Full Name',
            student.get('full_name', ''),
        ),
        detail_row(
            'Father Name',
            student.get('father_name', ''),
        ),
        detail_row(
            'Date of Birth',
            str(student.get('date_of_birth', '') or '')[:10],
        ),
        detail_row(
            'Gender',
            student.get('gender', ''),
        ),
        detail_row(
            'Email',
            student.get('email', ''),
        ),
        detail_row(
            'Department',
            student.get('department')
            or student.get('program')
            or '',
        ),
        detail_row(
            'Semester',
            student.get('semester', ''),
        ),
    ]

    details_table = Table(
        detail_data,
        colWidths=[
            36 * mm,
            105 * mm,
        ],
        rowHeights=[
            7.2 * mm
        ] * len(detail_data),
    )

    details_table.setStyle(
        TableStyle(
            [
                (
                    'VALIGN',
                    (0, 0),
                    (-1, -1),
                    'MIDDLE',
                ),
                (
                    'LINEBELOW',
                    (0, 0),
                    (-1, -1),
                    0.35,
                    colors.HexColor('#d1d5db'),
                ),
                (
                    'LEFTPADDING',
                    (0, 0),
                    (-1, -1),
                    4,
                ),
                (
                    'RIGHTPADDING',
                    (0, 0),
                    (-1, -1),
                    4,
                ),
                (
                    'TOPPADDING',
                    (0, 0),
                    (-1, -1),
                    1,
                ),
                (
                    'BOTTOMPADDING',
                    (0, 0),
                    (-1, -1),
                    1,
                ),
            ]
        )
    )

    # Photo on left, details on right.
    profile_table = Table(
        [[photo, details_table]],
        colWidths=[
            43 * mm,
            146 * mm,
        ],
        rowHeights=[60 * mm],
    )

    profile_table.setStyle(
        TableStyle(
            [
                (
                    'BOX',
                    (0, 0),
                    (-1, -1),
                    0.6,
                    colors.HexColor('#9ca3af'),
                ),
                (
                    'VALIGN',
                    (0, 0),
                    (-1, -1),
                    'MIDDLE',
                ),
                (
                    'ALIGN',
                    (0, 0),
                    (0, 0),
                    'CENTER',
                ),
                (
                    'LEFTPADDING',
                    (0, 0),
                    (-1, -1),
                    7,
                ),
                (
                    'RIGHTPADDING',
                    (0, 0),
                    (-1, -1),
                    7,
                ),
                (
                    'TOPPADDING',
                    (0, 0),
                    (-1, -1),
                    6,
                ),
                (
                    'BOTTOMPADDING',
                    (0, 0),
                    (-1, -1),
                    6,
                ),
            ]
        )
    )

    story.append(profile_table)
    story.append(Spacer(1, 8 * mm))

    # ------------------------------------------------------------
    # Registered courses
    # ------------------------------------------------------------
    story.append(
        Paragraph(
            'REGISTERED COURSES',
            section_style,
        )
    )

    data = [[
        'Course No.',
        'Course Name',
        'Mode',
        'Credits',
    ]]

    total = 0
    courses = reg.get('courses') or []

    for c in courses:
        credits = int(c.get('credits', 0) or 0)
        total += credits

        data.append([
            c.get(
                'courseNo',
                c.get('course_no', ''),
            ),
            c.get(
                'courseName',
                c.get('course_name', ''),
            ),
            c.get('mode', ''),
            credits,
        ])

    if not courses:
        data.append([
            '—',
            'No courses registered.',
            '—',
            '—',
        ])

    data.append([
        '',
        '',
        'Total Credits',
        total,
    ])

    course_table = _table(
        data,
        [
            34 * mm,
            105 * mm,
            25 * mm,
            25 * mm,
        ],
    )

    course_table.setStyle(
        TableStyle(
            [
                (
                    'BACKGROUND',
                    (2, -1),
                    (-1, -1),
                    colors.HexColor('#e5e7eb'),
                ),
                (
                    'FONTNAME',
                    (2, -1),
                    (-1, -1),
                    'Helvetica-Bold',
                ),
                (
                    'ALIGN',
                    (2, -1),
                    (-1, -1),
                    'RIGHT',
                ),
                (
                    'VALIGN',
                    (0, 0),
                    (-1, -1),
                    'MIDDLE',
                ),
            ]
        )
    )

    story.append(course_table)
    story.append(Spacer(1, 68 * mm))

    # ------------------------------------------------------------
    # Chairman's signature - bottom right
    # ------------------------------------------------------------
    signature_line = Table(
        [['']],
        colWidths=[58 * mm],
        rowHeights=[11 * mm],
    )

    signature_line.setStyle(
        TableStyle([
            ('LINEBELOW', (0, 0), (0, 0), 0.8, colors.HexColor('#374151')),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ])
    )

    signature_label = Paragraph(
        "Chairman's Signature",
        ParagraphStyle(
            'ChairmanSignature',
            parent=SMALL,
            alignment=TA_CENTER,
            fontName='Helvetica-Bold',
            fontSize=8.5,
            leading=10,
            textColor=colors.HexColor('#374151'),
        ),
    )

    signature_block = Table(
        [[signature_line], [signature_label]],
        colWidths=[58 * mm],
        rowHeights=[11 * mm, 6 * mm],
    )

    signature_block.setStyle(
        TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ])
    )

    signature_wrapper = Table(
        [['', signature_block]],
        colWidths=[121 * mm, 58 * mm],
    )

    signature_wrapper.setStyle(
        TableStyle([
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'BOTTOM'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ])
    )

    story.append(signature_wrapper)
    story.append(Spacer(1, 8 * mm))

    # ------------------------------------------------------------
    # Footer note
    # ------------------------------------------------------------
    footer_style = ParagraphStyle(
        'RegistrationCardFooter',
        parent=SMALL,
        alignment=TA_CENTER,
        fontSize=7.5,
        leading=9,
        textColor=colors.HexColor('#6b7280'),
    )

    story.append(
        Paragraph(
            'This document was generated electronically by the Student Registration Portal.',
            footer_style,
        )
    )

    doc.build(story)

    return buffer.getvalue()


def all_student_registrations_pdf(rows):
    buffer = BytesIO()
    doc = _doc(
        buffer,
        'All Students Registration Report',
        landscape(A4)
    )

    story = []

    _header(
        story,
        'Student Registration Portal — All Students & Registered Courses',
        f'Generated {datetime.now():%d %b %Y, %H:%M}'
    )

    # Table header
    data = [[
        'Enrolment',
        'Student Name',
        'Semester',
        'Registered Courses',
        'Status'
    ]]

    # One row per student
    for student in rows:

        courses = student.get('courses') or []

        if courses:
            course_details = []

            for c in courses:
                course_no = c.get('course_no', '')
                course_name = c.get('course_name', '')
                mode = c.get('mode', '')
                credits = c.get('credits', '')

                course_details.append(
                    f'{course_no} - {course_name} '
                    f'(Mode: {mode}, Credits: {credits})'
                )

            # Put every course on a separate line
            registered_courses = '<br/>'.join(course_details)

        else:
            registered_courses = 'No courses registered.'

        data.append([
            student.get('enrolment_no', ''),
            student.get('full_name', ''),
            student.get('semester', '') or '',
            Paragraph(registered_courses, SMALL),
            student.get('status', 'NOT_STARTED')
        ])

    # Create table
    table = _table(
        data,
        [
            28 * mm,    # Enrolment
            38 * mm,    # Student Name
            20 * mm,    # Semester
            115 * mm,   # Registered Courses
            27 * mm     # Status
        ]
    )

    story.append(table)

    doc.build(story)

    return buffer.getvalue()

def build_pdf(report_type, data):
    if report_type == 'students':
        return students_pdf(data)
    if report_type == 'courses':
        return courses_pdf(data)
    if report_type == 'registration':
        return registration_pdf(data)
    if report_type == 'student_detail':
        return student_detail_pdf(data)
    if report_type == 'all_student_registrations':
        return all_student_registrations_pdf(data)
    raise ValueError(f'Unsupported PDF type: {report_type}')
