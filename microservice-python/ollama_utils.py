import requests
import json
import re
import time

def extract_fallback(text):
    """Extraction de secours basée sur des regex si Ollama est indisponible."""
    result = {
        "salaire_brut": 0.0,
        "total_cotisations_salariales": 0.0,
        "total_charges_patronales": 0.0,
        "repas_restaurant": 0.0,
        "net_avant_impot": 0.0,
        "net_paye": 0.0
    }
    
    def find_amount(keywords, content):
        for kw in keywords:
            pattern = rf"{kw}.*?(\d[\d\s\.]*[,\.]\d{{2}})"
            match = re.search(pattern, content, re.IGNORECASE)
            if match:
                val = match.group(1).replace(' ', '').replace(',', '.')
                try:
                    return float(val)
                except:
                    continue
        return 0.0

    result["salaire_brut"] = find_amount(["SALAIRE BRUT", "TOTAL BRUT"], text)
    result["net_paye"] = find_amount(["NET A PAYER", "NET VERSE", "NET A VERSER"], text)
    result["net_avant_impot"] = find_amount(["NET AVANT IMPOT", "NET FISCAL"], text)
    

    def find_all_repas_sum(keywords, content):
        total = 0.0
        found_lines = set()
        lines = content.split('\n')
        for i, line in enumerate(lines):
            for kw in keywords:
                if kw.upper() in line.upper() and i not in found_lines:
                    amounts = re.findall(r"(\d[\d\s\.]*[,\.]\d{2})", line)
                    if amounts:
                        val = amounts[-1].replace(' ', '').replace(',', '.')
                        try:
                            total += float(val)
                            found_lines.add(i)
                            break
                        except:
                            continue
        return total

    result["repas_restaurant"] = find_all_repas_sum(["TITRES RESTAURANT", "PANIER", "REPAS"], text)
    
    return result

def extract_employee_fallback(text):
    """
    Extraction de secours pour le profil salarié (Nom, Adresse, SSN).
    Utilise des regex indépendantes pour gérer les PDFs à 2 colonnes.
    """
    result = {
        "name": "",
        "address": "",
        "ssn": ""
    }
    
    # 1. Extraction SSN (ex: N° SS : 191109935074467 ou avec espaces)
    ssn_match = re.search(r"(?:N°\s*SS|Sécurité\s*Sociale)\s*[:\.]?\s*((?:\d[\s]*){13,15})", text, re.IGNORECASE)
    if ssn_match:
        result["ssn"] = re.sub(r'\s', '', ssn_match.group(1))
    
    # 2. Extraction Nom - cherché PARTOUT dans le texte
    # On cherche Monsieur/Madame suivi de 1 à 3 mots (le nom), puis on s'arrête
    # Le nom ne doit pas dépasser 3 mots (prénom + nom généralement)
    name_patterns = [
        # Priorité 1: Monsieur/Madame suivi de MAJUSCULES (format classique fiche de paie)
        r"(Monsieur|M\.|Madame|Mme|Mlle|MLLE)\s+([A-ZÀ-Ÿ][a-zà-ÿA-ZÀ-Ÿ]+(?:\s+[A-ZÀ-Ÿ][a-zà-ÿA-ZÀ-Ÿ]+){0,2})",
        # Priorité 2: Monsieur/Madame avec tout caractère après
        r"(Monsieur|M\.|Madame|Mme|Mlle|MLLE)\s+([^\d\n:]{3,50})",
    ]
    
    for pattern in name_patterns:
        name_match = re.search(pattern, text, re.IGNORECASE)
        if name_match:
            civ = name_match.group(1)
            name_raw = name_match.group(2).strip()
            # Couper au premier mot-clé RH
            name_clean = re.split(
                r"(?i)\b(Matricule|Emploi|N°|Date|Niv|Coef|Qualif|Entr[eé]e|Naissance|Service|Position|Statut|Convention)\b",
                name_raw
            )[0].strip()
            # Limiter à 4 mots max (civilité + 3 mots de nom)
            name_words = name_clean.split()
            if len(name_words) > 3:
                name_words = name_words[:3]
            result["name"] = ' '.join(name_words)
            break
    
    # 3. Extraction Adresse - on cherche TOUTES les lignes qui contiennent "RUE", "AVENUE", "BD", etc.
    # On prend la DERNIÈRE occurrence trouvée (l'adresse salarié est souvent après l'adresse employeur)
    # Utilisation de \b pour éviter de matcher "Rueil" avec "RUE"
    street_keywords = r"\b(?:RUE|AVENUE|AVE|BOULEVARD|ALLÉE|ALLEE|IMPASSE|CHEMIN|PLACE|SQUARE|VOIE|BD|AV|CHE|ALL)\b"
    all_lines = text.split('\n')
    
    street_line = ""
    street_line_idx = -1
    
    for i, line in enumerate(all_lines):
        line_s = line.strip()
        if re.search(street_keywords, line_s, re.IGNORECASE):
            # Garder la dernière occurrence (adresse salarié, pas employeur)
            street_line = line_s
            street_line_idx = i
    
    if street_line:
        # Nettoyage des labels parasites courants
        labels_to_clean = r'^(?:Emploi|Matricule|N[\s\xB0]+SS|Convention|Qualif|Entr\w+|Consultant[^\s]*|Poste|Niveau|Coef|Position|Statut|Service|Affectation|Etabl\w+)\s*[:\.\-]?\s*'
        street_line = re.sub(labels_to_clean, '', street_line, flags=re.IGNORECASE).strip()
        
        city_zip = ""
        # Chercher le code postal (5 chiffres)
        # On définit un pattern plus strict pour le code postal + ville (ex: 75000 PARIS)
        zip_city_pattern = r"\b(\d{5}\s+[A-ZÀ-Ÿ]{2,}[A-ZÀ-Ÿa-zà-ÿ\s\-]*)"
        
        # 1. Vérifier si le CP est sur la même ligne
        zip_inline = re.search(zip_city_pattern, street_line)
        if zip_inline:
            city_zip = zip_inline.group(1).strip()
            street_line = street_line[:zip_inline.start()].strip()
        else:
            # 2. Chercher dans les lignes SUIVANTES d'abord (ordre logique)
            for offset in [1, 2, 3, -1, -2]:  # Suivantes puis précédentes
                idx = street_line_idx + offset
                if 0 <= idx < len(all_lines):
                    next_line_s = all_lines[idx].strip()
                    next_line_clean = re.sub(labels_to_clean, '', next_line_s, flags=re.IGNORECASE).strip()
                    zip_match = re.search(zip_city_pattern, next_line_clean)
                    if zip_match:
                        city_zip = zip_match.group(1).strip()
                        break
        
        if city_zip:
            result["address"] = f"{street_line}, {city_zip}"
        else:
            result["address"] = street_line

    return result

def extract_employee_ollama(text):
    text_snippet = text[:6000] if len(text) > 6000 else text
    
    # Prompt plus direct et explicite
    prompt = f"""
      Tu es un expert en extraction de données de bulletins de paie français.
      Extrais UNIQUEMENT les informations du SALARIÉ.
      
      ### TEXTE DU PDF :
      {text_snippet}
      
      ### RÈGLES CRITIQUES :
      1. IDENTIFIE LE SALARIÉ : Ne confonds pas avec l'Employeur (ex: ELZEI CONSULTING).
      2. NOM DU SALARIÉ : Il se trouve EXCLUSIVEMENT après "Monsieur", "Madame", "Mlle" ou "M.". 
         - Si tu vois "Monsieur XXXXX", retourne "XXXXX".
         - N'invente PAS de nom (pas de "Zakaria" si seul "XXXXX" est écrit après Monsieur).
      3. ADRESSE DU SALARIÉ : Elle est située verticalement sous le nom du salarié. 
         - Ne prends PAS l'adresse de l'employeur (ex: 5 Pl de la Pyramide).
         - L'adresse du salarié est souvent près du numéro de Sécurité Sociale.
      4. ATTENTION AUX COLONNES : Le texte peut être entremêlé (ex: "Emploi : ... 92500 VILLE"). Ignore les labels de gauche.
      5. Retourne UNIQUEMENT le JSON final.
    """
    
    result = {"name": "", "address": "", "ssn": ""}
    
    def clean_civility(name):
        # Supprime Monsieur, Madame, M., Mme, etc. au début du nom
        return re.sub(r'^(Monsieur|Madame|M\.|Mme|Mlle|MLLE|MR|Mr)\s+', '', name, flags=re.IGNORECASE).strip()
    
    try:
        response = requests.post(
            "http://127.0.0.1:11434/api/generate",
            json={
                "model": "llama3.2", 
                "prompt": prompt, 
                "stream": False,
                "format": "json",
                "options": {
                    "temperature": 0
                }
            },
            timeout=60
        )
        response.raise_for_status()
        data = response.json()
        response_text = data.get("response", "").strip()
        
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            ollama_result = json.loads(json_match.group(0))
        else:
            ollama_result = json.loads(response_text)
            
        result["name"] = clean_civility(ollama_result.get("name", "").strip())
        result["address"] = ollama_result.get("address", "").strip()
        result["ssn"] = ollama_result.get("ssn", "").strip()
        result["_source"] = "ollama_profile"
        
    except Exception as e:
        result["_error"] = str(e)
        result["_source"] = "fallback_error"

    # STRATÉGIE DE FUSION : Si Ollama a échoué à trouver certains champs ou s'ils semblent invalides
    # On considère un SSN comme invalide s'il ne fait pas 13 ou 15 chiffres
    ssn_val = re.sub(r'\s', '', result.get("ssn", ""))
    is_ssn_valid = len(ssn_val) in [13, 15] and ssn_val.isdigit()
    
    if not result.get("name") or not is_ssn_valid or not result.get("address"):
        fallback = extract_employee_fallback(text)
        
        if not result.get("name") and fallback.get("name"):
            result["name"] = clean_civility(fallback["name"])
            result["_source"] += "_plus_regex_name"
            
        if not is_ssn_valid and fallback.get("ssn"):
            result["ssn"] = fallback["ssn"]
            result["_source"] += "_plus_regex_ssn"
            
        if not result.get("address") and fallback.get("address"):
            result["address"] = fallback["address"]
            result["_source"] += "_plus_regex_address"
            
    else:
        # Même si Ollama a trouvé le nom, on s'assure qu'il est propre (au cas où le prompt n'a pas suffi)
        result["name"] = clean_civility(result["name"])

    return result

def extract_ollama(text):
    text_snippet = text[:6000] if len(text) > 6000 else text
    
    prompt = f"""
      Tu es un extracteur de données OCR spécialisé dans les bulletins de paie français. 
      Extrais les montants financiers précis et retourne-les au format JSON plat.

      ### Données à extraire :
      - **salaire_brut** : Montant brut total
      - **total_cotisations_salariales** : Somme des cotisations payées par le salarié
      - **total_charges_patronales** : Montant total cotisations employeur
      - **repas_restaurant** : Montant titres-restaurant ou repas (Prendre la valeur de la colonne "Net" ou "A payer", PAS la base)
      - **net_avant_impot** : Net à payer avant impôt sur le revenu
      - **net_paye** : Net versé final (Net à payer)

      ### Règles :
      1. Retourne EXCLUSIVEMENT un JSON valide.
      2. Utilise le point (.) comme séparateur décimal (ex: 1234.56).
      3. Si une donnée est manquante, mets 0.0.

      Texte du PDF:
      {text_snippet}
    """
    
    max_retries = 2
    retry_delay = 1
    
    for attempt in range(max_retries + 1):
        try:
            response = requests.post(
                "http://127.0.0.1:11434/api/generate",
                json={
                    "model": "llama3.2", 
                    "prompt": prompt, 
                    "stream": False,
                    "format": "json",
                    "options": {
                        "temperature": 0
                    }
                },
                timeout=90
            )
            response.raise_for_status()
            data = response.json()
            response_text = data.get("response", "").strip()

            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            if json_match:
                clean_json = json_match.group(0)
                result = json.loads(clean_json)
            else:
                result = json.loads(response_text)

            expected_keys = [
                "salaire_brut", "total_cotisations_salariales", "total_charges_patronales",
                "repas_restaurant", "net_avant_impot", "net_paye"
            ]
            
            final_result = {"_source": "ollama"}
            for key in expected_keys:
                val = result.get(key, 0.0)
                if isinstance(val, (int, float)):
                    final_result[key] = float(val)
                elif isinstance(val, str):
                    s = re.sub(r'[^\d,\.\-]', '', val).replace(',', '.')
                    try:
                        final_result[key] = float(s)
                    except:
                        final_result[key] = 0.0
                else:
                    final_result[key] = 0.0

            return final_result
            
        except (requests.exceptions.ConnectionError, requests.exceptions.Timeout) as e:
            if attempt < max_retries:
                time.sleep(retry_delay)
                continue
            fallback_data = extract_fallback(text)
            fallback_data["_source"] = "fallback_regex"
            fallback_data["_warning"] = f"Ollama non joignable: {str(e)}"
            return fallback_data
        except Exception as e:
            fallback_data = extract_fallback(text)
            fallback_data["_source"] = "fallback_regex"
            fallback_data["_error"] = str(e)
            return fallback_data
