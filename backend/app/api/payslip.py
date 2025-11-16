from flask import Blueprint, request, jsonify, current_app
import os
import time
from werkzeug.utils import secure_filename
from ..services.payslip_processor import process_payslip
from ..utils.validators import allowed_file
from rq.job import Job
from ..jobs.payslip_jobs import job_run_process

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
            
        # Process the payslip synchronously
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

@payslip_bp.route('/submit', methods=['POST'])
def submit_job():
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file part'}), 400

        file = request.files['file']
        if file.filename == '':
            return jsonify({'success': False, 'error': 'No selected file'}), 400

        if not file or not allowed_file(file.filename, current_app.config['ALLOWED_EXTENSIONS']):
            return jsonify({'success': False, 'error': 'File type not allowed'}), 400

        os.makedirs(current_app.config['UPLOAD_FOLDER'], exist_ok=True)
        filename = secure_filename(file.filename)
        unique_filename = f"{os.path.splitext(filename)[0]}_{int(time.time())}{os.path.splitext(filename)[1]}"
        filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(filepath)

        if not os.path.exists(filepath):
            return jsonify({'success': False, 'error': 'Failed to save uploaded file'}), 500

        # Enqueue job using a top-level function importable by RQ workers
        job = current_app.task_queue.enqueue(job_run_process, filepath)
        return jsonify({'success': True, 'job_id': job.get_id()}), 202
    except Exception as e:
        current_app.logger.exception('Error submitting job')
        return jsonify({'success': False, 'error': str(e)}), 500


@payslip_bp.route('/status/<job_id>', methods=['GET'])
def job_status(job_id):
    try:
        job = Job.fetch(job_id, connection=current_app.redis)
        state = job.get_status()
        response = {'success': True, 'status': state}
        if state == 'finished':
            response['result'] = job.result
        elif state == 'failed':
            response['error'] = str(job.exc_info) if job.exc_info else 'Job failed'
        return jsonify(response), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 404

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
