'use strict';

module.exports = {
  async up(query, DataTypes) {
    await query.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await query.addColumn('Users', 'name', { type: DataTypes.STRING(100), allowNull: true }, options);
      await query.createTable('ProductComments', {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        productId: {
          type: DataTypes.INTEGER, allowNull: false,
          references: { model: 'Products', key: 'id' }, onDelete: 'CASCADE'
        },
        authorId: {
          type: DataTypes.INTEGER, allowNull: false,
          references: { model: 'Users', key: 'id' }, onDelete: 'RESTRICT'
        },
        text: { type: DataTypes.STRING(2000), allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false }
      }, options);
      await query.addIndex('ProductComments', ['productId', 'id'], options);
    });
  },

  async down(query) {
    await query.sequelize.transaction(async (transaction) => {
      await query.dropTable('ProductComments', { transaction });
      await query.removeColumn('Users', 'name', { transaction });
    });
  }
};
