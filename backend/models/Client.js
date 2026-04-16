const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Client = sequelize.define('Client', {
  dolibarrId: {
    type: DataTypes.STRING(191),
    unique: true,
    allowNull: true   
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false   //obligatoire
  },
  email: {
    type: DataTypes.STRING,
    allowNull: true
  },
  code_client: {
    type: DataTypes.STRING,
    allowNull: true
  },
  projects: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  ca: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  latent: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  status: {
    type: DataTypes.ENUM('Payé', 'En attente', 'En retard'),
    defaultValue: 'En attente'
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  zip: {
    type: DataTypes.STRING,
    allowNull: true
  },
  town: {
    type: DataTypes.STRING,
    allowNull: true
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true
  },
  url: {
    type: DataTypes.STRING,
    allowNull: true
  },
  country_code: {
    type: DataTypes.STRING,
    allowNull: true
  },
  capital: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  siren: {
    type: DataTypes.STRING,
    allowNull: true
  },
  siret: {
    type: DataTypes.STRING,
    allowNull: true
  },
  ape: {
    type: DataTypes.STRING,
    allowNull: true
  },
  note_public: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  total_ca_ht: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  total_ca_ttc: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  outstanding_amount: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  invoice_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  last_invoice_ref: {
    type: DataTypes.STRING,
    allowNull: true
  },
  last_invoice_date: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  last_sync: {
    type: DataTypes.DATE,
    allowNull: true
  },
  bg: {
    type: DataTypes.STRING,
    defaultValue: "bg-blue-100"
  },
  logo: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  timestamps: true
});

module.exports = Client;
