const express = require('express');
const router = express.Router();
const dolibarrApi = require('../config/axiosConfig');
const { Client } = require('../models');

router.get('/', async (req, res) => {
  try {
    const clients = await Client.findAll({
      order: [['name', 'ASC']]
    });
    
    const mappedClients = clients.map(c => {
      const plain = c.get({ plain: true });
      return {
        ...plain,
        id: plain.dolibarrId, 
        avatar: plain.logo ? `http://localhost:7000/api/clients/logo/${plain.dolibarrId}/${plain.logo}` : null
      };
    });

    res.json(mappedClients);
  } catch (err) {
    console.error(`Database Error Clients:`, err.message);
    res.status(500).json({ 
      message: "Erreur lors de la récupération des clients depuis la base locale",
      error: err.message
    });
  }
});


router.get('/logo/:id/:filename', async (req, res) => {
  try {
    const { id, filename } = req.params;

    const filePath = `${id}/logos/${filename}`;

    console.log(`[LogoProxy] Fetching for Client ${id}: ${filePath}`);

    const response = await dolibarrApi.get('/documents/download', {
      params: {
        modulepart: 'societe',
        original_file: filePath
      },
      timeout: 10000
    });

    if (response.data && response.data.content) {
      console.log(`[LogoProxy] Received base64 for ${filename}`);
      const buffer = Buffer.from(response.data.content, 'base64');
      const contentType = response.data['content-type'] || 'image/png';
      res.set('Content-Type', contentType);
      res.send(buffer);
    } else {
      console.log(`[LogoProxy] Pipe stream for ${filename}`);
      res.set('Content-Type', response.headers['content-type'] || 'image/png');
      if (typeof response.data.pipe === 'function') {
        response.data.pipe(res);
      } else {
        res.send(response.data);
      }
    }
  } catch (err) {
    console.error(`[LogoProxy] Error ${req.params.filename}:`, err.response?.data?.error?.message || err.message);
    res.status(404).send('Logo not found');
  }
});

module.exports = router;
