require('dotenv').config();
const databaseSsl = require('./databaseSsl');

const config = {
  use_env_variable: 'DATABASE_URL',
  dialect: 'postgres',
  dialectOptions: { ssl: databaseSsl() },
  logging: false,
};

module.exports = { development: config, test: config, production: config };
