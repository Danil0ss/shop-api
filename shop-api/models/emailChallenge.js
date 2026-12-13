module.exports = (sequelize, DataTypes) => sequelize.define('EmailChallenge', {
  id: { type: DataTypes.UUID, primaryKey: true },
  email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
  purpose: { type: DataTypes.STRING(8), allowNull: false },
  name: { type: DataTypes.STRING(100), allowNull: true },
  passwordHash: { type: DataTypes.STRING, allowNull: true },
  userId: { type: DataTypes.INTEGER, allowNull: true },
  codeHash: { type: DataTypes.STRING(64), allowNull: false },
  attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  expiresAt: { type: DataTypes.DATE, allowNull: false }
}, { tableName: 'EmailChallenges', updatedAt: false });
