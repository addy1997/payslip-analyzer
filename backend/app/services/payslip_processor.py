import pytesseract
from pdf2image import convert_from_path
from pdfminer.high_level import extract_text as pdf_extract_text
import pdfplumber
import logging
import re
from datetime import datetime
import os
from typing import Dict, Any, Optional
import magic

def extract_text_from_file(filepath: str) -> str:
    """Extract text from a file (PDF or image) using OCR."""
    mime = magic.Magic(mime=True)
    file_type = mime.from_file(filepath)
    
    try:
        if file_type == 'application/pdf':
            return extract_text_from_pdf(filepath)
        elif file_type.startswith('image/'):
            return extract_text_from_image(filepath)
        else:
            raise ValueError(f"Unsupported file type: {file_type}")
    except Exception as e:
        raise Exception(f"Error extracting text: {str(e)}")

def parse_pdf_tables(pdf_path: str) -> Dict[str, Any]:
    """Use pdfplumber to extract tabular earnings/deductions and totals.
    Returns keys: earnings_items (list), deduction_items (list), total_pay, total_deductions
    """
    results: Dict[str, Any] = {
        'earnings_items': [],
        'deduction_items': [],
        'total_pay': None,
        'total_deductions': None,
    }

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                # Extract tables with generous settings
                tables = page.extract_tables({
                    'vertical_strategy': 'lines',
                    'horizontal_strategy': 'lines',
                    'snap_tolerance': 3,
                    'join_tolerance': 3,
                    'edge_min_length': 3,
                }) or []

                for tbl in tables:
                    # Normalize rows: strip cells
                    norm_rows = []
                    for row in tbl:
                        if not row:
                            continue
                        norm_rows.append([(cell or '').strip() for cell in row])
                    if not norm_rows:
                        continue

                    # Try to identify a header row
                    header = norm_rows[0]
                    lower_header = [h.lower() for h in header]

                    # Simple heuristics for earnings table
                    if any('description' in h for h in lower_header) and any(('rate' in h) or ('value' in h) for h in lower_header):
                        desc_idx = next((i for i, h in enumerate(lower_header) if 'description' in h), None)
                        # Prefer "This Period" or rightmost numeric for value column
                        value_idx = None
                        for i, h in enumerate(lower_header):
                            if 'this period' in h or 'value' in h or 'amount' in h:
                                value_idx = i
                        if value_idx is None:
                            value_idx = len(header) - 1

                        for r in norm_rows[1:]:
                            if desc_idx is None or desc_idx >= len(r) or value_idx >= len(r):
                                continue
                            desc = r[desc_idx]
                            val_raw = r[value_idx]
                            if not desc:
                                continue
                            amt = _to_float_amount(val_raw)
                            if amt is None:
                                continue
                            # Try classify by section titles seen on page area text
                            # We cannot reliably know section, so push both and decide later
                            # Heuristic: negative amounts likely deductions (e.g., US S + -334.62)
                            if amt < 0:
                                results['deduction_items'].append({'description': desc, 'amount': abs(amt)})
                            else:
                                results['earnings_items'].append({'description': desc, 'amount': amt})

                    # Totals row detection
                    for r in norm_rows:
                        joined = ' '.join(r).lower()
                        if 'total pay' in joined:
                            amt = _to_float_amount(' '.join(r))
                            if amt is not None:
                                results['total_pay'] = amt
                        if 'total deductions' in joined or 'deductions total' in joined:
                            amt = _to_float_amount(' '.join(r))
                            if amt is not None:
                                results['total_deductions'] = amt

            return results
    except Exception:
        # Silently ignore table parsing errors; text parsing will still work
        return results

def _to_float_amount(text_val: str) -> Optional[float]:
    """Convert a text containing currency/number into float, or None."""
    if not text_val:
        return None
    m = re.findall(r"(?:GBP\s*)?£?\s*(-?[0-9]{1,3}(?:[ ,]\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)", text_val, flags=re.IGNORECASE)
    if not m:
        return None
    try:
        raw = m[-1]
        return float(raw.replace(',', '').replace(' ', ''))
    except ValueError:
        return None

def extract_text_from_pdf(pdf_path: str) -> str:
    """Extract text from a PDF file using text layer first (pdfplumber -> pdfminer), OCR as fallback."""
    try:
        logger = logging.getLogger(__name__)

        # 1) Try extracting text layer with pdfplumber (preserves layout better)
        text = ""
        try:
            with pdfplumber.open(pdf_path) as pdf:
                pages_text = []
                for page in pdf.pages:
                    pt = page.extract_text() or ""
                    pages_text.append(pt)
                text = "\n".join(pages_text)
            if text and text.strip():
                logger.info("pdfplumber extracted %d characters", len(text))
                return text
        except Exception as e:
            logger.warning("pdfplumber failed: %s", e)

        # 2) Try pdfminer text extraction
        miner_text = pdf_extract_text(pdf_path) or ""
        if miner_text and miner_text.strip():
            logger.info("pdfminer extracted %d characters", len(miner_text))
            return miner_text

        # 3) Fallback to OCR if no text was found
        pages = convert_from_path(pdf_path, dpi=300)
        ocr_text = ""
        for page in pages:
            ocr_text += pytesseract.image_to_string(page) + "\n"
        logger.info("OCR extracted %d characters", len(ocr_text))
        return ocr_text
    except Exception as e:
        raise Exception(f"Error processing PDF: {str(e)}")

def extract_text_from_image(image_path: str) -> str:
    """Extract text from an image file."""
    try:
        return pytesseract.image_to_string(image_path)
    except Exception as e:
        raise Exception(f"Error processing image: {str(e)}")

def parse_payslip(text: str) -> Dict[str, Any]:
    """Parse the extracted text to extract payslip information."""
    result = {
        'employee_name': extract_pattern(text, r'(?i)name[:\s]+([A-Za-z\s,.-]+)(?:\n|$)'),
        'employee_id': extract_pattern(text, r'(?i)(?:employee|staff)[\s]*(?:id|number|no\.?)[:\s]+([A-Za-z0-9-]+)'),
        'pay_date': extract_date(text),
        'pay_period': extract_pattern(text, r'(?i)pay\s*period[:\s]+([^\n]+)'),
        'basic_salary': extract_currency(text, r'(?i)basic(?:\s*salary)?[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'gross_pay': extract_currency(text, r'(?i)(?:gross(?:\s*pay)?|total\s*(?:pay|earnings)|total\s*gross)[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'gross_pay_for_paye': extract_currency(text, r'(?i)gross\s*pay\s*for\s*paye[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'total_pay': extract_currency(text, r'(?i)total\s*pay[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'net_pay': extract_currency(text, r'(?i)(?:net(?:\s*pay)?|take\s*home(?:\s*pay)?|net\s*payment)[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'tax_code': extract_pattern(text, r'(?i)tax\s*code[\s:]+([0-9A-Za-z/]+)'),
        'tax_amount': extract_currency(text, r'(?i)(?:tax|PAYE|income\s*tax)[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'national_insurance': extract_currency(text, r'(?i)(?:national\s*insurance|\bNI\b|NI\s*Cont(?:ributions)?)[:\s£$]*(?:GBP\s*)?([\d,.]+)'),
        'pension_contributions': extract_currency(text, r'(?i)(?:pension|auto\s*enrol(?:ment)?|employee\s*pension|EE\s*pension)[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'total_deductions': extract_currency(text, r'(?i)(?:total\s*deductions|deductions\s*total)[\s:£$]*(?:GBP\s*)?([\d,.]+)'),
        'other_deductions': {}
    }

    # Attempt to capture employee and employer names from top-left area
    # Employer often appears as "University Of Glasgow"; capture that explicitly
    employer_name = extract_pattern(text, r'(?i)University\s+Of\s+Glasgow')
    if employer_name:
        result['employer_name'] = employer_name
    # Employee name is typically the first non-empty line before employer
    try:
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        if employer_name:
            idx = next((i for i, ln in enumerate(lines) if 'university of glasgow' in ln.lower()), None)
            if idx is not None and idx-1 >= 0:
                result['employee_name'] = lines[idx-1]
    except Exception:
        pass

    # Header block (top-right)
    header_mappings = {
        'personnel_number': r'(?i)Personnel\s*No\.?[\s:]+([A-Za-z0-9-]+)',
        'national_insurance_no': r'(?i)National\s*Insur(?:ance)?\s*No\.?[\s:]+([A-Za-z0-9]+)',
        'pay_group': r'(?i)Pay\s*Group[\s:]+([^\n]+)',
        'payslip_date': r'(?i)Payslip\s*Date[\s:]+([^\n]+)',
        'pay_period': r'(?i)Pay\s*Period[\s:]+([^\n]+)',
        'reg_no': r'(?i)Reg\s*No\.?[\s:]+([^\n]+)',
        'company_name': r'(?i)Company\s*name[\s:]+([^\n]+)'
    }
    for key, pat in header_mappings.items():
        if key == 'payslip_date':
            raw = extract_pattern(text, pat, 1)
            if raw:
                # try to normalize date
                ds = extract_date(raw)
                result[key] = ds or raw.strip()
        else:
            result[key] = extract_pattern(text, pat, 1)

    # Cost Centre (left block)
    result['cost_centre'] = extract_pattern(text, r'(?i)Cost\s*Centre[\s:]+([^\n]+)')

    # Details section
    details_map = {
        'pay_grade': r'(?i)Pay\s*Grade[\s:]+([^\n]+)',
        'rate_current': r'(?i)Rate\s*Current[\s:]+([\d,\.]+)',
        'tax_basis': r'(?i)Tax\s*Basis[\s:]+([^\n]+)',
        'ni_letter': r'(?i)NI\s*Letter[\s:]+([A-Z])'
    }
    for key, pat in details_map.items():
        val = extract_pattern(text, pat, 1)
        if key == 'rate_current' and val:
            try:
                result[key] = float(val.replace(',', ''))
            except ValueError:
                result[key] = val
        else:
            result[key] = val

    # Cumulatives (Year to date)
    ytd_map = {
        'ytd_gross_earnings': r'(?i)Gross\s*Earnings[\s:]+([\d,\.]+)',
        'ytd_taxable_pay': r'(?i)Taxable\s*Pay[\s:]+([\d,\.]+)',
        'ytd_income_tax': r'(?i)Income\s*Tax[\s:]+([\d,\.]+)',
        'ytd_pre_tax_deductions': r'(?i)Pre\s*Tax\s*Deductions[\s:]+([\d,\.]+)',
        'ytd_employee_ni': r'(?i)Employee\s*NI[\s:]+([\d,\.]+)'
    }
    for key, pat in ytd_map.items():
        val = extract_pattern(text, pat, 1)
        if val:
            try:
                result[key] = float(val.replace(',', ''))
            except ValueError:
                result[key] = None

    # Messages extraction (employer and pension)
    result['employer_message'] = extract_block_after_label(text, r'(?i)Message\s+from\s+your\s+Employer')
    result['pension_message'] = extract_block_after_label(text, r'(?i)Pension\s+Message')
    
    # Calculate tax percentage if possible
    if result['gross_pay'] and result['tax_amount'] and result['gross_pay'] > 0:
        result['tax_percentage'] = (result['tax_amount'] / result['gross_pay']) * 100
    
    # Heuristic line-based extraction as a fallback to improve coverage
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    currency_re = re.compile(r"(?:GBP\s*)?£?\s*([0-9]{1,3}(?:[ ,]\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)", re.IGNORECASE)

    def extract_amount_from_line(line: str) -> Optional[float]:
        matches = currency_re.findall(line)
        if not matches:
            return None
        # Prefer the last amount on the line (often the value column)
        raw = matches[-1]
        try:
            return float(raw.replace(',', '').replace(' ', ''))
        except ValueError:
            return None

    # Only fill missing fields
    for ln in lines:
        low = ln.lower()
        is_ytd = 'ytd' in low or 'to date' in low or 'year to date' in low
        if result['gross_pay'] is None and ('gross' in low and ('pay' in low or 'total' in low or 'earnings' in low)):
            if is_ytd:
                amt = None
            else:
                amt = extract_amount_from_line(ln)
            if amt is not None:
                result['gross_pay'] = amt
        if result['net_pay'] is None and (("net" in low and ('pay' in low or 'payment' in low)) or 'take home' in low):
            if is_ytd:
                amt = None
            else:
                amt = extract_amount_from_line(ln)
            if amt is not None:
                result['net_pay'] = amt
        if result['tax_amount'] is None and (("tax" in low and 'income' in low) or 'paye' in low):
            if is_ytd:
                amt = None
            else:
                amt = extract_amount_from_line(ln)
            if amt is not None:
                result['tax_amount'] = amt
        if result['national_insurance'] is None and (("national insurance" in low) or re.search(r'\bni\b', low)):
            if is_ytd:
                amt = None
            else:
                amt = extract_amount_from_line(ln)
            if amt is not None:
                result['national_insurance'] = amt
        if result['pension_contributions'] is None and ('pension' in low or 'auto enrol' in low or 'auto-enrol' in low or 'ee pension' in low):
            if is_ytd:
                amt = None
            else:
                amt = extract_amount_from_line(ln)
            if amt is not None:
                result['pension_contributions'] = amt
        if result.get('total_deductions') is None and (('total' in low and 'deduction' in low) or 'deductions total' in low):
            if is_ytd:
                amt = None
            else:
                amt = extract_amount_from_line(ln)
            if amt is not None:
                result['total_deductions'] = amt

    # Recompute tax percentage if we managed to fill values
    if result.get('tax_percentage') is None and result['gross_pay'] and result['tax_amount'] and result['gross_pay'] > 0:
        result['tax_percentage'] = (result['tax_amount'] / result['gross_pay']) * 100

    # Track net source
    net_source = 'parsed' if result.get('net_pay') is not None else 'unknown'

    # Conservative recomputation for net pay ONLY if missing
    gross = result.get('gross_pay')
    net = result.get('net_pay')
    total_deductions = result.get('total_deductions')
    total_pay = result.get('total_pay')
    if net is None and gross:
        # Prefer total_pay when available for net computation
        base = total_pay if isinstance(total_pay, (int, float)) else gross
        if total_deductions is not None:
            result['net_pay'] = max(0.0, base - total_deductions)
            net_source = 'computed_total_deductions'
        else:
            deductions_sum = 0.0
            for key in ['tax_amount', 'national_insurance', 'pension_contributions']:
                val = result.get(key)
                if isinstance(val, (int, float)):
                    deductions_sum += val
            if deductions_sum > 0.0:
                result['net_pay'] = max(0.0, base - deductions_sum)
                net_source = 'computed_component_sum'

    result['net_source'] = net_source

    return result

def extract_pattern(text: str, pattern: str, group: int = 1) -> Optional[str]:
    """Extract a single pattern from text."""
    match = re.search(pattern, text, re.IGNORECASE)
    if not match:
        return None
    try:
        return match.group(group).strip()
    except IndexError:
        # Fallback to whole match if group doesn't exist
        try:
            return match.group(0).strip()
        except Exception:
            return None

def extract_currency(text: str, pattern: str) -> Optional[float]:
    """Extract a currency value from text."""
    match = re.search(pattern, text, re.IGNORECASE)
    if not match:
        return None
    try:
        # Remove any non-numeric characters except decimal point
        value = re.sub(r'[^\d.-]', '', match.group(1))
        return float(value)
    except (ValueError, IndexError):
        return None

def extract_date(text: str) -> Optional[str]:
    """Extract date from text using common date patterns and formats."""
    # Patterns paired with likely formats to validate
    candidates = [
        (r'(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})', ['%d/%m/%Y', '%d-%m-%Y', '%d/%m/%y', '%d-%m-%y']),
        (r'(\d{1,2}[- ]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[- ]+\d{2,4})', ['%d-%b-%y', '%d-%b-%Y', '%d %b %Y', '%d %B %Y']),
        (r'(\d{4}[-/]\d{1,2}[-/]\d{1,2})', ['%Y-%m-%d', '%Y/%m/%d'])
    ]

    for pattern, fmts in candidates:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            date_str = match.group(1)
            for fmt in fmts:
                try:
                    # Validate by parsing
                    datetime.strptime(date_str, fmt)
                    return date_str
                except ValueError:
                    continue
    return None

def extract_block_after_label(text: str, label_pattern: str, max_lines: int = 12) -> Optional[str]:
    """Extract paragraph content following a label until blank/next section."""
    lines = text.splitlines()
    for i, ln in enumerate(lines):
        if re.search(label_pattern, ln, flags=re.IGNORECASE):
            collected = []
            for j in range(i+1, min(len(lines), i+1+max_lines)):
                t = lines[j].strip()
                if not t:
                    break
                if re.search(r'(?i)^(Gross\s*Earnings|Deductions|Cumulatives|Pension\s*Message|Message\s*from\s*your\s*Employer|Net\s*Pay|Total\s*Pay)', t):
                    break
                collected.append(t)
            return "\n".join(collected).strip() or None
    return None

def format_currency_gbp(value: Optional[float]) -> Optional[str]:
    if value is None:
        return None
    try:
        return f"GBP {value:,.2f}"
    except Exception:
        return None

def format_date_dd_mmm_yy(date_str: Optional[str]) -> Optional[str]:
    if not date_str:
        return None
    fmts = ['%d/%m/%Y', '%d-%m-%Y', '%d/%m/%y', '%d-%m-%y', '%d-%b-%y', '%d-%b-%Y', '%d %b %Y', '%d %B %Y', '%Y-%m-%d', '%Y/%m/%d']
    for f in fmts:
        try:
            dt = datetime.strptime(date_str, f)
            return dt.strftime('%d-%b-%y').upper()
        except Exception:
            continue
    return date_str

def build_structured_sections(parsed: Dict[str, Any], table_info: Optional[Dict[str, Any]], raw_text: str) -> Dict[str, Any]:
    sections: Dict[str, Any] = {}

    # Employee details
    sections['Employee Details'] = {
        'Name': parsed.get('employee_name'),
        'Employee ID': parsed.get('employee_id'),
        'National Insurance No.': parsed.get('national_insurance_no'),
        'NI Letter': parsed.get('ni_letter'),
        'Pay Grade': parsed.get('pay_grade'),
        'Tax Basis': parsed.get('tax_basis'),
    }

    # Employer details
    sections['Employer Details'] = {
        'Employer': parsed.get('employer_name') or parsed.get('company_name'),
        'Company Name': parsed.get('company_name'),
        'Cost Centre': parsed.get('cost_centre'),
        'Reg No.': parsed.get('reg_no'),
    }

    # Payroll details
    sections['Payroll Details'] = {
        'Pay Group': parsed.get('pay_group'),
        'Pay Period': parsed.get('pay_period'),
        'Payslip Date': format_date_dd_mmm_yy(parsed.get('payslip_date') or parsed.get('pay_date')),
        'Tax Code': parsed.get('tax_code'),
        'Rate Current': format_currency_gbp(parsed.get('rate_current')),
    }

    # Pay and tax information
    sections['Pay and Tax'] = {
        'Total Pay': format_currency_gbp(parsed.get('total_pay')),
        'Gross Pay for PAYE': format_currency_gbp(parsed.get('gross_pay_for_paye')),
        'Gross Pay (period)': format_currency_gbp(parsed.get('gross_pay')),
        'Tax Amount (period)': format_currency_gbp(parsed.get('tax_amount')),
        'National Insurance (period)': format_currency_gbp(parsed.get('national_insurance')),
        'Total Deductions (period)': format_currency_gbp(parsed.get('total_deductions')),
        'Net Pay': format_currency_gbp(parsed.get('net_pay')),
        'Net Source': parsed.get('net_source'),
        'Effective Tax Rate (%)': round(parsed.get('tax_percentage'), 2) if parsed.get('tax_percentage') is not None else None,
    }

    # Gross earnings breakdown (table)
    earnings_items = []
    if table_info and table_info.get('earnings_items'):
        for it in table_info['earnings_items']:
            earnings_items.append({'Description': it.get('description'), 'Amount': format_currency_gbp(it.get('amount'))})
    sections['Gross Earnings (Breakdown)'] = earnings_items

    # Deductions breakdown (table)
    deduction_items = []
    if table_info and table_info.get('deduction_items'):
        for it in table_info['deduction_items']:
            deduction_items.append({'Description': it.get('description'), 'Amount': format_currency_gbp(it.get('amount'))})
    sections['Deductions (Breakdown)'] = deduction_items

    # Cumulative (YTD)
    sections['Cumulative (Year-to-Date)'] = {
        'Gross Earnings (YTD)': format_currency_gbp(parsed.get('ytd_gross_earnings')),
        'Taxable Pay (YTD)': format_currency_gbp(parsed.get('ytd_taxable_pay')),
        'Income Tax (YTD)': format_currency_gbp(parsed.get('ytd_income_tax')),
        'Pre Tax Deductions (YTD)': format_currency_gbp(parsed.get('ytd_pre_tax_deductions')),
        'Employee NI (YTD)': format_currency_gbp(parsed.get('ytd_employee_ni')),
    }

    # Messages
    if parsed.get('employer_message'):
        sections['Message from your Employer'] = parsed.get('employer_message')
    if parsed.get('pension_message'):
        sections['Pension Message'] = parsed.get('pension_message')

    return sections

def process_payslip(filepath: str) -> Dict[str, Any]:
    """Process a payslip file and return structured data."""
    import logging
    import traceback
    
    logging.basicConfig(level=logging.INFO)
    logger = logging.getLogger(__name__)
    
    table_info = {'earnings_items': [], 'deduction_items': []}
    
    try:
        logger.info(f"Processing file: {filepath}")
        
        # Check if file exists
        if not os.path.exists(filepath):
            raise FileNotFoundError(f"File not found: {filepath}")
            
        # Check file size
        file_size = os.path.getsize(filepath)
        if file_size == 0:
            raise ValueError("File is empty")
        if file_size > 10 * 1024 * 1024:  # 10MB limit
            raise ValueError("File size exceeds maximum limit of 10MB")
        
        # Extract text from the file
        logger.info("Extracting text from file...")
        text = extract_text_from_file(filepath)
        logger.info(f"Extracted {len(text)} characters")
        
        if not text or not text.strip():
            raise ValueError("No text could be extracted from the document")
            
        # Log first 200 chars for debugging
        logger.debug(f"Extracted text sample: {text[:200]}...")

        # Parse the extracted text
        logger.info("Parsing payslip data...")
        parsed_data = parse_payslip(text)
        logger.info("Finished parsing payslip data")

        # Enrich with pdf table info for PDFs
        if filepath.lower().endswith('.pdf'):
            logger.info("Processing PDF tables...")
            try:
                table_info = parse_pdf_tables(filepath)
                logger.info(f"Found {len(table_info.get('earnings_items', []))} earnings items and {len(table_info.get('deduction_items', []))} deduction items")
                
                # Populate totals if missing
                if parsed_data.get('total_pay') is None and table_info.get('total_pay') is not None:
                    parsed_data['total_pay'] = table_info['total_pay']
                    logger.info(f"Set total_pay from table: {parsed_data['total_pay']}")
                    
                if parsed_data.get('total_deductions') is None and table_info.get('total_deductions') is not None:
                    parsed_data['total_deductions'] = table_info['total_deductions']
                    logger.info(f"Set total_deductions from table: {parsed_data['total_deductions']}")

                # If gross is missing, use sum of positive earnings
                if parsed_data.get('gross_pay') is None and table_info.get('earnings_items'):
                    parsed_data['gross_pay'] = sum(item['amount'] for item in table_info['earnings_items'] if item['amount'] > 0)
                    logger.info(f"Calculated gross_pay from earnings: {parsed_data['gross_pay']}")

                # If deductions missing, but deduction_items present, compute total_deductions
                if parsed_data.get('total_deductions') is None and table_info.get('deduction_items'):
                    parsed_data['total_deductions'] = sum(item['amount'] for item in table_info['deduction_items'] if item['amount'] >= 0)
                    logger.info(f"Calculated total_deductions: {parsed_data['total_deductions']}")
                    
            except Exception as e:
                logger.error(f"Error processing PDF tables: {str(e)}\n{traceback.format_exc()}")
                # Continue with the rest of the processing even if table parsing fails

        # Recompute effective tax rate with best available base
        try:
            tax_amt = parsed_data.get('tax_amount')
            tax_base = (
                parsed_data.get('gross_pay_for_paye')
                if parsed_data.get('gross_pay_for_paye') not in (None, 0)
                else parsed_data.get('gross_pay') if parsed_data.get('gross_pay') not in (None, 0)
                else parsed_data.get('total_pay')
            )
            if isinstance(tax_amt, (int, float)) and isinstance(tax_base, (int, float)) and tax_base > 0:
                parsed_data['tax_percentage'] = (tax_amt / tax_base) * 100.0
                logger.info(f"Calculated tax percentage: {parsed_data['tax_percentage']}%")
        except Exception as e:
            logger.warning(f"Could not calculate tax percentage: {str(e)}")

        # Build structured sections with formatted values
        logger.info("Building structured sections...")
        sections = build_structured_sections(parsed_data, table_info if filepath.lower().endswith('.pdf') else None, text)
        
        # Add metadata
        parsed_data['file_type'] = os.path.splitext(filepath)[1].lower()
        parsed_data['processing_date'] = datetime.now().isoformat()
        parsed_data['sections'] = sections
        
        result = {
            'success': True,
            'data': parsed_data,
            'metadata': {
                'characters_processed': len(text),
                'file_type': parsed_data['file_type']
            }
        }
        
        logger.info("Payslip processing completed successfully")
        return result
        
    except Exception as e:
        error_msg = f"Error processing payslip: {str(e)}\n{traceback.format_exc()}"
        logger.error(error_msg)
        return {
            'success': False,
            'error': str(e),
            'data': None,
            'traceback': traceback.format_exc() if 'traceback' in str(e) else None
        }
