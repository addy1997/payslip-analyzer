# Data Preparation Instructions + Best Practices

## Overview

This guide explains how to prepare training data for your SetFit payslip classifier from real user corrections, ensuring the model continuously improves over time.

## Training Data Format

### JSONL Format (Recommended)
```jsonl
{"text_line": "John Smith", "label": "EMPLOYEE_NAME"}
{"text_line": "ABC Company Ltd", "label": "EMPLOYER_NAME"}
{"text_line": "Tax Code: 1257L", "label": "TAX_CODE"}
{"text_line": "NI Number: AB123456C", "label": "NI_NUMBER"}
{"text_line": "Gross Pay: £3500.00", "label": "GROSS_PAY"}
{"text_line": "Net Pay: £2650.50", "label": "NET_PAY"}
{"text_line": "Pay Period: 01/01/2024 - 31/01/2024", "label": "PAY_PERIOD"}
{"text_line": "Income Tax: £650.00", "label": "DEDUCTION_LINE"}
{"text_line": "Total Deductions: £849.50", "label": "TOTALS_LINE"}
{"text_line": "Random text line", "label": "OTHER"}
```

### CSV Format
```csv
text_line,label
John Smith,EMPLOYEE_NAME
ABC Company Ltd,EMPLOYER_NAME
Tax Code: 1257L,TAX_CODE
NI Number: AB123456C,NI_NUMBER
Gross Pay: £3500.00,GROSS_PAY
Net Pay: £2650.50,NET_PAY
Pay Period: 01/01/2024 - 31/01/2024,PAY_PERIOD
Income Tax: £650.00,DEDUCTION_LINE
Total Deductions: £849.50,TOTALS_LINE
Random text line,OTHER
```

## Category Definitions

| Category | Description | Examples |
|----------|-------------|----------|
| **EMPLOYEE_NAME** | Employee full name | "John Smith", "Jane Marie Doe", "Smith, John" |
| **EMPLOYER_NAME** | Company/organization name | "ABC Company Ltd", "XYZ Corporation", "NHS Trust" |
| **TAX_CODE** | UK tax code | "1257L", "BR", "D0", "SRT", "1257L W1" |
| **NI_NUMBER** | National Insurance number | "AB123456C", "AB 12 34 56 C" |
| **GROSS_PAY** | Gross pay amount | "Gross Pay: £3500.00", "Basic Salary: £3200.00" |
| **NET_PAY** | Net pay amount | "Net Pay: £2650.50", "Take Home: £2650.50" |
| **PAY_PERIOD** | Pay date/period | "01/01/2024 - 31/01/2024", "Week 52", "Month 12" |
| **DEDUCTION_LINE** | Any deduction item | "Income Tax: £650.00", "Pension: £175.00" |
| **TOTALS_LINE** | Summary/total lines | "Total Deductions: £849.50", "Year to Date" |
| **OTHER** | Miscellaneous/unclassified | "Page 1 of 2", "Employee ID: EMP123" |

## Generating Training Data from User Corrections

### Step 1: Database Schema for Corrections

Create tables to store user corrections:

```sql
-- User corrections table
CREATE TABLE user_corrections (
    id SERIAL PRIMARY KEY,
    payslip_id INTEGER NOT NULL,
    original_text TEXT NOT NULL,
    original_category VARCHAR(50),
    corrected_field VARCHAR(50) NOT NULL,
    corrected_value TEXT NOT NULL,
    user_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confidence_score FLOAT,
    FOREIGN KEY (payslip_id) REFERENCES payslips(id)
);

-- Training examples table (generated from corrections)
CREATE TABLE training_examples (
    id SERIAL PRIMARY KEY,
    text_line TEXT NOT NULL,
    label VARCHAR(50) NOT NULL,
    source VARCHAR(20) DEFAULT 'user_correction',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confidence_score FLOAT,
    verified BOOLEAN DEFAULT FALSE
);
```

### Step 2: Capture User Corrections

In your application, capture when users edit extracted values:

```python
# backend/app/services/correction_tracker.py
import logging
from typing import Dict, Any, Optional
from datetime import datetime

logger = logging.getLogger(__name__)

class CorrectionTracker:
    """Track user corrections for training data generation"""
    
    def __init__(self, db_connection):
        self.db = db_connection
    
    def record_correction(self, payslip_id: int, original_data: Dict[str, Any], 
                         corrected_data: Dict[str, Any], user_id: str = None):
        """
        Record user corrections for training data
        
        Args:
            payslip_id: ID of the payslip being corrected
            original_data: Original extracted data
            corrected_data: User-corrected data
            user_id: Optional user identifier
        """
        try:
            corrections = self._find_corrections(original_data, corrected_data)
            
            for correction in corrections:
                self._save_correction(
                    payslip_id=payslip_id,
                    original_text=correction['original_text'],
                    corrected_field=correction['field'],
                    corrected_value=correction['value'],
                    user_id=user_id
                )
            
            logger.info(f"Recorded {len(corrections)} corrections for payslip {payslip_id}")
            
        except Exception as e:
            logger.error(f"Failed to record corrections: {str(e)}")
    
    def _find_corrections(self, original: Dict[str, Any], corrected: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Find differences between original and corrected data"""
        corrections = []
        
        # Compare simple fields
        field_mapping = {
            'employee_name': 'EMPLOYEE_NAME',
            'employer_name': 'EMPLOYER_NAME', 
            'tax_code': 'TAX_CODE',
            'ni_number': 'NI_NUMBER',
            'gross_pay': 'GROSS_PAY',
            'net_pay': 'NET_PAY',
            'pay_period': 'PAY_PERIOD'
        }
        
        for field, category in field_mapping.items():
            original_value = str(original.get(field, '')).strip()
            corrected_value = str(corrected.get(field, '')).strip()
            
            if corrected_value and original_value != corrected_value:
                corrections.append({
                    'field': field,
                    'category': category,
                    'original_text': original_value,
                    'value': corrected_value
                })
        
        # Handle deduction items
        if 'deduction_items' in corrected:
            for deduction in corrected['deduction_items']:
                if 'description' in deduction:
                    corrections.append({
                        'field': 'deduction_item',
                        'category': 'DEDUCTION_LINE',
                        'original_text': deduction['description'],
                        'value': deduction['description']
                    })
        
        return corrections
    
    def _save_correction(self, payslip_id: int, original_text: str, 
                        corrected_field: str, corrected_value: str, user_id: str = None):
        """Save correction to database"""
        query = """
        INSERT INTO user_corrections 
        (payslip_id, original_text, corrected_field, corrected_value, user_id)
        VALUES (?, ?, ?, ?, ?)
        """
        
        self.db.execute(query, (payslip_id, original_text, corrected_field, corrected_value, user_id))
    
    def generate_training_examples(self, days_back: int = 30) -> str:
        """
        Generate training examples from recent corrections
        
        Args:
            days_back: Number of days to look back for corrections
            
        Returns:
            Path to generated training file
        """
        query = """
        SELECT original_text, corrected_field, corrected_value
        FROM user_corrections 
        WHERE created_at >= datetime('now', '-{} days')
        AND corrected_field IN ('employee_name', 'employer_name', 'tax_code', 
                               'ni_number', 'gross_pay', 'net_pay', 'pay_period')
        """.format(days_back)
        
        corrections = self.db.execute(query).fetchall()
        
        training_data = []
        for original_text, field, value in corrections:
            category = self._map_field_to_category(field)
            if category and original_text.strip():
                training_data.append({
                    'text_line': original_text.strip(),
                    'label': category
                })
        
        # Save to file
        output_file = f"./data/training_data_{datetime.now().strftime('%Y%m%d_%H%M%S')}.jsonl"
        self._save_training_data(training_data, output_file)
        
        logger.info(f"Generated {len(training_data)} training examples in {output_file}")
        return output_file
    
    def _map_field_to_category(self, field: str) -> Optional[str]:
        """Map database field to SetFit category"""
        mapping = {
            'employee_name': 'EMPLOYEE_NAME',
            'employer_name': 'EMPLOYER_NAME',
            'tax_code': 'TAX_CODE',
            'ni_number': 'NI_NUMBER',
            'gross_pay': 'GROSS_PAY',
            'net_pay': 'NET_PAY',
            'pay_period': 'PAY_PERIOD',
            'deduction_item': 'DEDUCTION_LINE'
        }
        return mapping.get(field)
    
    def _save_training_data(self, data: List[Dict[str, str]], filename: str):
        """Save training data to JSONL file"""
        import json
        from pathlib import Path
        
        Path(filename).parent.mkdir(parents=True, exist_ok=True)
        
        with open(filename, 'w', encoding='utf-8') as f:
            for item in data:
                f.write(json.dumps(item, ensure_ascii=False) + '\n')
```

### Step 3: Synthetic Data Generation

For initial training, generate synthetic examples:

```python
# backend/app/data/synthetic_data_generator.py
import json
import random
from datetime import datetime, timedelta
from pathlib import Path

class SyntheticDataGenerator:
    """Generate synthetic payslip training data"""
    
    def __init__(self):
        self.first_names = ["John", "Jane", "Michael", "Sarah", "David", "Emma", "Robert", "Lisa"]
        self.last_names = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis"]
        self.companies = ["ABC Company Ltd", "XYZ Corporation", "NHS Trust", "Education Authority", "Retail Group PLC"]
        self.tax_codes = ["1257L", "BR", "D0", "SRT", "1257L W1", "1257L M1", "1257L X"]
        
    def generate_training_data(self, num_examples: int = 1000) -> List[Dict[str, str]]:
        """Generate synthetic training examples"""
        data = []
        
        for _ in range(num_examples):
            category = random.choice(['EMPLOYEE_NAME', 'EMPLOYER_NAME', 'TAX_CODE', 'NI_NUMBER', 
                                    'GROSS_PAY', 'NET_PAY', 'PAY_PERIOD', 'DEDUCTION_LINE', 'TOTALS_LINE', 'OTHER'])
            
            text = self._generate_example(category)
            data.append({"text_line": text, "label": category})
        
        return data
    
    def _generate_example(self, category: str) -> str:
        """Generate a single example for given category"""
        if category == 'EMPLOYEE_NAME':
            first = random.choice(self.first_names)
            last = random.choice(self.last_names)
            return f"{first} {last}"
        
        elif category == 'EMPLOYER_NAME':
            return random.choice(self.companies)
        
        elif category == 'TAX_CODE':
            return random.choice(self.tax_codes)
        
        elif category == 'NI_NUMBER':
            letters = ''.join(random.choices('ABCEGHJPRSTWZ', k=2))
            numbers = ''.join([str(random.randint(0, 9)) for _ in range(6)])
            final_letter = random.choice('ABC')
            return f"{letters}{numbers}{final_letter}"
        
        elif category == 'GROSS_PAY':
            amount = random.uniform(2000, 8000)
            return f"Gross Pay: £{amount:.2f}"
        
        elif category == 'NET_PAY':
            amount = random.uniform(1500, 6000)
            return f"Net Pay: £{amount:.2f}"
        
        elif category == 'PAY_PERIOD':
            start_date = datetime.now() - timedelta(days=random.randint(1, 365))
            end_date = start_date + timedelta(days=random.randint(6, 30))
            return f"{start_date.strftime('%d/%m/%Y')} - {end_date.strftime('%d/%m/%Y')}"
        
        elif category == 'DEDUCTION_LINE':
            deductions = ["Income Tax", "National Insurance", "Pension", "Student Loan", "Union Dues"]
            deduction = random.choice(deductions)
            amount = random.uniform(50, 1000)
            return f"{deduction}: £{amount:.2f}"
        
        elif category == 'TOTALS_LINE':
            totals = ["Total Deductions", "Net Payment", "Year to Date Gross", "Year to Date Tax"]
            total = random.choice(totals)
            if "Total" in total:
                amount = random.uniform(500, 2000)
                return f"{total}: £{amount:.2f}"
            else:
                return total
        
        else:  # OTHER
            others = ["Page 1 of 2", "Employee ID: EMP12345", "Department: Finance", "Location: London"]
            return random.choice(others)

# Generate initial synthetic data
if __name__ == "__main__":
    generator = SyntheticDataGenerator()
    training_data = generator.generate_training_data(1000)
    
    output_file = "./data/synthetic_training_data.jsonl"
    Path(output_file).parent.mkdir(parents=True, exist_ok=True)
    
    with open(output_file, 'w', encoding='utf-8') as f:
        for item in training_data:
            f.write(json.dumps(item, ensure_ascii=False) + '\n')
    
    print(f"Generated {len(training_data)} synthetic examples in {output_file}")
```

## Data Quality Guidelines

### Minimum Examples Per Category

| Category | Minimum Examples | Recommended Examples |
|----------|------------------|---------------------|
| EMPLOYEE_NAME | 8 | 50+ |
| EMPLOYER_NAME | 8 | 30+ |
| TAX_CODE | 8 | 20+ |
| NI_NUMBER | 8 | 20+ |
| GROSS_PAY | 8 | 40+ |
| NET_PAY | 8 | 40+ |
| PAY_PERIOD | 8 | 30+ |
| DEDUCTION_LINE | 8 | 60+ |
| TOTALS_LINE | 8 | 30+ |
| OTHER | 8 | 40+ |

**Total Minimum:** 80 examples
**Recommended Total:** 360+ examples

### Data Quality Checks

```python
# backend/app/data/data_validator.py
import json
import logging
from collections import Counter
from pathlib import Path

logger = logging.getLogger(__name__)

class TrainingDataValidator:
    """Validate training data quality"""
    
    def __init__(self):
        self.required_categories = [
            'EMPLOYEE_NAME', 'EMPLOYER_NAME', 'TAX_CODE', 'NI_NUMBER',
            'GROSS_PAY', 'NET_PAY', 'PAY_PERIOD', 'DEDUCTION_LINE', 
            'TOTALS_LINE', 'OTHER'
        ]
    
    def validate_dataset(self, data_file: str) -> Dict[str, Any]:
        """
        Validate training dataset
        
        Returns:
            Validation report with recommendations
        """
        data = self._load_data(data_file)
        
        report = {
            'total_examples': len(data),
            'category_distribution': Counter(item['label'] for item in data),
            'missing_categories': [],
            'insufficient_categories': [],
            'quality_issues': [],
            'recommendations': []
        }
        
        # Check for missing categories
        for category in self.required_categories:
            if category not in report['category_distribution']:
                report['missing_categories'].append(category)
        
        # Check for insufficient examples
        for category, count in report['category_distribution'].items():
            if count < 8:
                report['insufficient_categories'].append((category, count))
        
        # Quality checks
        for i, item in enumerate(data):
            if not item.get('text_line', '').strip():
                report['quality_issues'].append(f"Line {i+1}: Empty text line")
            
            if item.get('label') not in self.required_categories:
                report['quality_issues'].append(f"Line {i+1}: Invalid label '{item.get('label')}'")
        
        # Generate recommendations
        if report['missing_categories']:
            report['recommendations'].append(f"Add examples for missing categories: {', '.join(report['missing_categories'])}")
        
        if report['insufficient_categories']:
            report['recommendations'].append("Add more examples for categories with < 8 examples")
        
        if len(data) < 100:
            report['recommendations'].append("Consider adding more examples (aim for 100+ total)")
        
        return report
    
    def _load_data(self, data_file: str) -> List[Dict[str, str]]:
        """Load training data from JSONL or CSV"""
        data = []
        
        if data_file.endswith('.jsonl'):
            with open(data_file, 'r', encoding='utf-8') as f:
                for line in f:
                    try:
                        item = json.loads(line.strip())
                        data.append(item)
                    except json.JSONDecodeError:
                        continue
        
        elif data_file.endswith('.csv'):
            import pandas as pd
            df = pd.read_csv(data_file)
            for _, row in df.iterrows():
                data.append({
                    'text_line': row.get('text_line', ''),
                    'label': row.get('label', '')
                })
        
        return data
    
    def generate_augmented_data(self, data_file: str, output_file: str, augmentation_factor: int = 2):
        """
        Generate augmented training data
        
        Args:
            data_file: Original training data file
            output_file: Output file for augmented data
            augmentation_factor: How many augmented examples per original
        """
        original_data = self._load_data(data_file)
        augmented_data = original_data.copy()
        
        for item in original_data:
            for _ in range(augmentation_factor):
                augmented = self._augment_example(item)
                if augmented:
                    augmented_data.append(augmented)
        
        # Save augmented data
        with open(output_file, 'w', encoding='utf-8') as f:
            for item in augmented_data:
                f.write(json.dumps(item, ensure_ascii=False) + '\n')
        
        logger.info(f"Generated {len(augmented_data)} total examples (original: {len(original_data)})")
    
    def _augment_example(self, example: Dict[str, str]) -> Dict[str, str]:
        """Create augmented version of training example"""
        text = example['text_line']
        label = example['label']
        
        # Category-specific augmentation
        if label == 'EMPLOYEE_NAME':
            # Add/remove title
            if 'Mr' not in text and 'Ms' not in text and 'Mrs' not in text:
                titles = ['Mr ', 'Ms ', 'Mrs ', 'Dr ']
                return {'text_line': random.choice(titles) + text, 'label': label}
        
        elif label in ['GROSS_PAY', 'NET_PAY']:
            # Vary currency symbol and format
            if '£' in text:
                variations = [
                    text.replace('£', '$'),
                    text.replace('£', '€'),
                    text.replace('£', 'GBP '),
                    text.replace('£', '')
                ]
                return {'text_line': random.choice(variations), 'label': label}
        
        elif label == 'PAY_PERIOD':
            # Vary date format
            if '/' in text:
                return {'text_line': text.replace('/', '-'), 'label': label}
        
        # Add small variations
        if random.random() < 0.3:
            # Add extra spaces
            return {'text_line': text.replace(' ', '  '), 'label': label}
        elif random.random() < 0.2:
            # Change case
            return {'text_line': text.swapcase(), 'label': label}
        
        return None

# Usage example
if __name__ == "__main__":
    validator = TrainingDataValidator()
    
    # Validate dataset
    report = validator.validate_dataset("./data/training_data.jsonl")
    print("Validation Report:")
    print(json.dumps(report, indent=2))
    
    # Generate augmented data
    validator.generate_augmented_data(
        "./data/training_data.jsonl",
        "./data/augmented_training_data.jsonl",
        augmentation_factor=2
    )
```

## Training Data Storage Strategy

### Directory Structure
```
data/
├── raw/                    # Raw user corrections
│   ├── corrections_202401.jsonl
│   └── corrections_202402.jsonl
├── processed/              # Processed training data
│   ├── training_data.jsonl
│   ├── weekly_training_20240115.jsonl
│   └── augmented_training_data.jsonl
├── synthetic/              # Synthetic data for initial training
│   └── synthetic_training_data.jsonl
└── backups/               # Backup versions
    ├── training_data_20240101.jsonl
    └── training_data_20240201.jsonl
```

### Weekly Retraining Workflow

```bash
#!/bin/bash
# weekly_retrain.sh - Weekly retraining script

# 1. Collect new corrections from last week
python collect_corrections.py --days 7 --output ./data/weekly_corrections.jsonl

# 2. Validate and combine with existing data
python combine_training_data.py \
    --existing ./data/processed/training_data.jsonl \
    --new ./data/weekly_corrections.jsonl \
    --output ./data/processed/combined_training_data.jsonl

# 3. Validate quality
python validate_training_data.py ./data/processed/combined_training_data.jsonl

# 4. Perform incremental training
python train_setfit_classifier.py \
    --data-file ./data/processed/combined_training_data.jsonl \
    --model-dir ./models/setfit_payslip \
    --incremental \
    --epochs 1

# 5. Backup current model
cp -r ./models/setfit_payslip ./data/backups/setfit_payslip_$(date +%Y%m%d)

echo "Weekly retraining completed successfully"
```

## Best Practices

### 1. Data Collection
- **Capture all user corrections**, not just final values
- **Store original OCR text** alongside corrections
- **Track confidence scores** for quality assessment
- **Maintain user attribution** for debugging

### 2. Data Quality
- **Minimum 8 examples per category** for SetFit to work
- **Aim for 20+ examples per category** for good performance
- **Regular validation** of training data quality
- **Remove duplicates** and near-duplicates

### 3. Data Augmentation
- **Use synthetic data** for initial model training
- **Augment real data** to improve robustness
- **Vary formats** (currency symbols, date formats, etc.)
- **Maintain label consistency** during augmentation

### 4. Version Control
- **Version your training data** alongside model versions
- **Track data lineage** (which corrections contributed to which model)
- **Maintain data backups** before major changes
- **Document data sources** and preprocessing steps

### 5. Monitoring
- **Track correction volume** over time
- **Monitor category distribution** changes
- **Alert on data quality issues**
- **Regular performance evaluation**

### 6. Privacy and Compliance
- **Anonymize personal data** in training examples
- **Consider GDPR implications** of storing user corrections
- **Implement data retention policies**
- **Secure storage of sensitive information**

## Example Training Data Generation Script

```python
#!/usr/bin/env python3
"""
Complete training data generation pipeline
"""
import os
import json
import logging
from pathlib import Path
from datetime import datetime

from synthetic_data_generator import SyntheticDataGenerator
from data_validator import TrainingDataValidator
from correction_tracker import CorrectionTracker

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def generate_complete_training_dataset():
    """Generate complete training dataset from multiple sources"""
    
    # 1. Generate synthetic data
    logger.info("Generating synthetic training data...")
    generator = SyntheticDataGenerator()
    synthetic_data = generator.generate_training_data(500)
    
    # 2. Load real user corrections (if available)
    real_data = []
    corrections_file = "./data/raw/user_corrections.jsonl"
    if os.path.exists(corrections_file):
        logger.info("Loading real user corrections...")
        with open(corrections_file, 'r', encoding='utf-8') as f:
            for line in f:
                try:
                    real_data.append(json.loads(line.strip()))
                except json.JSONDecodeError:
                    continue
    
    # 3. Combine datasets
    combined_data = synthetic_data + real_data
    logger.info(f"Combined dataset: {len(synthetic_data)} synthetic + {len(real_data)} real = {len(combined_data)} total")
    
    # 4. Validate quality
    validator = TrainingDataValidator()
    
    # Save combined data temporarily for validation
    temp_file = "./data/temp_combined.jsonl"
    Path(temp_file).parent.mkdir(parents=True, exist_ok=True)
    
    with open(temp_file, 'w', encoding='utf-8') as f:
        for item in combined_data:
            f.write(json.dumps(item, ensure_ascii=False) + '\n')
    
    validation_report = validator.validate_dataset(temp_file)
    logger.info("Validation Report:")
    logger.info(json.dumps(validation_report, indent=2))
    
    # 5. Generate augmented data if needed
    if len(combined_data) < 300:
        logger.info("Generating augmented data...")
        validator.generate_augmented_data(
            temp_file, 
            "./data/processed/augmented_training_data.jsonl",
            augmentation_factor=2
        )
        final_file = "./data/processed/augmented_training_data.jsonl"
    else:
        final_file = "./data/processed/training_data.jsonl"
        # Copy combined data to final location
        os.rename(temp_file, final_file)
    
    # 6. Clean up
    if os.path.exists(temp_file):
        os.remove(temp_file)
    
    logger.info(f"Final training dataset saved to: {final_file}")
    
    # 7. Generate summary statistics
    with open(final_file, 'r', encoding='utf-8') as f:
        final_data = [json.loads(line.strip()) for line in f]
    
    category_counts = {}
    for item in final_data:
        category = item['label']
        category_counts[category] = category_counts.get(category, 0) + 1
    
    summary = {
        'total_examples': len(final_data),
        'category_distribution': category_counts,
        'generated_at': datetime.now().isoformat(),
        'sources': {
            'synthetic': len(synthetic_data),
            'real_user_corrections': len(real_data)
        }
    }
    
    summary_file = final_file.replace('.jsonl', '_summary.json')
    with open(summary_file, 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=2)
    
    logger.info(f"Training dataset generation completed. Summary saved to: {summary_file}")
    return final_file

if __name__ == "__main__":
    generate_complete_training_dataset()
```

This comprehensive data preparation approach ensures you have high-quality training data that continuously improves from real user corrections while maintaining the minimum requirements for SetFit training.
