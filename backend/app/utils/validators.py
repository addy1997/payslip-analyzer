import os
from typing import Set, Optional
from werkzeug.datastructures import FileStorage

def allowed_file(filename: str, allowed_extensions: Set[str]) -> bool:
    """Check if the file has an allowed extension."""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions

def validate_file_size(file: FileStorage, max_size_mb: int = 16) -> Optional[str]:
    """Validate the file size is within limits."""
    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)  # Reset file pointer
    
    max_size_bytes = max_size_mb * 1024 * 1024
    if file_size > max_size_bytes:
        return f"File size exceeds {max_size_mb}MB limit"
    return None

def validate_uploaded_file(file: FileStorage, allowed_extensions: Set[str]) -> Optional[str]:
    """Validate the uploaded file's name and content."""
    if file.filename == '':
        return "No selected file"
        
    if not allowed_file(file.filename, allowed_extensions):
        return f"File type not allowed. Allowed types: {', '.join(allowed_extensions)}"
        
    return validate_file_size(file)
