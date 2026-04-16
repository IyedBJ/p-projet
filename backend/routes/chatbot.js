const express = require("express");
const router = express.Router();
const Groq = require("groq-sdk");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { Project, Employee, MonthlyData } = require("../models");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".webm";
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`);
  },
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 } 
});

const SYSTEM_PROMPT = `Tu es un assistant IA intégré dans l'application de gestion de rentabilité d'Elzei, une entreprise de services informatiques (ESN).

Contexte de l'application :
- L'application s'appelle "Elzei Rentabilité" et est développée dans le cadre d'un Projet de Fin d'Études (PFE).
- Elle permet au management d'Elzei de suivre la rentabilité des projets, des salariés et des clients.

Modules fonctionnels :
1. Tableau de bord : Vue globale des indicateurs de performance (KPIs), marge brute, chiffre d'affaires.
2. Gestion des Salariés : Saisie de données salariales mensuelles (salaire net, frais repas, frais kilométriques, primes).
3. Gestion des Projets : Suivi de l'état, du budget, des délais et de la rentabilité de chaque projet (depuis Dolibarr).
4. Gestion des Clients : Visualisation des clients importés depuis Dolibarr ERP.
5. Facturation : Suivi des factures émises et de leur état de paiement.
6. Historique : Consultation de l'historique de toutes les saisies mensuelles.
7. Intelligence Prédictive (Prévision IA) : Analyses stratégiques, projections financières à 6 mois.
8. Paramètres : Gestion des rôles utilisateurs.

Stack technique : React.js, Node.js/Express, MySQL/Sequelize, Dolibarr ERP, Active Directory LDAP, JWT.

À propos d'Elzei : Société de conseil et d'ingénierie informatique qui gère des projets pour divers clients avec des équipes d'ingénieurs et de consultants.

Instructions importantes :
- Réponds dans la langue utilisée par l'utilisateur (Français, Anglais ou Arabe).
- Sois concis, précis et professionnel.
- Utilise des listes markdown quand c'est utile.
- Tu es spécialisé sur ce projet et cette société uniquement.`;

router.post("/", async (req, res) => {
  const { message, history } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Message requis." });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey || apiKey === "undefined" || !apiKey.trim()) {
      console.error("ERREUR: GROQ_API_KEY manquante ou non configurée dans .env");
      return res.status(500).json({ error: "Clé API Groq manquante dans le fichier .env du backend." });
    }

    const groq = new Groq({ apiKey });

    let dataContext = "\n\nDONNÉES ACTUELLES DE L'APPLICATION :\n";
    try {
      const [projects, allMonthlyData, employeeCount] = await Promise.all([
        Project.findAll({
          include: [{ model: Employee, as: 'employee', attributes: ['name'] }]
        }),
        MonthlyData.findAll(),
        Employee.count()
      ]);
      
      const totalRevenue = allMonthlyData.reduce((acc, d) => acc + (d.invoiceAmount || 0), 0);
      const totalMargin = allMonthlyData.reduce((acc, d) => acc + (d.rentabilite || 0), 0);

      dataContext += `SYSTÈME : ${employeeCount} salariés travaillent actuellement sur ${projects.length} projets.\n`;
      dataContext += `FINANCES GLOBALES : Chiffre d'Affaires Total = ${totalRevenue.toLocaleString()}€, Marge Totale = ${totalMargin.toLocaleString()}€.\n\n`;

      dataContext += "PROJETS :\n";
      projects.forEach(p => {
        dataContext += `- ${p.title} (${p.clientName}) : Statut=${p.status}, Marge=${p.marge}€, Responsable=${p.employee ? p.employee.name : 'N/A'}\n`;
      });

      const topProjects = [...projects].sort((a,b) => b.marge - a.marge).slice(0, 3);
      dataContext += "\nTOP 3 PROJETS LES PLUS RENTABLES :\n";
      topProjects.forEach(p => {
        dataContext += `- ${p.title} : ${p.marge}€\n`;
      });

      const recentData = await MonthlyData.findAll({
        limit: 5,
        order: [['month', 'DESC']],
        include: [{ model: Employee, as: 'employee', attributes: ['name'] }, { model: Project, as: 'project', attributes: ['title'] }]
      });

      if (recentData.length > 0) {
        dataContext += "\nDERNIÈRES PERFORMANCES MENSUELLES :\n";
        recentData.forEach(d => {
          dataContext += `- ${d.month} | ${d.employee ? d.employee.name : 'N/A'} sur ${d.project ? d.project.title : 'Divers'} : Rentabilité=${d.rentabilite}€\n`;
        });
      }
    } catch (err) {
      console.error("Erreur lors de l'enrichissement du contexte IA:", err);
      dataContext += "\n(Données en temps réel indisponibles)";
    }

    const messages = [
      { role: "system", content: SYSTEM_PROMPT + dataContext },
      ...(history || []).map((msg) => ({
        role: msg.role === "assistant" ? "assistant" : "user",
        content: msg.text,
      })),
      { role: "user", content: message },
    ];

    const chatCompletion = await groq.chat.completions.create({
      messages: messages,
      model: "llama-3.3-70b-versatile",
      temperature: 0.7,
      max_tokens: 1024,
      top_p: 1,
      stream: false,
    });

    const response = chatCompletion.choices[0]?.message?.content || "Désolé, je n'ai pas pu générer de réponse.";

    res.json({ reply: response });
  } catch (error) {
    console.error("Groq API Error:", error);
    res.status(500).json({ error: `Erreur IA (Groq) : ${error.message}` });
  }
});

router.post("/transcribe", upload.single("file"), async (req, res) => {
  if (!req.file) {
    console.error("Transcription: Aucun fichier reçu.");
    return res.status(400).json({ error: "Fichier audio manquant." });
  }

  // Check file size (sometimes browser sends almost empty chunks)
  if (req.file.size < 100) {
    console.warn("Transcription: Fichier trop petit (", req.file.size, "bytes).");
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "Audio trop court ou vide. Parlez un peu plus longtemps." });
  }

  console.log("Transcription: Fichier reçu:", req.file.path, "Size:", req.file.size);

  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("GROQ_API_KEY non configurée.");

    const groq = new Groq({ apiKey });

    // Whisper v3 via Groq
    const transcription = await groq.audio.transcriptions.create({
      file: fs.createReadStream(req.file.path),
      model: "whisper-large-v3",
      response_format: "json",
    });

    console.log("Transcription: Succès pour", req.file.path, "Texte reconu:", transcription.text);

    // Nettoyage
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    res.json({ text: transcription.text });
  } catch (error) {
    console.error("Transcription Error (Detailed):", error);
    
    // Nettoyage en cas d'erreur
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    // Return more details to frontend
    const errorMessage = error.response?.data?.error?.message || error.message;
    res.status(500).json({ 
      error: `Erreur de transcription : ${errorMessage}`,
      code: error.status || 500
    });
  }
});

module.exports = router;
