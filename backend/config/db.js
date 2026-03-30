const { Sequelize } = require('sequelize');  // orm
//insatnce
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    dialect: 'mysql',
    logging: false, 
  }
);

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('MySQL Connecté');
  } catch (error) {
    console.error(`Erreur de connexion MySQL : ${error.message}`);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
