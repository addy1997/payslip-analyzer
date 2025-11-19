# SetFit Pipeline Integration Guide

## Overview

This guide shows how to integrate the SetFit-based classifier into your existing payslip processing pipeline. The classifier will replace rule-based classification and improve accuracy from user corrections.

## Integration Architecture

```
PDF/Image Upload → OCR → SetFit Classification → Value Extraction → Structured JSON
                                     ↓
                              Fallback to Rules (if low confidence)
```

## Step 1: Update Dependencies

Add these to your `requirements.txt`:

```txt
setfit>=1.0.3
sentence-transformers>=2.2.2
torch>=2.0.0
datasets>=2.12.0
scikit-learn>=1.2.0
```

## Step 2: Create SetFit Service

Create `backend/app/services/setfit_classifier.py`:

```python
"""
SetFit Classification Service for Payslip Processing
"""
import os
import logging
from typing import Dict, List, Any, Optional
from pathlib import Path
import json

from setfit_inference import PayslipClassificationPipeline

logger = logging.getLogger(__name__)

class SetFitService:
    """Service for SetFit-based payslip line classification"""
    
    def __init__(self, model_dir: str = "./models/setfit_payslip", confidence_threshold: float = 0.7):
        """
        Initialize SetFit service
        
        Args:
            model_dir: Directory containing trained SetFit model
            confidence_threshold: Minimum confidence for classification
        """
        self.model_dir = model_dir
        self.confidence_threshold = confidence_threshold
        self.pipeline = None
        self._initialize_pipeline()
    
    def _initialize_pipeline(self) -> bool:
        """Initialize the classification pipeline"""
        try:
            if not os.path.exists(self.model_dir):
                logger.warning(f"SetFit model not found at {self.model_dir}")
                return False
            
            self.pipeline = PayslipClassificationPipeline(
                model_dir=self.model_dir,
                confidence_threshold=self.confidence_threshold
            )
            
            logger.info("SetFit pipeline initialized successfully")
            return True
            
        except Exception as e:
            logger.error(f"Failed to initialize SetFit pipeline: {str(e)}")
            return False
    
    def classify_ocr_lines(self, ocr_lines: List[str]) -> Dict[str, Any]:
        """
        Classify OCR lines and extract structured data
        
        Args:
            ocr_lines: List of text lines from OCR
            
        Returns:
            Structured data with classified fields
        """
        if not self.pipeline:
            logger.warning("SetFit pipeline not available, falling back to rules")
            return None
        
        try:
            # Use SetFit pipeline
            structured_data = self.pipeline.process_ocr_lines(ocr_lines)
            
            # Add metadata about classification
            structured_data['classification_method'] = 'setfit'
            structured_data['model_confidence_threshold'] = self.confidence_threshold
            
            logger.info(f"SetFit classified {len(ocr_lines)} lines")
            logger.info(f"Categories found: {structured_data['classification_metadata']['categories_found']}")
            
            return structured_data
            
        except Exception as e:
            logger.error(f"SetFit classification failed: {str(e)}")
            return None
    
    def is_available(self) -> bool:
        """Check if SetFit service is available"""
        return self.pipeline is not None
    
    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model"""
        if not self.pipeline:
            return {"error": "Model not loaded"}
        
        return self.pipeline.classifier.get_model_info()

# Global service instance
_setfit_service = None

def get_setfit_service() -> Optional[SetFitService]:
    """Get or create the SetFit service instance"""
    global _setfit_service
    
    if _setfit_service is None:
        model_dir = os.environ.get('SETFIT_MODEL_DIR', './models/setfit_payslip')
        confidence_threshold = float(os.environ.get('SETFIT_CONFIDENCE_THRESHOLD', '0.7'))
        
        _setfit_service = SetFitService(model_dir, confidence_threshold)
    
    return _setfit_service if _setfit_service.is_available() else None
```

## Step 3: Update Payslip Processor

Modify your `backend/app/services/payslip_processor.py` to integrate SetFit:

```python
# Add these imports at the top
from app.services.setfit_classifier import get_setfit_service

# Add this method to your PayslipProcessor class or as a standalone function
def extract_with_setfit(ocr_lines: List[str]) -> Dict[str, Any]:
    """
    Extract payslip data using SetFit classification
    
    Args:
        ocr_lines: List of text lines from OCR
        
    Returns:
        Structured payslip data
    """
    setfit_service = get_setfit_service()
    
    if not setfit_service:
        logger.warning("SetFit service not available")
        return None
    
    try:
        # Classify lines using SetFit
        classified_data = setfit_service.classify_ocr_lines(ocr_lines)
        
        if not classified_data:
            return None
        
        # Convert to your existing schema format
        converted_data = convert_setfit_to_existing_schema(classified_data)
        
        return converted_data
        
    except Exception as e:
        logger.error(f"SetFit extraction failed: {str(e)}")
        return None

def convert_setfit_to_existing_schema(setfit_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convert SetFit output to match your existing schema
    """
    # Map SetFit fields to your existing field names
    converted = {
        'employee_name': setfit_data.get('employee_name'),
        'employer_name': setfit_data.get('employer_name'),
        'tax_code': setfit_data.get('tax_code'),
        'ni_number': setfit_data.get('ni_number'),
        'gross_pay': setfit_data.get('gross_pay'),
        'net_pay': setfit_data.get('net_pay'),
        'pay_period': setfit_data.get('pay_period'),
        
        # Handle deduction items
        'deduction_items': setfit_data.get('deduction_items', []),
        
        # Add metadata
        'classification_metadata': setfit_data.get('classification_metadata', {}),
        'classification_method': setfit_data.get('classification_method', 'setfit')
    }
    
    # Add any additional fields your schema expects
    # For example, calculate totals if missing
    if converted['deduction_items']:
        total_deductions = sum(item.get('amount', 0) for item in converted['deduction_items'] if item.get('amount'))
        converted['total_deductions'] = total_deductions
    
    return converted
```

## Step 4: Update Main Processing Flow

In your `process_payslip` function, add SetFit as the primary extraction method:

```python
def process_payslip(filepath: str) -> Dict[str, Any]:
    """Updated payslip processing with SetFit integration"""
    
    # ... existing code for OCR extraction ...
    
    # Extract text lines
    text = extract_text_from_file(filepath)
    ocr_lines = text.split('\n')
    ocr_lines = [line.strip() for line in ocr_lines if line.strip()]
    
    # Try SetFit extraction first
    logger.info("Attempting SetFit-based extraction...")
    setfit_result = extract_with_setfit(ocr_lines)
    
    if setfit_result:
        logger.info("SetFit extraction successful")
        parsed_data = setfit_result
        extraction_method = 'setfit'
    else:
        # Fall back to existing methods
        logger.info("SetFit not available, falling back to traditional extraction...")
        parsed_data = parse_payslip(text)  # Your existing parsing function
        extraction_method = 'traditional'
    
    # Continue with the rest of your existing processing...
    # (PDF tables, confidence calculation, etc.)
    
    result = {
        'success': True,
        'data': parsed_data,
        'metadata': {
            'extraction_method': extraction_method,
            'confidence': confidence,
            'messages': []
        }
    }
    
    return result
```

## Step 5: Environment Configuration

Add these environment variables to your `.env` file:

```env
# SetFit Configuration
SETFIT_MODEL_DIR=./models/setfit_payslip
SETFIT_CONFIDENCE_THRESHOLD=0.7
```

## Step 6: Model Training and Deployment

### Initial Training

```bash
# Train the initial model
python train_setfit_classifier.py \
    --data-file ./data/training_data.jsonl \
    --model-dir ./models/setfit_payslip \
    --epochs 3 \
    --batch-size 8
```

### Incremental Training (Weekly)

Create a scheduled job to retrain with new user corrections:

```python
# backend/app/jobs/setfit_training_job.py
import os
import logging
from datetime import datetime
from app.services.setfit_classifier import get_setfit_service
from train_setfit_classifier import PayslipSetFitTrainer

logger = logging.getLogger(__name__)

def weekly_setfit_retraining():
    """Weekly job to retrain SetFit with new user corrections"""
    
    try:
        # Collect new training data from user corrections
        new_data_file = collect_user_corrections()
        
        if os.path.exists(new_data_file) and os.path.getsize(new_data_file) > 0:
            logger.info(f"Starting weekly SetFit retraining with {new_data_file}")
            
            # Perform incremental training
            trainer = PayslipSetFitTrainer()
            trainer.incremental_train(
                new_data_file=new_data_file,
                model_dir=os.environ.get('SETFIT_MODEL_DIR', './models/setfit_payslip'),
                num_epochs=1,
                batch_size=4
            )
            
            logger.info("Weekly SetFit retraining completed successfully")
        else:
            logger.info("No new training data available for weekly retraining")
            
    except Exception as e:
        logger.error(f"Weekly SetFit retraining failed: {str(e)}")

def collect_user_corrections() -> str:
    """Collect user corrections from database and save to training file"""
    # This depends on your database schema
    # Query for user-edited values and create training examples
    
    # Example pseudocode:
    # corrections = db.query("SELECT original_text, corrected_field FROM user_corrections WHERE created_at > last_week")
    # training_data = []
    # for correction in corrections:
    #     training_data.append({
    #         "text_line": correction.original_text,
    #         "label": map_field_to_category(correction.corrected_field)
    #     })
    # 
    # output_file = f"./data/weekly_training_{datetime.now().strftime('%Y%m%d')}.jsonl"
    # save_training_data(training_data, output_file)
    # return output_file
    
    return "./data/weekly_training.jsonl"

def map_field_to_category(field_name: str) -> str:
    """Map database field names to SetFit categories"""
    field_mapping = {
        'employee_name': 'EMPLOYEE_NAME',
        'employer_name': 'EMPLOYER_NAME',
        'tax_code': 'TAX_CODE',
        'ni_number': 'NI_NUMBER',
        'gross_pay': 'GROSS_PAY',
        'net_pay': 'NET_PAY',
        'pay_period': 'PAY_PERIOD'
    }
    return field_mapping.get(field_name, 'OTHER')
```

## Step 7: API Integration

Update your API to expose SetFit status and allow manual retraining:

```python
# backend/app/api/setfit.py
from flask import Blueprint, jsonify, request
from app.services.setfit_classifier import get_setfit_service

setfit_bp = Blueprint('setfit', __name__)

@setfit_bp.route('/status', methods=['GET'])
def setfit_status():
    """Get SetFit service status"""
    service = get_setfit_service()
    
    if not service:
        return jsonify({
            'available': False,
            'message': 'SetFit service not available'
        }), 503
    
    return jsonify({
        'available': True,
        'model_info': service.get_model_info()
    })

@setfit_bp.route('/retrain', methods=['POST'])
def trigger_retraining():
    """Trigger manual retraining (admin only)"""
    # Add authentication check here
    
    try:
        from app.jobs.setfit_training_job import weekly_setfit_retraining
        weekly_setfit_retraining()
        
        return jsonify({
            'success': True,
            'message': 'Retraining started'
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500
```

## Step 8: Monitoring and Logging

Add SetFit-specific monitoring:

```python
# Add to your existing logging configuration
SETFIT_LOGGER = logging.getLogger('setfit_classifier')

# Metrics to track:
# - Classification success rate
# - Confidence distribution
# - Fallback rate to rules
# - Training data volume
# - Model performance over time
```

## Step 9: Testing

Create tests for the integration:

```python
# tests/test_setfit_integration.py
import pytest
from app.services.setfit_classifier import SetFitService
from setfit_inference import PayslipClassificationPipeline

def test_setfit_service_initialization():
    """Test SetFit service initialization"""
    service = SetFitService("./test_models")
    assert service is not None

def test_line_classification():
    """Test individual line classification"""
    pipeline = PayslipClassificationPipeline("./test_models")
    result = pipeline.classifier.predict_line_category("John Smith")
    assert result in ['EMPLOYEE_NAME', 'OTHER']

def test_full_pipeline():
    """Test full classification pipeline"""
    test_lines = [
        "John Smith",
        "ABC Company Ltd", 
        "Tax Code: 1257L",
        "Gross Pay: £3500.00"
    ]
    
    pipeline = PayslipClassificationPipeline("./test_models")
    result = pipeline.process_ocr_lines(test_lines)
    
    assert 'employee_name' in result
    assert 'employer_name' in result
    assert 'tax_code' in result
    assert 'gross_pay' in result
```

## Step 10: Deployment Considerations

### Memory Requirements
- SetFit with MiniLM: ~500MB RAM
- Model loading time: ~2-3 seconds
- Inference speed: ~10-50ms per line

### CPU Requirements
- Single core sufficient for inference
- Multi-core beneficial for batch processing
- No GPU required

### Scaling
- Model loaded once per service instance
- Stateless inference calls
- Can be horizontally scaled

### Backup Strategy
```bash
# Backup trained model
tar -czf setfit_backup_$(date +%Y%m%d).tar.gz ./models/setfit_payslip/

# Restore model
tar -xzf setfit_backup_YYYYMMDD.tar.gz
```

## Fallback Strategy

If SetFit fails or confidence is low, automatically fall back to your existing rule-based system:

```python
def extract_with_fallback(ocr_lines: List[str]) -> Dict[str, Any]:
    """Extract with SetFit, fallback to rules if needed"""
    
    # Try SetFit first
    setfit_result = extract_with_setfit(ocr_lines)
    
    if setfit_result and is_high_confidence(setfit_result):
        return setfit_result
    
    # Fall back to rules
    logger.info("Falling back to rule-based extraction")
    return extract_with_rules(ocr_lines)  # Your existing rule-based function

def is_high_confidence(result: Dict[str, Any]) -> bool:
    """Check if result has sufficient confidence"""
    metadata = result.get('classification_metadata', {})
    
    # Check confidence metrics
    low_confidence_ratio = metadata.get('low_confidence_lines', 0) / max(1, metadata.get('total_lines', 1))
    
    # Accept if less than 30% of lines are low confidence
    return low_confidence_ratio < 0.3
```

This integration provides a robust, ML-powered classification system that learns from user corrections while maintaining fallback reliability.
