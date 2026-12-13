require('dotenv').config({ quiet: true });

const connection = {
  dialect: 'postgres',
  logging: false,
  seederStorage: 'sequelize'
};

module.exports = Object.fromEntries(['development', 'test', 'production'].map((environment) => [
  environment,
  process.env.DATABASE_URL
    ? { ...connection, use_env_variable: 'DATABASE_URL' }
    : {
        ...connection,
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_NAME || (environment === 'test' ? 'shop_db_test' : 'shop_db'),
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 5432)
      }
]));
