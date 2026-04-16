const express = require('express');
const router = express.Router();
const dolibarrApi = require('../config/axiosConfig');
const { Client, Invoice } = require('../models');

const ensureArray = (data) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') return Object.values(data);
  return [];
};

router.post('/', async (req, res) => {
  try {
    console.log("[Sync] Starting global Dolibarr sync...");

    const [clientsResponse, invoicesResponse] = await Promise.all([
      dolibarrApi.get('/thirdparties', {
        params: { limit: 10000, sortfield: 't.nom', sortorder: 'ASC' }
      }),
      dolibarrApi.get('/invoices', {
        params: { limit: 10000 }
      })
    ]);

    const dolibarrClients = ensureArray(clientsResponse.data);
    const dolibarrInvoices = ensureArray(invoicesResponse.data);

    const invoiceStats = {};
    const clientMap = {};
    dolibarrClients.forEach(c => {
        clientMap[String(c.id)] = c;
    });

    dolibarrInvoices.forEach(inv => {
      if (inv.statut === "0") return; 
      
      const sid = String(inv.socid);
      if (!invoiceStats[sid]) {
        invoiceStats[sid] = {
          total_ht: 0,
          total_ttc: 0,
          resteapayer: 0,
          count: 0,
          last_invoice_ref: inv.ref,
          last_invoice_date: inv.date
        };
      }
      invoiceStats[sid].total_ht += parseFloat(inv.total_ht || 0);
      invoiceStats[sid].total_ttc += parseFloat(inv.total_ttc || 0);
      const outstanding = inv.remaintopay !== undefined ? inv.remaintopay : (inv.resteapayer || 0);
      invoiceStats[sid].resteapayer += parseFloat(outstanding || 0);
      invoiceStats[sid].count += 1;
    });

    const normalizeDate = (d) => {
      if (!d) return 0;
      if (typeof d === 'number') return d;
      const parsed = new Date(d);
      return !isNaN(parsed.getTime()) ? Math.floor(parsed.getTime() / 1000) : 0;
    };

    console.log(`[Sync] Preparing clients data...`);
    const clientsToUpsert = dolibarrClients
      .filter(c => c.client === "1" || c.client === 1 || c.client === "3" || c.client === 3)
      .map(c => {
        const stats = invoiceStats[String(c.id)] || { total_ht: 0, total_ttc: 0, resteapayer: 0, count: 0 };
        return {
          dolibarrId: String(c.id),
          name: c.name,
          email: c.email || null,
          code_client: c.code_client || null,
          address: c.address || null,
          zip: c.zip || null,
          town: c.town || null,
          phone: c.phone || null,
          url: c.url || null,
          country_code: c.country_code || null,
          capital: c.capital ? parseFloat(c.capital) : null,
          siren: c.idprof1 || null,
          siret: c.idprof2 || null,
          ape: c.idprof3 || null,
          note_public: c.note_public || null,
          total_ca_ht: stats.total_ht,
          total_ca_ttc: stats.total_ttc,
          outstanding_amount: stats.resteapayer,
          invoice_count: stats.count,
          last_invoice_ref: stats.last_invoice_ref || null,
          last_invoice_date: normalizeDate(stats.last_invoice_date) || null,
          last_sync: new Date(),
          bg: "bg-blue-100",
          logo: c.logo || null
        };
      });

    if (clientsToUpsert.length > 0) {
      console.log(`[Sync] Upserting ${clientsToUpsert.length} clients...`);
      try {
        await Client.bulkCreate(clientsToUpsert, {
          updateOnDuplicate: [
            'name', 'email', 'code_client', 'address', 'zip', 'town', 'phone', 
            'url', 'country_code', 'capital', 'siren', 'siret', 'ape', 'note_public',
            'total_ca_ht', 'total_ca_ttc', 'outstanding_amount', 'invoice_count',
            'last_invoice_ref', 'last_invoice_date', 'last_sync', 'logo'
          ]
        });
        console.log(`[Sync] Clients upserted successfully.`);
      } catch (clientErr) {
        console.error("[Sync] Error in Client bulkCreate:", clientErr.message);
        throw new Error(`Erreur lors de la mise à jour des clients: ${clientErr.message}`);
      }
    }

    console.log(`[Sync] Preparing invoices data...`);
    const invoicesToUpsert = dolibarrInvoices
      .filter(inv => String(inv.statut || inv.status || "") !== "0")
      .map(inv => {
        const tp = clientMap[String(inv.socid)] || {};
        return {
          dolibarrId: String(inv.id),
          ref: inv.ref,
          date: normalizeDate(inv.date || inv.date_creation || inv.datec),
          date_lim_reglement: normalizeDate(inv.date_lim_reglement || inv.date_deadline),
          total_ht: parseFloat(inv.total_ht || 0),
          total_ttc: parseFloat(inv.total_ttc || 0),
          total_tva: parseFloat(inv.total_tva || 0),
          status: inv.statut || inv.status,
          paye: inv.paye,
          remaintopay: parseFloat(inv.remaintopay !== undefined ? inv.remaintopay : (inv.resteapayer || 0)),
          client_id: String(inv.socid),
          client_name: tp.name || inv.client_name || inv.socname || "Client Inconnu", 
          client_code: tp.code_client || inv.client_code || "",
          lines: Array.isArray(inv.lines) ? inv.lines : []
        };
      });

    if (invoicesToUpsert.length > 0) {
      console.log(`[Sync] Upserting ${invoicesToUpsert.length} invoices...`);
      try {
        await Invoice.bulkCreate(invoicesToUpsert, {
          updateOnDuplicate: [
            'ref', 'date', 'date_lim_reglement', 'total_ht', 'total_ttc', 
            'total_tva', 'status', 'paye', 'remaintopay', 'client_id', 
            'client_name', 'client_code', 'lines'
          ]
        });
        console.log(`[Sync] Invoices upserted successfully.`);
      } catch (invErr) {
        console.error("[Sync] Error in Invoice bulkCreate:", invErr.message);
        throw new Error(`Erreur lors de la mise à jour des factures: ${invErr.message}`);
      }
    }

    console.log("[Sync] Dolibarr sync completed successfully.");
    res.json({ message: "Synchronisation terminée avec succès" });

  } catch (err) {
    console.error("[Sync] Error during Dolibarr sync:", err.stack);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
