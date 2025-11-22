#!/usr/bin/env python3
"""
SetFit Training Script for Payslip Line Classification
--------------------------------------------------------------
- Compatible with setfit==1.0.3
- Ensures labels are clean ints to avoid numpy.bool_ errors
- Simplified training/evaluation pipeline
"""

import os
import json
import argparse
import logging
from pathlib import Path
from datetime import datetime
from typing import List, Tuple, Dict
import numpy as np

import pandas as pd
import torch
from datasets import Dataset
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report

from setfit import SetFitModel
try:
    from setfit import Trainer, TrainingArguments
    USE_NEW_API = True
except ImportError:
    from setfit import SetFitTrainer
    USE_NEW_API = False


# ----------------------------
# Logging
# ----------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

# ----------------------------
# Field categories
# ----------------------------
FIELD_CATEGORIES = [
    "EMPLOYEE_NAME",
    "EMPLOYER_NAME",
    "TAX_CODE",
    "NI_NUMBER",
    "GROSS_PAY",
    "NET_PAY",
    "PAY_PERIOD",
    "DEDUCTION_LINE",
    "TOTALS_LINE",
    "OTHER"
]

LABEL_TO_INT = {label: i for i, label in enumerate(FIELD_CATEGORIES)}
INT_TO_LABEL = {i: label for label, i in LABEL_TO_INT.items()}


# ============================================================
# Data Loader
# ============================================================

def load_training_data(path: str) -> Tuple[List[str], List[int]]:
    """Load training data from JSONL or CSV."""
    path = Path(path)

    if not path.exists():
        raise FileNotFoundError(f"Dataset not found: {path}")

    texts, labels = [], []

    logger.info(f"Loading dataset: {path}")

    if path.suffix == ".jsonl":
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                row = json.loads(line)
                text = row.get("text_line", "").strip()
                label = row.get("label")

                if text and label in LABEL_TO_INT:
                    texts.append(text)
                    # Convert label to Python native int
                    labels.append(int(LABEL_TO_INT[label]))

    elif path.suffix == ".csv":
        df = pd.read_csv(path)
        for _, row in df.iterrows():
            text = str(row["text_line"]).strip()
            label = str(row["label"]).strip()
            if text and label in LABEL_TO_INT:
                texts.append(text)
                # Convert label to Python native int
                labels.append(LABEL_TO_INT[label])

    else:
        raise ValueError("Dataset must be .jsonl or .csv")

    logger.info(f"Loaded {len(texts)} examples")
    return texts, labels


# ============================================================
# Dataset creation
# ============================================================

def create_dataset(texts: List[str], labels: List[int], test_size: float = 0.2):
    # Ensure all labels are Python native integers (not numpy types)
    labels = [int(label) for label in labels]
    
    train_x, test_x, train_y, test_y = train_test_split(
        texts, labels, test_size=test_size, random_state=42, stratify=labels
    )

    # CRITICAL: Convert numpy arrays to Python lists with native int types
    # This prevents the numpy.bool_ error in SetFit's contrastive sampler
    if isinstance(train_y, np.ndarray):
        train_y = train_y.tolist()
    if isinstance(test_y, np.ndarray):
        test_y = test_y.tolist()
    
    train_y = [int(label) for label in train_y]
    test_y = [int(label) for label in test_y]

    train_dataset = Dataset.from_dict({
        "text": list(train_x),
        "label": train_y
    })

    test_dataset = Dataset.from_dict({
        "text": list(test_x),
        "label": test_y
    })

    logger.info(f"Train size: {len(train_dataset)} | Test size: {len(test_dataset)}")
    return train_dataset, test_dataset


# ============================================================
# Training
# ============================================================

def train_setfit(
    train_dataset: Dataset,
    test_dataset: Dataset,
    model_name: str,
    epochs: int,
    batch_size: int,
    lr: float
) -> SetFitModel:
    """
    Train a SetFit model on the given dataset.
    
    Args:
        train_dataset: Training dataset
        test_dataset: Test dataset for evaluation
        model_name: Name of the pre-trained model
        epochs: Number of training epochs
        batch_size: Batch size for training
        lr: Learning rate
        
    Returns:
        Trained SetFit model
    """

    logger.info(f"Loading model: {model_name}")
    model = SetFitModel.from_pretrained(model_name)

    logger.info(f"Training with: epochs={epochs}, batch_size={batch_size}, lr={lr}")
    
    if USE_NEW_API:
        # Use new Trainer API (setfit >= 1.1.0)
        try:
            # Try with learning_rate parameter (newer versions)
            training_args = TrainingArguments(
                batch_size=batch_size,
                num_epochs=epochs,
                learning_rate=lr,
                eval_strategy="epoch",
            )
        except TypeError:
            # Fall back without learning_rate (setfit 1.0.3)
            training_args = TrainingArguments(
                batch_size=batch_size,
                num_epochs=epochs,
                eval_strategy="epoch",
            )

        trainer = Trainer(
            model=model,
            args=training_args,
            train_dataset=train_dataset,
            eval_dataset=test_dataset,
        )
    else:
        # Use old SetFitTrainer API (setfit == 1.0.3)
        trainer = SetFitTrainer(
            model=model,
            train_dataset=train_dataset,
            eval_dataset=test_dataset,
            loss_class="CosineSimilarityLoss",
            metric="accuracy",
            batch_size=batch_size,
            num_epochs=epochs,
            learning_rate=lr,
            column_mapping={"text": "text", "label": "label"}
        )

    logger.info("Starting training...")
    trainer.train()

    logger.info("Evaluating model...")
    metrics = trainer.evaluate()
    logger.info(f"Eval metrics: {metrics}")

    return model


# ============================================================
# Eval
# ============================================================

def evaluate_model(model: SetFitModel, test_dataset: Dataset):
    preds = model.predict(test_dataset["text"])

    true = [INT_TO_LABEL[x] for x in test_dataset["label"]]
    pred = [INT_TO_LABEL[x] for x in preds]

    report = classification_report(true, pred, digits=3)
    logger.info("\n" + report)

    return report


# ============================================================
# Save model
# ============================================================

def save_model(model: SetFitModel, dst: str):
    dst = Path(dst)
    dst.mkdir(parents=True, exist_ok=True)

    model.save_pretrained(dst)

    meta = {
        "timestamp": datetime.now().isoformat(),
        "categories": FIELD_CATEGORIES,
    }

    with open(dst / "metadata.json", "w") as f:
        json.dump(meta, f, indent=2)

    logger.info(f"Saved model → {dst}")


# ============================================================
# Main
# ============================================================

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-file", required=True)
    parser.add_argument("--model-dir", default="./models/setfit_payslip")
    parser.add_argument("--model-name", default="all-MiniLM-L6-v2")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=2e-5)
    parser.add_argument("--test-size", type=float, default=0.2)
    args = parser.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info(f"Using device: {device}")

    # Load data
    texts, labels = load_training_data(args.data_file)

    # Create datasets
    train_ds, test_ds = create_dataset(texts, labels, test_size=args.test_size)

    # Train
    model = train_setfit(
        train_ds,
        test_ds,
        model_name=args.model_name,
        epochs=args.epochs,
        batch_size=args.batch_size,
        lr=args.learning_rate
    )

    # Evaluate
    evaluate_model(model, test_ds)

    # Save
    save_model(model, args.model_dir)

    logger.info("Training completed.")


if __name__ == "__main__":
    main()
