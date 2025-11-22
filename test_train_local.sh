#!/bin/bash
# Quick local test script for training

set -e

echo "=== Testing SetFit Training Script Locally ==="

# Check if data file exists
if [ ! -f "backend/data/synthetic_training_data.jsonl" ]; then
    echo "Error: Training data not found!"
    exit 1
fi

# Run training with minimal settings for quick test
echo "Running training (this will take a few minutes)..."
python backend/train_setfit_classifier.py \
    --data-file backend/data/synthetic_training_data.jsonl \
    --model-dir ./test_model \
    --model-name all-MiniLM-L6-v2 \
    --epochs 1 \
    --batch-size 8 \
    --test-size 0.2

echo ""
echo "=== Training completed successfully! ==="
echo "Model saved to: ./test_model"
echo ""
echo "To clean up test model: rm -rf ./test_model"
