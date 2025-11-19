#!/usr/bin/env python3
"""
Synthetic training data generator for SetFit payslip line classifier.
Generates a JSONL file with pairs of { text_line, label }.

Output: backend/data/synthetic_training_data.jsonl
"""
import json
import random
from datetime import datetime, timedelta
from pathlib import Path

FIRST_NAMES = ["John", "Jane", "Michael", "Sarah", "David", "Emma", "Robert", "Lisa", "Amelia", "Oliver", "Isla", "Noah", "Sophia", "Liam"]
LAST_NAMES = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Wilson", "Taylor", "Clark", "Lewis", "Walker", "Young"]
COMPANIES = [
    "ABC Company Ltd", "XYZ Corporation", "Retail Group PLC", "NHS Trust",
    "Education Authority", "Tech Innovators Ltd", "Acme Inc", "Global Holdings LLC",
]
TAX_CODES = ["1257L", "BR", "D0", "NT", "SRT", "1257L W1", "1257L M1"]
DEDUCTIONS = ["Income Tax", "National Insurance", "Pension", "Student Loan", "Union Dues"]
TOTALS = ["Total Deductions", "Net Payment", "Year to Date Gross", "Year to Date Tax"]

CATEGORIES = [
    'EMPLOYEE_NAME','EMPLOYER_NAME','TAX_CODE','NI_NUMBER','GROSS_PAY','NET_PAY','PAY_PERIOD','DEDUCTION_LINE','TOTALS_LINE','OTHER'
]

def gen_employee_name():
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"

def gen_employer_name():
    return random.choice(COMPANIES)

def gen_tax_code():
    return random.choice(TAX_CODES)

def gen_ni_number():
    letters = ''.join(random.choices('ABCEGHJPRSTWZ', k=2))
    numbers = ''.join(str(random.randint(0, 9)) for _ in range(6))
    final_letter = random.choice('ABC')
    return f"{letters}{numbers}{final_letter}"

def gen_amount(prefix):
    amount = random.uniform(1000, 8000)
    return f"{prefix}: £{amount:.2f}"

def gen_pay_period():
    start_date = datetime.now() - timedelta(days=random.randint(1, 330))
    end_date = start_date + timedelta(days=random.randint(6, 31))
    return f"{start_date.strftime('%d/%m/%Y')} - {end_date.strftime('%d/%m/%Y')}"

def gen_deduction():
    d = random.choice(DEDUCTIONS)
    amount = random.uniform(20, 1000)
    return f"{d}: £{amount:.2f}"

def gen_total():
    t = random.choice(TOTALS)
    if "Total" in t:
        amount = random.uniform(200, 3000)
        return f"{t}: £{amount:.2f}"
    return t

def gen_other():
    choices = [
        "Page 1 of 2", "Employee ID: EMP12345", "Department: Finance",
        "Location: London", "Sort Code: 00-00-00", "Account: ****1234"
    ]
    return random.choice(choices)

def generate_example(category: str) -> str:
    if category == 'EMPLOYEE_NAME':
        return gen_employee_name()
    if category == 'EMPLOYER_NAME':
        return gen_employer_name()
    if category == 'TAX_CODE':
        return gen_tax_code()
    if category == 'NI_NUMBER':
        return gen_ni_number()
    if category == 'GROSS_PAY':
        return gen_amount("Gross Pay")
    if category == 'NET_PAY':
        return gen_amount("Net Pay")
    if category == 'PAY_PERIOD':
        return gen_pay_period()
    if category == 'DEDUCTION_LINE':
        return gen_deduction()
    if category == 'TOTALS_LINE':
        return gen_total()
    return gen_other()

def generate_dataset(n_per_class: int = 60):
    data = []
    for cat in CATEGORIES:
        for _ in range(n_per_class):
            data.append({"text_line": generate_example(cat), "label": cat})
    random.shuffle(data)
    return data

def main():
    out_path = Path(__file__).resolve().parents[2] / 'data' / 'synthetic_training_data.jsonl'
    out_path.parent.mkdir(parents=True, exist_ok=True)
    data = generate_dataset(n_per_class=60)
    with open(out_path, 'w', encoding='utf-8') as f:
        for item in data:
            f.write(json.dumps(item, ensure_ascii=False) + '\n')
    print(f"Wrote {len(data)} examples to {out_path}")

if __name__ == '__main__':
    main()
