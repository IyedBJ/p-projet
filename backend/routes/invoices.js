const express = require('express');
const router = express.Router();

const { Invoice } = require('../models');

router.get('/', async (req, res) => {
  try {
    const invoices = await Invoice.findAll({
      order: [['date', 'DESC']]
    });
    
    const mappedInvoices = invoices.map(inv => {
      const plain = inv.get({ plain: true });
      return {
        ...plain,
        id: plain.dolibarrId 
      };
    });

    res.json(mappedInvoices);
  } catch (err) {
    console.error(`Database Error Invoices:`, err.message);
    res.status(500).json({ 
      message: "Erreur lors de la récupération des factures depuis la base locale",
      error: err.message
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const inv = await Invoice.findOne({
      where: { dolibarrId: String(id) }
    });

    if (!inv) {
      return res.status(404).json({ message: "Facture non trouvée en local" });
    }

    const plain = inv.get({ plain: true });
    res.json({
      ...plain,
      id: plain.dolibarrId
    });
  } catch (err) {
    console.error(`Database Error Invoice Details:`, err.message);
    res.status(500).json({ 
      message: "Erreur lors de la récupération des détails de la facture",
      error: err.message
    });
  }
});

module.exports = router;
