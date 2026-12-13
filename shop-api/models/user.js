module.exports = (sequelize, DataTypes) => sequelize.define('User', {
  email: { type: DataTypes.STRING, allowNull: false, unique: true, validate: { isEmail: true } },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: {
    type: DataTypes.STRING, allowNull: false, defaultValue: 'user',
    validate: { isIn: [['user', 'admin']] }
  },
  name: { type: DataTypes.STRING(100), allowNull: true }
}, { tableName: 'Users' });
