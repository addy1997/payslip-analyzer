from typing import Any, Dict
import os
from ..services.payslip_processor import process_payslip
from .. import create_app

def job_run_process(filepath: str) -> Dict[str, Any]:
    """RQ worker job wrapper that ensures a Flask app context is available."""
    app = create_app()
    with app.app_context():
        try:
            result = process_payslip(filepath)
            return result
        finally:
            # best-effort cleanup
            try:
                if filepath and os.path.exists(filepath):
                    os.remove(filepath)
            except Exception:
                pass
