'use strict';

module.exports = {
  async up(query, DataTypes) {
    await query.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await query.createTable('EmailChallenges', {
        id: { type: DataTypes.UUID, primaryKey: true },
        email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
        purpose: { type: DataTypes.STRING(8), allowNull: false },
        name: { type: DataTypes.STRING(100), allowNull: true },
        passwordHash: { type: DataTypes.STRING, allowNull: true },
        userId: { type: DataTypes.INTEGER, allowNull: true, references: { model: 'Users', key: 'id' }, onDelete: 'CASCADE' },
        codeHash: { type: DataTypes.STRING(64), allowNull: false },
        attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        expiresAt: { type: DataTypes.DATE, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false }
      }, options);
      await query.addIndex('EmailChallenges', ['expiresAt'], options);
    });
  },

  async down(query) {
    await query.dropTable('EmailChallenges');
  }
};
