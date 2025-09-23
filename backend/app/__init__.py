from flask import Flask
from flask_cors import CORS
import os

def create_app():
    app = Flask(__name__)

    # Configuration
    app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads')
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
    app.config['ALLOWED_EXTENSIONS'] = {'pdf', 'png', 'jpg', 'jpeg'}

    # LLM Configuration
    app.config['OPENAI_API_KEY'] = os.getenv('OPENAI_API_KEY', '')
    app.config['OPENAI_MODEL'] = os.getenv('OPENAI_MODEL', 'gpt-4o-mini')  # More cost-effective model
    app.config['ENABLE_LLM_EXTRACTION'] = os.getenv('ENABLE_LLM_EXTRACTION', 'true').lower() == 'true'

    # Ensure upload folder exists
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    # Enable CORS
    CORS(app)

    # Register blueprints
    from .api.payslip import payslip_bp
    app.register_blueprint(payslip_bp, url_prefix='/api/payslip')

    # Health check endpoint
    @app.route('/api/health')
    def health_check():
        return {
            'status': 'healthy',
            'llm_enabled': app.config['ENABLE_LLM_EXTRACTION'],
            'llm_model': app.config['OPENAI_MODEL'] if app.config['OPENAI_API_KEY'] else None
        }

    return app
