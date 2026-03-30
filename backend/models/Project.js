const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Project = sequelize.define('Project', {
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  ref: {
    type: DataTypes.STRING,
    allowNull: true
  },
  employeeId: {
    type: DataTypes.INTEGER, // Sequelize uses Integer for IDs by default (Auto-increment)
    allowNull: true,
    references: {
      model: 'Employees',
      key: 'id'
    }
  },
  clientDolibarrId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  clientName: {
    type: DataTypes.STRING,
    allowNull: true
  },
  tjm: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  status: {
    type: DataTypes.ENUM('En cours', 'Terminé', 'En pause', 'Annulé'),
    defaultValue: 'En cours'
  },
  marge: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  remarque: {
    type: DataTypes.TEXT,
    allowNull: true
  }
});

module.exports = Project;
