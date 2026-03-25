const express = require('express');
const router = express.Router();
const axios = require('axios');

const dolibarrRequest = async (endpoint, params = {}) => {
  const apiUrl = process.env.DOLIBARR_API_URL;
  const apiKey = process.env.DOLIBARR_API_KEY;
  
  return axios.get(`${apiUrl}${endpoint}`, {
    params: { ...params, api_key: apiKey },
    headers: { 'DOLIAPIKEY': apiKey, 'Accept': 'application/json' }
  });
};

const ensureArray = (data) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') return Object.values(data);
  return [];
};

// Simple in-memory cache
const cache = {
  data: null,
  timestamp: 0,
  ttl: 2 * 60 * 1000 // 2 minutes
};

router.get('/', async (req, res) => {
  try {
    const now = Date.now();
    if (cache.data && (now - cache.timestamp) < cache.ttl) {
      console.log("[Cache] Returning cached invoices");
      return res.json(cache.data);
    }

    const apiUrl = process.env.DOLIBARR_API_URL;

    console.log("[Dolibarr] Fetching data in parallel...");
    const [tpRes, invRes] = await Promise.all([
      dolibarrRequest('/thirdparties', { 
        limit: 5000,
        sortfield: 't.nom',
        sortorder: 'ASC'
      }).catch(err => {
        console.error("[Dolibarr] Error fetching thirdparties:", err.message);
        return { data: [] };
      }),
      dolibarrRequest('/invoices', { 
        limit: 5000,
        sortfield: 't.datec',
        sortorder: 'DESC'
      }).catch(err => {
        console.error("[Dolibarr] Error fetching invoices:", err.message);
        throw err; // Invoices are critical
      })
    ]);

    const dolibarrThirdparties = ensureArray(tpRes.data);
    const dolibarrInvoices = ensureArray(invRes.data);

    const thirdpartyMap = {};
    dolibarrThirdparties.forEach(tp => {
      thirdpartyMap[tp.id] = {
        name: tp.name,
        email: tp.email,
        code_client: tp.code_client
      };
    });

    const normalizeDate = (d) => {
      if (!d) return 0;
      if (typeof d === 'number') return d;
      const parsed = new Date(d);
      return !isNaN(parsed.getTime()) ? Math.floor(parsed.getTime() / 1000) : 0;
    };

    const mappedInvoices = dolibarrInvoices
      .filter(inv => {
        const s = String(inv.statut || inv.status || "");
        return s !== "0" && s !== "3"; // Exclude Draft (0) and Cancelled (3)
      })
      .map(inv => {
      const tp = thirdpartyMap[inv.socid] || {};
      const invDate = normalizeDate(inv.date || inv.date_creation || inv.datec);
      
      return {
        id: inv.id,
        ref: inv.ref,
        date: invDate,
        date_lim_reglement: normalizeDate(inv.date_lim_reglement || inv.date_deadline),
        total_ht: parseFloat(inv.total_ht || 0),
        total_ttc: parseFloat(inv.total_ttc || 0),
        total_tva: parseFloat(inv.total_tva || 0),
        status: inv.statut || inv.status,
        paye: inv.paye,
        remaintopay: parseFloat(inv.remaintopay !== undefined ? inv.remaintopay : (inv.resteapayer || 0)),
        client_id: inv.socid,
        client_name: tp.name || "Client inconnu",
        client_code: tp.code_client || "N/A"
      };
    });

    console.log(`[Dolibarr] Final Mapped Invoices count: ${mappedInvoices.length}`);
    cache.data = mappedInvoices;
    cache.timestamp = Date.now();
    res.json(mappedInvoices);
  } catch (err) {
    const status = err.response?.status || 500;
    const errorMessage = err.response?.data?.message || err.message;
    console.error(`Dolibarr API Error Invoices (${status}):`, errorMessage);
    
    res.status(status).json({ 
      message: "Erreur lors de la récupération des factures Dolibarr",
      error: errorMessage,
      isDolibarrError: true
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`[Dolibarr] Fetching invoice details for ID: ${id}`);
    
    const invRes = await dolibarrRequest(`/invoices/${id}`);
    const inv = invRes.data;


    
    res.json({
      id: inv.id,
      ref: inv.ref,
      date: inv.date,
      total_ht: parseFloat(inv.total_ht || 0),
      total_ttc: parseFloat(inv.total_ttc || 0),
      status: inv.statut || inv.status,
      paye: inv.paye,
      lines: inv.lines || []
    });
  } catch (err) {
    const status = err.response?.status || 500;
    const errorMessage = err.response?.data?.message || err.message;
    console.error(`Dolibarr API Error Invoice Details (${status}):`, errorMessage);
    res.status(status).json({ 
      message: "Erreur lors de la récupération des détails de la facture",
      error: errorMessage
    });
  }
});

module.exports = router;
