"""
PDF to image conversion service for LLM processing
"""
import os
import tempfile
import logging
from typing import List, Optional
from pdf2image import convert_from_path
from PIL import Image
import shutil

logger = logging.getLogger(__name__)

class PDFImageConverter:
    """Convert PDF pages to images for LLM processing"""

    def __init__(self, dpi: int = 300, fmt: str = 'JPEG'):
        self.dpi = dpi
        self.format = fmt

    def convert_pdf_to_images(self, pdf_path: str, max_pages: int = 5) -> List[str]:
        """Convert PDF to images, limiting pages for API cost efficiency"""
        try:
            logger.info(f"Converting PDF to images: {os.path.basename(pdf_path)}")

            # Convert PDF to images
            images = convert_from_path(
                pdf_path,
                dpi=self.dpi,
                first_page=1,
                last_page=max_pages,  # Limit pages for cost efficiency
                fmt=self.format.lower()
            )

            # Save images to temporary files
            image_paths = []
            with tempfile.TemporaryDirectory() as temp_dir:
                for i, image in enumerate(images):
                    image_path = os.path.join(temp_dir, f"page_{i+1}.{self.format.lower()}")
                    image.save(image_path, self.format)
                    image_paths.append(image_path)

                logger.info(f"Converted {len(image_paths)} pages to images")
                return image_paths

        except Exception as e:
            logger.error(f"Failed to convert PDF to images: {str(e)}")
            raise Exception(f"PDF conversion error: {str(e)}")

    def optimize_image_for_api(self, image_path: str, max_size: int = 2048) -> str:
        """Optimize image size for API processing"""
        try:
            with Image.open(image_path) as img:
                # Resize if too large
                if max(img.size) > max_size:
                    img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)

                # Save optimized version
                optimized_path = image_path.replace(f".{self.format.lower()}", f"_opt.{self.format.lower()}")
                img.save(optimized_path, self.format, optimize=True, quality=85)

                return optimized_path

        except Exception as e:
            logger.warning(f"Failed to optimize image: {str(e)}, using original")
            return image_path
