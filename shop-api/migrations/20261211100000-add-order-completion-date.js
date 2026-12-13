'use strict';

module.exports = {
  async up(query, DataTypes) {
    await query.sequelize.transaction(async (transaction) => {
      await query.addColumn('Orders', 'completedAt', { type: DataTypes.DATE, allowNull: true }, { transaction });
      await query.sequelize.query(`
        UPDATE "Orders" SET "completedAt" = "updatedAt" WHERE "status" = 'completed'
      `, { transaction });
    });
  },

  async down(query) {
    await query.removeColumn('Orders', 'completedAt');
  }
};
