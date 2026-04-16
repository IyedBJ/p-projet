import pdfplumber
from PIL import Image
import pytesseract

def is_pdf_scanned(pdf_path):
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            if page.extract_text():   
                return False         
    return True                

def extract_text_pdf(pdf_path):
    text = ""
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                # Utilisation de x_tolerance et y_tolerance pour mieux gérer les colonnes et tableaux
                content = page.extract_text(x_tolerance=3, y_tolerance=3)
                if content:
                    text += content + "\n"
                
                # Heuristique : si la page contient très peu de texte mais semble avoir du contenu, 
                # on pourrait tenter un OCR partiel, mais ici on va simplifier :
                # si le texte cumulé est trop court, on basculera sur OCR complet dans ai_extractor.
    except Exception as e:
        print(f"Erreur pdfplumber: {e}")
    return text

def extract_text_ocr(pdf_path):
    from pdf2image import convert_from_path
    import pytesseract
    text = ""
    try:
        # Résolution plus élevée pour une meilleure précision OCR
        pages = convert_from_path(pdf_path, dpi=300)
        for page in pages:
            text += pytesseract.image_to_string(page, lang='fra') + "\n"
    except Exception as e:
        print(f"Erreur OCR: {e}")
    return text
