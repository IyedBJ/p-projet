const { spawn } = require("child_process");
const path = require("path");
const { MonthlyData } = require("../models");

exports.getForecast = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { months } = req.query;
    const history = await MonthlyData.findAll({
      where: { projectId },
      order: [['month', 'ASC']]
    });
    return runForecaster(history, res, months);
  } catch (error) {
    console.error("Forecast Controller Error:", error);
    res.status(500).json({ error: error.message });
  }
};

exports.getGlobalForecast = async (req, res) => {
  try {
    const { months } = req.query;
    const history = await MonthlyData.findAll({
      order: [['month', 'ASC']]
    });
    return runForecaster(history, res, months);
  } catch (error) {
    console.error("Global Forecast Controller Error:", error);
    res.status(500).json({ error: error.message });
  }
};

const runForecaster = (history, res, nMonths = 6) => {
    // Shared aggregation and execution logic
    const aggregated = history.reduce((acc, curr) => {
        const month = curr.month;
        if (!acc[month]) {
            acc[month] = { month, rentabilite: 0, coutTotal: 0, invoiceAmount: 0 };
        }
        acc[month].rentabilite += (curr.rentabilite || 0);
        acc[month].coutTotal += (curr.coutTotal || 0);
        acc[month].invoiceAmount += (curr.invoiceAmount || 0);
        return acc;
    }, {});

    const uniqueMonths = Object.values(aggregated).sort((a, b) => a.month.localeCompare(b.month));

    if (uniqueMonths.length < 2) {
      return res.json({
        predictions: [],
        alert: false,
        reason: "Données insuffisantes (minimum 2 mois distincts d'historique requis).",
        history: uniqueMonths
      });
    }

    const scriptPath = path.join(__dirname, "../../microservice-python/forecaster.py");
    const pythonPath = "C:\\Users\\user\\AppData\\Local\\Programs\\Python\\Python311\\python.exe";

    const pythonProcess = spawn(pythonPath, [scriptPath, JSON.stringify(uniqueMonths), nMonths.toString()]);

    let dataString = "";
    let errorString = "";

    pythonProcess.stdout.on("data", (data) => {
      dataString += data.toString();
    });

    pythonProcess.stderr.on("data", (err) => {
      errorString += err.toString();
    });

    pythonProcess.on("close", (code) => {
      if (code !== 0) {
        console.error(`[Forecast] Python Error: ${errorString}`);
        return res.status(500).json({ error: "Prediction script failed", details: errorString });
      }
      try {
        const result = JSON.parse(dataString);
        // Include historical data for context in frontend
        res.json({ ...result, history: uniqueMonths });
      } catch (err) {
        res.status(500).json({ error: "Failed to parse prediction result", raw: dataString });
      }
    });
};
