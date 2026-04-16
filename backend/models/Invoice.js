const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Invoice = sequelize.define('Invoice', {
  dolibarrId: {
    type: DataTypes.STRING(191),
    unique: true,
    allowNull: false
  },
  ref: {
    type: DataTypes.STRING,
    allowNull: false
  },
  date: {
    type: DataTypes.INTEGER, // Store as timestamp seconds
    allowNull: true
  },
  date_lim_reglement: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  total_ht: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  total_ttc: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  total_tva: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  status: {
    type: DataTypes.STRING,
    allowNull: true
  },
  paye: {
    type: DataTypes.STRING,
    allowNull: true
  },
  remaintopay: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  client_id: {
    type: DataTypes.STRING,
    allowNull: true
  },
  client_name: {
    type: DataTypes.STRING,
    allowNull: true
  },
  client_code: {
    type: DataTypes.STRING,
    allowNull: true
  },
  lines: {
    type: DataTypes.JSON,
    allowNull: true
  }
}, {
  timestamps: true
});

module.exports = Invoice;
