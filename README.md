# Payslip Analyzer

A web-based tool that helps you understand your payslip by analyzing and visualizing your income, taxes, and deductions.

![Payslip Analyzer Screenshot](https://via.placeholder.com/800x500.png?text=Payslip+Analyzer+Screenshot)

## Features

- 📄 Upload payslips in PDF or image formats (PNG, JPG, JPEG)
- ✍️ Manual entry option for quick analysis
- 📊 Visual breakdown of income and deductions
- 📈 Interactive charts for better understanding
- 🔍 Detailed tax code explanations
- 🔒 Secure and private - your data stays on your device
- 📱 Responsive design works on all devices
- 📥 Export analysis as PDF or CSV

## Prerequisites

- Node.js (v14 or later)
- Python (3.7 or later)
- Tesseract OCR

## Installation

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create and activate a virtual environment:
   ```bash
   # On Windows
   python -m venv venv
   .\venv\Scripts\activate

   # On macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. Install the required Python packages:
   ```bash
   pip install -r requirements.txt
   ```

4. Install Tesseract OCR:
   ```bash
   # On Ubuntu/Debian
   sudo apt-get update
   sudo apt-get install tesseract-ocr

   # On macOS
   brew install tesseract

   # On Windows (using Chocolatey)
   choco install tesseract
   ```

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```

2. Install the required Node.js packages:
   ```bash
   npm install
   ```

## Running the Application

### Start the Backend Server

From the backend directory:

```bash
# Activate the virtual environment if not already activated
# On Windows
.\venv\Scripts\activate

# On macOS/Linux
source venv/bin/activate

# Start the Flask server
python run.py
```

The backend server will start on `http://localhost:5000`

### Start the Frontend Development Server

From the frontend directory:

```bash
npm start
```

The frontend development server will start on `http://localhost:3001`

## Usage

1. Open your web browser and navigate to `http://localhost:3001`
2. Click on "Upload Payslip" to upload your payslip (PDF or image)
3. Alternatively, click "Or Enter Details Manually" to input your payslip information
4. View the detailed breakdown of your payslip, including:
   - Gross pay and net pay
   - Tax deductions
   - National Insurance contributions
   - Other deductions
   - Year-to-date summaries

## Project Structure

```
payslip-analyzer/
├── backend/                  # Backend server (Flask)
│   ├── app/                  # Application package
│   │   ├── __init__.py       # Application factory
│   │   ├── api/              # API routes
│   │   ├── services/         # Business logic
│   │   └── utils/            # Utility functions
│   ├── requirements.txt      # Python dependencies
│   └── run.py               # Application entry point
│
├── frontend/                 # Frontend (React)
│   ├── public/               # Static files
│   └── src/                  # Source files
│       ├── components/       # Reusable components
│       ├── pages/            # Page components
│       ├── services/         # API services
│       └── utils/            # Utility functions
│
└── README.md                # This file
```

## Environment Variables

Create a `.env` file in the backend directory with the following variables:

```
FLASK_APP=run.py
FLASK_ENV=development
SECRET_KEY=your-secret-key-here
UPLOAD_FOLDER=./uploads
ALLOWED_EXTENSIONS={'pdf', 'png', 'jpg', 'jpeg'}
MAX_CONTENT_LENGTH=16777216  # 16MB in bytes
```

## Contributing

1. Fork the repository
2. Create a new branch for your feature (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- [Flask](https://flask.palletsprojects.com/) - Backend web framework
- [React](https://reactjs.org/) - Frontend library
- [Material-UI](https://mui.com/) - React UI framework
- [Tesseract.js](https://tesseract.projectnaptha.com/) - OCR engine
- [Recharts](https://recharts.org/) - Charting library

## Support

For support, please open an issue on the GitHub repository.
=======
# payslip-analyzer
>>>>>>> f579ce6e50cdd70cb8c38cf7e4616b7fa52f995c
