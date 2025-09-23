"""
LLM-based payslip extraction service using OpenAI Vision API
"""
import os
import json
import logging
from typing import Dict, Any, Optional
import base64
from openai import OpenAI
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
import backoff

logger = logging.getLogger(__name__)

class PayslipLLMExtractor:
    """Extract payslip data using OpenAI Vision API"""

    def __init__(self, api_key: str, model: str = "gpt-4o-mini"):
        self.client = OpenAI(api_key=api_key)
        self.model = model

    def encode_image_to_base64(self, image_path: str) -> str:
        """Convert image to base64 string"""
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode('utf-8')

    def create_extraction_prompt(self) -> str:
        """Create a detailed prompt for payslip extraction"""
        return """
        You are an expert at analyzing payslip documents. Please extract all the key information from this payslip image and return it in valid JSON format.

        Extract the following fields if present:
        - employee_name: Full name of the employee
        - employee_id: Employee or personnel number/ID
        - employer_name: Name of the employer/company
        - pay_date: Date when payment was made (format as DD/MM/YYYY or DD-MM-YYYY)
        - pay_period: The period for which this payment covers (e.g., "01/01/2024 - 31/01/2024")
        - gross_pay: Gross pay amount before deductions (numeric value only)
        - net_pay: Net pay amount after all deductions (numeric value only)
        - tax_amount: Income tax deducted (numeric value only)
        - national_insurance: National Insurance contribution (numeric value only)
        - pension_contributions: Pension deduction amount (numeric value only)
        - tax_code: Tax code (e.g., "1257L")
        - ni_letter: NI category letter (e.g., "A", "B", etc.)
        - basic_salary: Basic salary rate (numeric value only)
        - total_deductions: Sum of all deductions (numeric value only)

        For earnings breakdown (if shown in tables):
        - earnings_items: Array of objects with "description" and "amount" fields

        For deductions breakdown (if shown in tables):
        - deduction_items: Array of objects with "description" and "amount" fields

        Year-to-date information (if available):
        - ytd_gross_earnings: Year-to-date gross earnings (numeric)
        - ytd_taxable_pay: Year-to-date taxable pay (numeric)
        - ytd_income_tax: Year-to-date income tax (numeric)
        - ytd_employee_ni: Year-to-date employee NI (numeric)

        Important:
        - Return only valid JSON
        - Use null for missing values, not empty strings
        - For amounts, extract only the numeric value (no currency symbols)
        - If information is not clearly visible or present, use null
        - Do not make up or assume values that aren't visible

        Example JSON structure:
        {
          "employee_name": "John Smith",
          "employee_id": "EMP12345",
          "employer_name": "ABC Company Ltd",
          "pay_date": "31/01/2024",
          "pay_period": "01/01/2024 - 31/01/2024",
          "gross_pay": 3500.00,
          "net_pay": 2650.50,
          "tax_amount": 650.00,
          "national_insurance": 199.50,
          "pension_contributions": 175.00,
          "tax_code": "1257L",
          "ni_letter": "A",
          "basic_salary": 3200.00,
          "total_deductions": 849.50,
          "earnings_items": [
            {"description": "Basic Pay", "amount": 3200.00},
            {"description": "Overtime", "amount": 300.00}
          ],
          "deduction_items": [
            {"description": "Income Tax", "amount": 650.00},
            {"description": "National Insurance", "amount": 199.50},
            {"description": "Pension", "amount": 175.00}
          ],
          "ytd_gross_earnings": 24500.00,
          "ytd_income_tax": 4550.00,
          "ytd_employee_ni": 1396.50
        }
        """

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=4, max=10),
        retry=retry_if_exception_type((Exception,))
    )
    def extract_with_llm(self, image_path: str) -> Dict[str, Any]:
        """Extract payslip data using OpenAI Vision API"""
        try:
            # Encode image to base64
            base64_image = self.encode_image_to_base64(image_path)

            # Create the API request
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "text",
                                "text": self.create_extraction_prompt()
                            },
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/jpeg;base64,{base64_image}"
                                }
                            }
                        ]
                    }
                ],
                max_tokens=2000,
                temperature=0.1  # Low temperature for consistent extraction
            )

            # Extract the JSON response
            result_text = response.choices[0].message.content.strip()

            # Clean up the response (remove markdown code blocks if present)
            if result_text.startswith("```json"):
                result_text = result_text[7:]
            if result_text.endswith("```"):
                result_text = result_text[:-3]

            result_text = result_text.strip()

            # Parse the JSON response
            extracted_data = json.loads(result_text)

            logger.info(f"LLM extraction successful for {os.path.basename(image_path)}")
            logger.info(f"Extracted fields: {list(extracted_data.keys())}")

            return extracted_data

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse LLM response as JSON: {result_text}")
            raise Exception(f"Invalid JSON response from LLM: {str(e)}")
        except Exception as e:
            logger.error(f"LLM extraction failed: {str(e)}")
            raise Exception(f"LLM extraction error: {str(e)}")

def create_llm_extractor(api_key: str, model: str = "gpt-4o-mini") -> Optional[PayslipLLMExtractor]:
    """Factory function to create LLM extractor"""
    if not api_key:
        logger.warning("No OpenAI API key provided, LLM extraction disabled")
        return None

    try:
        return PayslipLLMExtractor(api_key, model)
    except Exception as e:
        logger.error(f"Failed to create LLM extractor: {str(e)}")
        return None
