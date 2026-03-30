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
  avatar: {
    type: DataTypes.STRING,
    allowNull: true
  },
  bg: {
    type: DataTypes.STRING,
    defaultValue: "bg-blue-100"
  }
}, {
  timestamps: true
});

module.exports = Client;
