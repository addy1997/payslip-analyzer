#!/usr/bin/env python3
"""
SetFit Training Script for Payslip Line Classification

This script trains a SetFit classifier to categorize OCR-extracted text lines
from payslips into meaningful field categories.

Requirements:
- sentence-transformers
- setfit
- scikit-learn
- pandas
- torch

Usage:
    python train_setfit_classifier.py --data-file training_data.jsonl --model-dir ./models
"""

import os
import json
import argparse
import logging
from pathlib import Path
from typing import Dict, List, Tuple, Any
import pandas as pd
from datetime import datetime

# SetFit and transformers imports
from setfit import SetFitModel, SetFitTrainer
from sentence_transformers import SentenceTransformer
from datasets import Dataset
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
import torch

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Payslip field categories
FIELD_CATEGORIES = [
    'EMPLOYEE_NAME',
    'EMPLOYER_NAME', 
    'TAX_CODE',
    'NI_NUMBER',
    'GROSS_PAY',
    'NET_PAY',
    'PAY_PERIOD',
    'DEDUCTION_LINE',
    'TOTALS_LINE',
    'OTHER'
]

class PayslipSetFitTrainer:
    """Trainer class for SetFit payslip line classifier"""
    
    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        """
        Initialize the trainer
        
        Args:
            model_name: Sentence transformer model to use
        """
        self.model_name = model_name
        self.model = None
        self.trainer = None
        self.label_mapping = {i: label for i, label in enumerate(FIELD_CATEGORIES)}
        self.reverse_label_mapping = {label: i for i, label in enumerate(FIELD_CATEGORIES)}
        
    def load_data(self, data_file: str) -> Tuple[List[str], List[int]]:
        """
        Load training data from JSONL or CSV file
        
        Expected format:
        JSONL: {"text_line": "John Smith", "label": "EMPLOYEE_NAME"}
        CSV: text_line,label
        """
        texts = []
        labels = []
        
        file_path = Path(data_file)
        if not file_path.exists():
            raise FileNotFoundError(f"Data file not found: {data_file}")
        
        logger.info(f"Loading data from {data_file}")
        
        if file_path.suffix.lower() == '.jsonl':
            with open(file_path, 'r', encoding='utf-8') as f:
                for line_num, line in enumerate(f, 1):
                    try:
                        data = json.loads(line.strip())
                        text = data.get('text_line', '').strip()
                        label = data.get('label', '').strip()
                        
                        if text and label and label in self.reverse_label_mapping:
                            texts.append(text)
                            labels.append(self.reverse_label_mapping[label])
                        else:
                            logger.warning(f"Skipping invalid line {line_num}: {data}")
                    except json.JSONDecodeError as e:
                        logger.error(f"Error parsing line {line_num}: {e}")
                        
        elif file_path.suffix.lower() == '.csv':
            df = pd.read_csv(data_file)
            required_columns = ['text_line', 'label']
            
            if not all(col in df.columns for col in required_columns):
                raise ValueError(f"CSV must contain columns: {required_columns}")
            
            for idx, row in df.iterrows():
                text = str(row['text_line']).strip()
                label = str(row['label']).strip()
                
                if text and label and label in self.reverse_label_mapping:
                    texts.append(text)
                    labels.append(self.reverse_label_mapping[label])
                else:
                    logger.warning(f"Skipping invalid row {idx}: {row}")
        else:
            raise ValueError("Unsupported file format. Use .jsonl or .csv")
        
        logger.info(f"Loaded {len(texts)} training examples")
        return texts, labels
    
    def analyze_data_distribution(self, texts: List[str], labels: List[int]) -> Dict[str, Any]:
        """Analyze the distribution of training data"""
        label_counts = {}
        for label in labels:
            label_name = self.label_mapping[label]
            label_counts[label_name] = label_counts.get(label_name, 0) + 1
        
        logger.info("Data distribution:")
        for label, count in sorted(label_counts.items()):
            logger.info(f"  {label}: {count} examples")
        
        # Check for minimum examples per class
        min_examples = min(label_counts.values())
        if min_examples < 8:
            logger.warning(f"Some classes have fewer than 8 examples. Minimum is {min_examples}")
        
        return label_counts
    
    def create_dataset(self, texts: List[str], labels: List[int], test_size: float = 0.2) -> Tuple[Dataset, Dataset]:
        """Create train and test datasets"""
        # Split data
        train_texts, test_texts, train_labels, test_labels = train_test_split(
            texts, labels, test_size=test_size, random_state=42, stratify=labels
        )
        
        # Create datasets
        train_dataset = Dataset.from_dict({
            'text': train_texts,
            'label': train_labels
        })
        
        test_dataset = Dataset.from_dict({
            'text': test_texts,
            'label': test_labels
        })
        
        logger.info(f"Train set: {len(train_texts)} examples")
        logger.info(f"Test set: {len(test_texts)} examples")
        
        return train_dataset, test_dataset
    
    def train_model(self, train_dataset: Dataset, test_dataset: Dataset, 
                   num_epochs: int = 3, batch_size: int = 8, 
                   learning_rate: float = 2e-5) -> SetFitModel:
        """Train the SetFit model"""
        
        # Initialize SetFit model (single-label classification)
        self.model = SetFitModel.from_pretrained(
            self.model_name
        )
        
        # Create trainer
        self.trainer = SetFitTrainer(
            model=self.model,
            train_dataset=train_dataset,
            eval_dataset=test_dataset,
            loss_class="CosineSimilarityLoss",
            metric="accuracy",
            batch_size=batch_size,
            num_epochs=num_epochs,
            learning_rate=learning_rate,
            multi_label=False,
            column_mapping={"text": "text", "label": "label"}
        )
        
        logger.info("Starting model training...")
        logger.info(f"Model: {self.model_name}")
        logger.info(f"Epochs: {num_epochs}")
        logger.info(f"Batch size: {batch_size}")
        logger.info(f"Learning rate: {learning_rate}")
        
        # Train the model
        self.trainer.train()
        
        # Evaluate on test set
        metrics = self.trainer.evaluate()
        logger.info(f"Test accuracy: {metrics['accuracy']:.4f}")
        
        return self.model
    
    def evaluate_model(self, test_dataset: Dataset) -> Dict[str, Any]:
        """Detailed evaluation of the trained model"""
        if not self.model:
            raise ValueError("Model not trained yet")
        
        # Get predictions
        texts = test_dataset["text"]
        true_labels = test_dataset["label"]
        
        # Batch prediction for efficiency
        predictions = self.model.predict(texts)
        
        # Convert numeric labels back to names
        true_label_names = [self.label_mapping[label] for label in true_labels]
        pred_label_names = [self.label_mapping[pred] for pred in predictions]
        
        # Generate classification report
        report = classification_report(
            true_label_names, 
            pred_label_names,
            target_names=FIELD_CATEGORIES,
            output_dict=True
        )
        
        logger.info("\nClassification Report:")
        for category in FIELD_CATEGORIES:
            if category in report:
                metrics = report[category]
                logger.info(f"{category}:")
                logger.info(f"  Precision: {metrics['precision']:.3f}")
                logger.info(f"  Recall: {metrics['recall']:.3f}")
                logger.info(f"  F1-score: {metrics['f1-score']:.3f}")
                logger.info(f"  Support: {metrics['support']}")
        
        # Overall metrics
        logger.info(f"\nOverall Accuracy: {report['accuracy']:.3f}")
        logger.info(f"Macro Avg F1: {report['macro avg']['f1-score']:.3f}")
        logger.info(f"Weighted Avg F1: {report['weighted avg']['f1-score']:.3f}")
        
        return report
    
    def save_model(self, model_dir: str, include_metadata: bool = True):
        """Save the trained model and metadata"""
        if not self.model:
            raise ValueError("No model to save")
        
        model_path = Path(model_dir)
        model_path.mkdir(parents=True, exist_ok=True)
        
        # Save the model
        self.model.save_pretrained(str(model_path))
        
        # Save metadata
        if include_metadata:
            metadata = {
                "model_name": self.model_name,
                "categories": FIELD_CATEGORIES,
                "label_mapping": self.label_mapping,
                "training_date": datetime.now().isoformat(),
                "setfit_version": "1.0.0"
            }
            
            metadata_path = model_path / "metadata.json"
            with open(metadata_path, 'w', encoding='utf-8') as f:
                json.dump(metadata, f, indent=2, ensure_ascii=False)
            
            logger.info(f"Model saved to {model_path}")
            logger.info(f"Metadata saved to {metadata_path}")
    
    def load_model(self, model_dir: str) -> SetFitModel:
        """Load a previously trained model"""
        model_path = Path(model_dir)
        
        if not model_path.exists():
            raise FileNotFoundError(f"Model directory not found: {model_dir}")
        
        # Load metadata
        metadata_path = model_path / "metadata.json"
        if metadata_path.exists():
            with open(metadata_path, 'r', encoding='utf-8') as f:
                metadata = json.load(f)
            self.label_mapping = metadata.get('label_mapping', self.label_mapping)
            self.reverse_label_mapping = {v: k for k, v in self.label_mapping.items()}
        
        # Load the model
        self.model = SetFitModel.from_pretrained(str(model_path))
        logger.info(f"Model loaded from {model_path}")
        
        return self.model
    
    def incremental_train(self, new_data_file: str, model_dir: str, 
                         num_epochs: int = 1, batch_size: int = 4):
        """Perform incremental training with new data"""
        logger.info("Starting incremental training...")
        
        # Load existing model
        self.load_model(model_dir)
        
        # Load new data
        new_texts, new_labels = self.load_data(new_data_file)
        
        # Create dataset with new data
        new_dataset = Dataset.from_dict({
            'text': new_texts,
            'label': new_labels
        })
        
        # Update trainer with new data
        self.trainer = SetFitTrainer(
            model=self.model,
            train_dataset=new_dataset,
            loss_class="CosineSimilarityLoss",
            batch_size=batch_size,
            num_epochs=num_epochs,
            column_mapping={"text": "text", "label": "label"}
        )
        
        # Train on new data
        self.trainer.train()
        
        # Save updated model
        self.save_model(model_dir)
        
        logger.info(f"Incremental training completed with {len(new_texts)} new examples")

def main():
    """Main training function"""
    parser = argparse.ArgumentParser(description="Train SetFit payslip classifier")
    parser.add_argument("--data-file", required=True, help="Path to training data (.jsonl or .csv)")
    parser.add_argument("--model-dir", default="./models/setfit_payslip", help="Directory to save model")
    parser.add_argument("--epochs", type=int, default=3, help="Number of training epochs")
    parser.add_argument("--batch-size", type=int, default=8, help="Batch size for training")
    parser.add_argument("--learning-rate", type=float, default=2e-5, help="Learning rate")
    parser.add_argument("--test-size", type=float, default=0.2, help="Test set proportion")
    parser.add_argument("--model-name", default="all-MiniLM-L6-v2", help="Sentence transformer model")
    parser.add_argument("--incremental", action="store_true", help="Perform incremental training")
    
    args = parser.parse_args()
    
    # Check GPU availability
    device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info(f"Using device: {device}")
    
    # Initialize trainer
    trainer = PayslipSetFitTrainer(model_name=args.model_name)
    
    try:
        if args.incremental:
            # Incremental training
            trainer.incremental_train(
                new_data_file=args.data_file,
                model_dir=args.model_dir,
                num_epochs=args.epochs,
                batch_size=args.batch_size
            )
        else:
            # Full training pipeline
            # Load and analyze data
            texts, labels = trainer.load_data(args.data_file)
            trainer.analyze_data_distribution(texts, labels)
            
            # Create datasets
            train_dataset, test_dataset = trainer.create_dataset(
                texts, labels, test_size=args.test_size
            )
            
            # Train model
            model = trainer.train_model(
                train_dataset, test_dataset,
                num_epochs=args.epochs,
                batch_size=args.batch_size,
                learning_rate=args.learning_rate
            )
            
            # Evaluate model
            trainer.evaluate_model(test_dataset)
            
            # Save model
            trainer.save_model(args.model_dir)
            
        logger.info("Training completed successfully!")
        
    except Exception as e:
        logger.error(f"Training failed: {str(e)}")
        raise

if __name__ == "__main__":
    main()
