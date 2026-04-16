const express = require('express');
const router = express.Router();
const { MonthlyData } = require('../models');

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toBoolean = (value) => value === true || value === 'true' || value === 1 || value === '1';

const buildPayload = (body) => ({
  employeeId: Number(body.employeeId),
  month: body.month,
  tjm: toNumber(body.tjm),
  daysWorked: toNumber(body.daysWorked),
  invoiceAmount: toNumber(body.invoiceAmount),
  invoicePaid: toBoolean(body.invoicePaid),
  salaireBrut: toNumber(body.salaireBrut),
  salaireNetApresPAS: toNumber(body.salaireNetApresPAS),
  salaireNetAvantPAS: toNumber(body.salaireNetAvantPAS),
  salaireNetHorsRepas: toNumber(body.salaireNetHorsRepas),
  fraisRepas: toNumber(body.fraisRepas),
  fraisKilometriques: toNumber(body.fraisKilometriques),
  autresFrais: toNumber(body.autresFrais),
  chargesPatronales: toNumber(body.chargesPatronales),
  chargesSalariales: toNumber(body.chargesSalariales),
  totalPercu: toNumber(body.totalPercu),
  totalFrais: toNumber(body.totalFrais),
  totalCharges: toNumber(body.totalCharges),
  coutTotal: toNumber(body.coutTotal),
  rentabilite: toNumber(body.rentabilite),
  pourcentageRentabilite: toNumber(body.pourcentageRentabilite),
  extra: toNumber(body.extra),
  projectId: body.projectId ? Number(body.projectId) : null
});

router.get('/', async (req, res) => {
  try {
    const where = {};

    if (req.query.employeeId) {
      where.employeeId = Number(req.query.employeeId);
    }

    const entries = await MonthlyData.findAll({
      where,
      order: [['month', 'DESC'], ['createdAt', 'DESC']]
    });

    res.json(entries);
  } catch (err) {
    console.error('Erreur GET /api/monthly-data:', err);
    res.status(500).json({ message: err.message });
  }
});

router.get('/employee/:employeeId', async (req, res) => {
  try {
    const entries = await MonthlyData.findAll({
      where: { employeeId: Number(req.params.employeeId) },
      order: [['month', 'DESC'], ['createdAt', 'DESC']]
    });

    res.json(entries);
  } catch (err) {
    console.error('Erreur GET /api/monthly-data/employee/:employeeId:', err);
    res.status(500).json({ message: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    if (!req.body.employeeId || !req.body.month) {
      return res.status(400).json({ message: 'employeeId et month sont obligatoires.' });
    }

    const payload = buildPayload(req.body);

    if (!Number.isInteger(payload.employeeId) || payload.employeeId <= 0) {
      return res.status(400).json({ message: 'employeeId invalide.' });
    }

    const [entry, created] = await MonthlyData.findOrCreate({
      where: {
        employeeId: payload.employeeId,
        projectId: payload.projectId,
        month: payload.month
      },
      defaults: payload
    });

    if (!created) {
      await entry.update(payload);
    }

    const savedEntry = await MonthlyData.findByPk(entry.id);

    res.status(created ? 201 : 200).json(savedEntry);
  } catch (err) {
    console.error('Erreur POST /api/monthly-data:', err);
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
