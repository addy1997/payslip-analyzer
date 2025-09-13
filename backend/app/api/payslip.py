from flask import Blueprint, request, jsonify, current_app
import os
import time
from werkzeug.utils import secure_filename
from ..services.payslip_processor import process_payslip
from ..utils.validators import allowed_file

payslip_bp = Blueprint('payslip', __name__)

@payslip_bp.route('/upload', methods=['POST'])
def upload_payslip():
    try:
        # Check if the post request has the file part
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file part'}), 400
        
        file = request.files['file']
        
        # If user does not select file, browser also
        # submit an empty part without filename
        if file.filename == '':
            return jsonify({'success': False, 'error': 'No selected file'}), 400
        
        if not file or not allowed_file(file.filename, current_app.config['ALLOWED_EXTENSIONS']):
            return jsonify({'success': False, 'error': 'File type not allowed'}), 400
        
        # Create uploads directory if it doesn't exist
        os.makedirs(current_app.config['UPLOAD_FOLDER'], exist_ok=True)
        
        # Generate a unique filename
        filename = secure_filename(file.filename)
        unique_filename = f"{os.path.splitext(filename)[0]}_{int(time.time())}{os.path.splitext(filename)[1]}"
        filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename)
        
        # Save the file
        file.save(filepath)
        
        # Check if file was saved successfully
        if not os.path.exists(filepath):
            return jsonify({'success': False, 'error': 'Failed to save uploaded file'}), 500
            
        # Process the payslip
        result = process_payslip(filepath)
        
        # Clean up the uploaded file
        try:
            if os.path.exists(filepath):
                os.remove(filepath)
        except Exception as e:
            current_app.logger.error(f"Error removing temporary file {filepath}: {str(e)}")
        
        if not result.get('success', False):
            return jsonify(result), 422
            
        return jsonify(result), 200
        
    except Exception as e:
        current_app.logger.error(f"Error in upload_payslip: {str(e)}")
        # Clean up if file was partially uploaded
        if 'filepath' in locals() and os.path.exists(filepath):
            try:
                os.remove(filepath)
            except:
                pass
        return jsonify({'success': False, 'error': f'Error processing file: {str(e)}'}), 500

@payslip_bp.route('/analyze', methods=['POST'])
def analyze_manual():
    data = request.get_json()
    
    # Validate required fields
    required_fields = ['gross_pay', 'net_pay', 'tax_code']
    if not all(field in data for field in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400
    
    try:
        # Process the manual entry
        result = {
            'gross_pay': data['gross_pay'],
            'net_pay': data['net_pay'],
            'tax_code': data['tax_code'],
            'tax_amount': float(data.get('gross_pay', 0)) - float(data.get('net_pay', 0)),
            'tax_percentage': (float(data.get('gross_pay', 1)) - float(data.get('net_pay', 0))) / float(data.get('gross_pay', 1)) * 100,
            'year_to_date': data.get('year_to_date', {})
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': f'Error processing manual entry: {str(e)}'}), 400
