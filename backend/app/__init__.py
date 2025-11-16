from flask import Flask, Response
from flask_cors import CORS
import os
import logging
import json
from redis import Redis
from rq import Queue
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST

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

    # Structured JSON logging (basic)
    class JsonFormatter(logging.Formatter):
        def format(self, record):
            log_record = {
                'level': record.levelname,
                'message': record.getMessage(),
                'logger': record.name,
            }
            if record.exc_info:
                log_record['exc_info'] = self.formatException(record.exc_info)
            return json.dumps(log_record)

    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    app.logger.setLevel(logging.INFO)
    app.logger.addHandler(handler)

    # Redis / RQ setup
    redis_url = os.getenv('REDIS_URL', 'redis://redis:6379/0')
    app.redis = Redis.from_url(redis_url)
    app.task_queue = Queue('payslip', connection=app.redis)

    # Prometheus metrics
    registry = CollectorRegistry()
    app.request_counter = Counter('payslip_requests_total', 'Total API requests', ['endpoint', 'method'], registry=registry)
    app.request_latency = Histogram('payslip_request_latency_seconds', 'Request latency', ['endpoint'], registry=registry)
    app.prom_registry = registry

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

    @app.route('/metrics')
    def metrics():
        data = generate_latest(app.prom_registry)
        return Response(data, mimetype=CONTENT_TYPE_LATEST)

    return app
