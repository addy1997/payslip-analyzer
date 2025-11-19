#!/usr/bin/env python3
"""
SetFit Inference Script for Payslip Line Classification

This script provides inference functions to classify OCR-extracted text lines
from payslips using a trained SetFit model.

Usage:
    from setfit_inference import PayslipClassifier
    
    classifier = PayslipClassifier("./models/setfit_payslip")
    category = classifier.predict_line_category("John Smith")
    results = classifier.predict_all(["John Smith", "Gross Pay: £3500.00"])
"""

import os
import json
import logging
from pathlib import Path
from typing import List, Tuple, Dict, Any, Optional
import numpy as np
from datetime import datetime

# SetFit imports
from setfit import SetFitModel
from sentence_transformers import SentenceTransformer
import torch

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class PayslipClassifier:
    """Classifier for payslip text lines using SetFit"""
    
    def __init__(self, model_dir: str, confidence_threshold: float = 0.7):
        """
        Initialize the classifier
        
        Args:
            model_dir: Directory containing the trained SetFit model
            confidence_threshold: Minimum confidence for classification
        """
        self.model_dir = Path(model_dir)
        self.confidence_threshold = confidence_threshold
        self.model = None
        self.label_mapping = {}
        self.reverse_label_mapping = {}
        self.model_loaded = False
        
        # Load model on initialization
        self.load_model()
    
    def load_model(self) -> bool:
        """Load the trained SetFit model and metadata"""
        try:
            if not self.model_dir.exists():
                raise FileNotFoundError(f"Model directory not found: {self.model_dir}")
            
            # Load metadata
            metadata_path = self.model_dir / "metadata.json"
            if metadata_path.exists():
                with open(metadata_path, 'r', encoding='utf-8') as f:
                    metadata = json.load(f)
                
                self.label_mapping = metadata.get('label_mapping', {})
                self.reverse_label_mapping = {v: k for k, v in self.label_mapping.items()}
                logger.info(f"Loaded metadata for {len(self.label_mapping)} categories")
            else:
                logger.warning("No metadata found, using default categories")
                # Default categories if metadata not found
                default_categories = [
                    'EMPLOYEE_NAME', 'EMPLOYER_NAME', 'TAX_CODE', 'NI_NUMBER',
                    'GROSS_PAY', 'NET_PAY', 'PAY_PERIOD', 'DEDUCTION_LINE', 
                    'TOTALS_LINE', 'OTHER'
                ]
                self.label_mapping = {i: cat for i, cat in enumerate(default_categories)}
                self.reverse_label_mapping = {cat: i for i, cat in enumerate(default_categories)}
            
            # Load the SetFit model
            self.model = SetFitModel.from_pretrained(str(self.model_dir))
            self.model_loaded = True
            
            logger.info(f"Model loaded successfully from {self.model_dir}")
            logger.info(f"Categories: {list(self.label_mapping.values())}")
            
            return True
            
        except Exception as e:
            logger.error(f"Failed to load model: {str(e)}")
            self.model_loaded = False
            return False
    
    def predict_line_category(self, text_line: str, return_confidence: bool = False) -> str | Tuple[str, float]:
        """
        Predict the category for a single text line
        
        Args:
            text_line: The text line to classify
            return_confidence: Whether to return confidence score
            
        Returns:
            Category name, or (category, confidence) if return_confidence=True
        """
        if not self.model_loaded:
            raise RuntimeError("Model not loaded. Call load_model() first.")
        
        if not text_line or not text_line.strip():
            category = "OTHER"
            confidence = 0.0
            return (category, confidence) if return_confidence else category
        
        # Clean the text
        cleaned_text = text_line.strip()
        
        try:
            # Get prediction
            prediction = self.model.predict([cleaned_text])[0]
            category = self.label_mapping.get(prediction, "OTHER")
            
            # Get confidence score (using model's internal probability estimation)
            # Note: SetFit doesn't directly provide confidence scores, so we'll
            # use a simple heuristic based on similarity to known patterns
            confidence = self._estimate_confidence(cleaned_text, category)
            
            # Apply confidence threshold
            if confidence < self.confidence_threshold:
                category = "OTHER"
            
            return (category, confidence) if return_confidence else category
            
        except Exception as e:
            logger.error(f"Prediction failed for text '{text_line}': {str(e)}")
            category = "OTHER"
            confidence = 0.0
            return (category, confidence) if return_confidence else category
    
    def predict_all(self, text_lines: List[str], return_confidence: bool = False) -> List[Tuple[str, str] | Tuple[str, str, float]]:
        """
        Predict categories for multiple text lines
        
        Args:
            text_lines: List of text lines to classify
            return_confidence: Whether to return confidence scores
            
        Returns:
            List of (text, category) or (text, category, confidence) tuples
        """
        if not self.model_loaded:
            raise RuntimeError("Model not loaded. Call load_model() first.")
        
        results = []
        
        # Process in batches for efficiency
        batch_size = 32
        for i in range(0, len(text_lines), batch_size):
            batch = text_lines[i:i + batch_size]
            
            # Clean batch
            cleaned_batch = [text.strip() if text else "" for text in batch]
            
            try:
                # Get predictions for batch
                predictions = self.model.predict(cleaned_batch)
                
                for j, (text, pred_label) in enumerate(zip(batch, predictions)):
                    category = self.label_mapping.get(pred_label, "OTHER")
                    confidence = self._estimate_confidence(cleaned_batch[j], category)
                    
                    # Apply confidence threshold
                    if confidence < self.confidence_threshold:
                        category = "OTHER"
                    
                    if return_confidence:
                        results.append((text, category, confidence))
                    else:
                        results.append((text, category))
                        
            except Exception as e:
                logger.error(f"Batch prediction failed: {str(e)}")
                # Fall back to individual predictions
                for text in batch:
                    if return_confidence:
                        category, confidence = self.predict_line_category(text, return_confidence=True)
                        results.append((text, category, confidence))
                    else:
                        category = self.predict_line_category(text, return_confidence=False)
                        results.append((text, category))
        
        return results
    
    def _estimate_confidence(self, text: str, predicted_category: str) -> float:
        """
        Estimate confidence score for a prediction
        
        Since SetFit doesn't provide native confidence scores, we use heuristics
        based on text patterns and category-specific keywords.
        """
        confidence = 0.8  # Base confidence
        
        # Category-specific heuristics
        category_patterns = {
            'EMPLOYEE_NAME': [
                r'^[A-Z][a-z]+ [A-Z][a-z]+',  # First Last
                r'^[A-Z]\. [A-Z][a-z]+',      # J. Smith
                r'^[A-Z][a-z]+, [A-Z][a-z]+'  # Smith, John
            ],
            'EMPLOYER_NAME': [
                r'.* Ltd$', r'.* Limited$', r'.* LLC$', r'.* Inc$',
                r'.* Corporation$', r'.* Corp$', r'.* PLC$'
            ],
            'TAX_CODE': [
                r'^\d{3}[A-Z]$', r'^\d{4}[A-Z]$', r'^[A-Z]\d{3}$',
                r'^BR$', r'^D0$', r'^NT$', r'^SRT$'
            ],
            'NI_NUMBER': [
                r'^[A-Z]{2}\d{6}[A-Z]$',  # Standard NI format
                r'^[A-Z]\d{6}[A-Z]$'      # Alternative format
            ],
            'GROSS_PAY': [
                r'(?i)gross.*pay', r'(?i)gross.*salary', r'(?i)basic.*pay',
                r'£\d+\.?\d*', r'\$\d+\.?\d*', r'EUR\s*\d+\.?\d*'
            ],
            'NET_PAY': [
                r'(?i)net.*pay', r'(?i)take.*home', r'(?i)net.*salary',
                r'(?i)net.*payment'
            ],
            'PAY_PERIOD': [
                r'\d{2}/\d{2}/\d{4}', r'\d{2}-\d{2}-\d{4}',
                r'(?i)week.*\d+', r'(?i)month.*\d+',
                r'(?i)pay.*period', r'(?i)period.*\d+'
            ],
            'DEDUCTION_LINE': [
                r'(?i)tax.*£', r'(?i)ni.*£', r'(?i)pension.*£',
                r'(?i)deduction.*£', r'(?i)student.*loan.*£'
            ],
            'TOTALS_LINE': [
                r'(?i)total.*deduction', r'(?i)total.*pay',
                r'(?i)summary', r'(?i)year.*to.*date'
            ]
        }
        
        import re
        
        if predicted_category in category_patterns:
            patterns = category_patterns[predicted_category]
            pattern_matches = sum(1 for pattern in patterns if re.search(pattern, text, re.IGNORECASE))
            
            if pattern_matches > 0:
                confidence = min(0.95, confidence + (pattern_matches * 0.1))
            else:
                confidence = max(0.3, confidence - 0.2)
        
        # Text length heuristics
        if len(text.strip()) < 3:
            confidence *= 0.5  # Very short text is less reliable
        elif len(text.strip()) > 100:
            confidence *= 0.8  # Very long text might be mixed content
        
        # Common words heuristics
        common_words = {
            'EMPLOYEE_NAME': ['employee', 'staff', 'worker'],
            'EMPLOYER_NAME': ['company', 'employer', 'organization'],
            'GROSS_PAY': ['gross', 'total', 'before'],
            'NET_PAY': ['net', 'take', 'after'],
            'DEDUCTION_LINE': ['deduction', 'subtract', 'minus'],
            'TOTALS_LINE': ['total', 'summary', 'grand']
        }
        
        if predicted_category in common_words:
            words = common_words[predicted_category]
            word_matches = sum(1 for word in words if word.lower() in text.lower())
            if word_matches > 0:
                confidence = min(0.95, confidence + (word_matches * 0.05))
        
        return max(0.0, min(1.0, confidence))
    
    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model"""
        if not self.model_loaded:
            return {"error": "Model not loaded"}
        
        return {
            "model_dir": str(self.model_dir),
            "categories": list(self.label_mapping.values()),
            "num_categories": len(self.label_mapping),
            "confidence_threshold": self.confidence_threshold,
            "device": "cuda" if torch.cuda.is_available() else "cpu"
        }
    
    def update_confidence_threshold(self, new_threshold: float):
        """Update the confidence threshold for predictions"""
        if 0.0 <= new_threshold <= 1.0:
            self.confidence_threshold = new_threshold
            logger.info(f"Updated confidence threshold to {new_threshold}")
        else:
            raise ValueError("Confidence threshold must be between 0.0 and 1.0")

class PayslipClassificationPipeline:
    """High-level pipeline for payslip text classification and processing"""
    
    def __init__(self, model_dir: str, confidence_threshold: float = 0.7):
        """
        Initialize the classification pipeline
        
        Args:
            model_dir: Directory containing the trained SetFit model
            confidence_threshold: Minimum confidence for classification
        """
        self.classifier = PayslipClassifier(model_dir, confidence_threshold)
        
        # Category to field mapping for structured extraction
        self.category_to_field = {
            'EMPLOYEE_NAME': 'employee_name',
            'EMPLOYER_NAME': 'employer_name',
            'TAX_CODE': 'tax_code',
            'NI_NUMBER': 'ni_number',
            'GROSS_PAY': 'gross_pay',
            'NET_PAY': 'net_pay',
            'PAY_PERIOD': 'pay_period',
            'DEDUCTION_LINE': 'deduction_items',
            'TOTALS_LINE': 'totals_section',
            'OTHER': 'miscellaneous'
        }
    
    def process_ocr_lines(self, ocr_lines: List[str]) -> Dict[str, Any]:
        """
        Process OCR-extracted lines and return structured data
        
        Args:
            ocr_lines: List of text lines extracted from OCR
            
        Returns:
            Structured dictionary with classified and extracted data
        """
        # Classify all lines
        classified_results = self.classifier.predict_all(ocr_lines, return_confidence=True)
        
        # Initialize structured result
        structured_data = {
            'employee_name': None,
            'employer_name': None,
            'tax_code': None,
            'ni_number': None,
            'gross_pay': None,
            'net_pay': None,
            'pay_period': None,
            'deduction_items': [],
            'totals_section': [],
            'miscellaneous': [],
            'classification_metadata': {
                'total_lines': len(ocr_lines),
                'classified_lines': 0,
                'low_confidence_lines': 0,
                'categories_found': []
            }
        }
        
        # Process classified lines
        for text, category, confidence in classified_results:
            metadata = structured_data['classification_metadata']
            metadata['classified_lines'] += 1
            
            if confidence < self.classifier.confidence_threshold:
                metadata['low_confidence_lines'] += 1
            
            if category not in metadata['categories_found']:
                metadata['categories_found'].append(category)
            
            # Map category to field
            field = self.category_to_field.get(category, 'miscellaneous')
            
            # Extract actual values based on category
            extracted_value = self._extract_value_from_text(text, category)
            
            if extracted_value and field in ['employee_name', 'employer_name', 'tax_code', 'ni_number', 'gross_pay', 'net_pay', 'pay_period']:
                structured_data[field] = extracted_value
            elif field == 'deduction_items' and extracted_value:
                structured_data['deduction_items'].append(extracted_value)
            elif field == 'totals_section' and extracted_value:
                structured_data['totals_section'].append(extracted_value)
            elif field == 'miscellaneous':
                structured_data['miscellaneous'].append({
                    'text': text,
                    'category': category,
                    'confidence': confidence
                })
        
        return structured_data
    
    def _extract_value_from_text(self, text: str, category: str) -> Any:
        """Extract actual values from text based on category"""
        import re
        
        if category in ['EMPLOYEE_NAME', 'EMPLOYER_NAME']:
            # Clean name - remove common prefixes/suffixes
            cleaned = re.sub(r'^(Employee|Employer|Name):\s*', '', text, flags=re.IGNORECASE)
            cleaned = re.sub(r'\s+(Ltd|Limited|LLC|Inc|Corp|PLC)\s*$', '', cleaned, flags=re.IGNORECASE)
            return cleaned.strip() if cleaned.strip() else text.strip()
        
        elif category == 'TAX_CODE':
            # Extract tax code pattern
            tax_match = re.search(r'\b(\d{3,4}[A-Z]|[A-Z]\d{3}|BR|D0|NT|SRT)\b', text, re.IGNORECASE)
            return tax_match.group(1).upper() if tax_match else text.strip()
        
        elif category == 'NI_NUMBER':
            # Extract NI number pattern
            ni_match = re.search(r'\b([A-Z]{2}\d{6}[A-Z]|[A-Z]\d{6}[A-Z])\b', text, re.IGNORECASE)
            return ni_match.group(1).upper() if ni_match else text.strip()
        
        elif category in ['GROSS_PAY', 'NET_PAY']:
            # Extract monetary value
            amount_match = re.search(r'[£$€]?\s*(\d+,?\d*\.?\d*)', text.replace(',', ''))
            if amount_match:
                try:
                    return float(amount_match.group(1).replace(',', ''))
                except ValueError:
                    pass
            return text.strip()
        
        elif category == 'PAY_PERIOD':
            # Extract date range or period info
            date_range = re.search(r'(\d{2}[/-]\d{2}[/-]\d{4}\s*[-to]\s*\d{2}[/-]\d{2}[/-]\d{4})', text)
            if date_range:
                return date_range.group(1)
            
            # Look for specific period keywords
            if re.search(r'(?i)week\s*\d+', text):
                week_match = re.search(r'(?i)week\s*(\d+)', text)
                return f"Week {week_match.group(1)}" if week_match else text.strip()
            
            return text.strip()
        
        elif category == 'DEDUCTION_LINE':
            # Extract deduction description and amount
            amount_match = re.search(r'([£$€]?\s*\d+,?\d*\.?\d*)', text.replace(',', ''))
            description = re.sub(r'[£$€]\s*\d+,?\d*\.?\d*', '', text).strip()
            
            if amount_match:
                try:
                    amount = float(amount_match.group(1).replace('£', '').replace('$', '').replace('€', '').replace(',', ''))
                    return {
                        'description': description,
                        'amount': amount,
                        'original_text': text
                    }
                except ValueError:
                    pass
            
            return {'description': description, 'amount': None, 'original_text': text}
        
        elif category == 'TOTALS_LINE':
            # Return as-is for totals lines
            return {'text': text, 'type': 'total'}
        
        else:
            return text.strip()

# Convenience functions for direct usage
def predict_line_category(text_line: str, model_dir: str = "./models/setfit_payslip") -> str:
    """Convenience function to predict a single line category"""
    classifier = PayslipClassifier(model_dir)
    return classifier.predict_line_category(text_line)

def predict_all(text_lines: List[str], model_dir: str = "./models/setfit_payslip") -> List[Tuple[str, str]]:
    """Convenience function to predict multiple line categories"""
    classifier = PayslipClassifier(model_dir)
    results = classifier.predict_all(text_lines)
    return [(text, category) for text, category, _ in results]

def process_payslip_lines(ocr_lines: List[str], model_dir: str = "./models/setfit_payslip") -> Dict[str, Any]:
    """Convenience function to process OCR lines into structured data"""
    pipeline = PayslipClassificationPipeline(model_dir)
    return pipeline.process_ocr_lines(ocr_lines)

# Example usage
if __name__ == "__main__":
    # Example usage
    example_lines = [
        "John Smith",
        "ABC Company Ltd",
        "Tax Code: 1257L",
        "NI Number: AB123456C",
        "Gross Pay: £3500.00",
        "Net Pay: £2650.50",
        "Pay Period: 01/01/2024 - 31/01/2024",
        "Income Tax: £650.00",
        "National Insurance: £199.50",
        "Total Deductions: £849.50"
    ]
    
    # Initialize classifier
    classifier = PayslipClassifier("./models/setfit_payslip")
    
    # Test single prediction
    print("Single prediction:")
    print(f"'John Smith' -> {classifier.predict_line_category('John Smith', return_confidence=True)}")
    
    # Test batch prediction
    print("\nBatch predictions:")
    results = classifier.predict_all(example_lines, return_confidence=True)
    for text, category, confidence in results:
        print(f"'{text}' -> {category} (confidence: {confidence:.2f})")
    
    # Test full pipeline
    print("\nFull pipeline processing:")
    pipeline = PayslipClassificationPipeline("./models/setfit_payslip")
    structured = pipeline.process_ocr_lines(example_lines)
    print(json.dumps(structured, indent=2))
