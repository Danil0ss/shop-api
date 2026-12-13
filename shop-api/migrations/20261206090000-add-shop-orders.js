'use strict';

const reference = (type, model, onDelete = 'RESTRICT') => ({
  type,
  allowNull: false,
  references: { model, key: 'id' },
  onDelete,
  onUpdate: 'CASCADE'
});

module.exports = {
  async up(query, DataTypes) {
    await query.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      const timestamps = {
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      };
      const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false };

      await query.sequelize.query(
        'ALTER TABLE "Products" ALTER COLUMN "price" TYPE NUMERIC(10, 2) USING ROUND("price"::numeric, 2)',
        options
      );
      await query.addColumn('Products', 'deletedAt', { type: DataTypes.DATE }, options);
      await query.addColumn('Products', 'description', { type: DataTypes.TEXT, allowNull: false, defaultValue: '' }, options);
      await query.addColumn('Products', 'imageUrl', { type: DataTypes.STRING(2048), allowNull: false, defaultValue: '' }, options);

      await query.createTable('CartItems', {
        userId: { ...reference(DataTypes.INTEGER, 'Users', 'CASCADE'), primaryKey: true },
        productId: { ...reference(DataTypes.INTEGER, 'Products'), primaryKey: true },
        quantity: { type: DataTypes.INTEGER, allowNull: false }
      }, options);
      await query.createTable('Orders', {
        id,
        userId: reference(DataTypes.INTEGER, 'Users'),
        requestId: { type: DataTypes.UUID, allowNull: false },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'new' },
        customerName: { type: DataTypes.STRING, allowNull: false },
        phone: { type: DataTypes.STRING, allowNull: false },
        deliveryMethod: { type: DataTypes.STRING, allowNull: false },
        address: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
        deliveryFee: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
        total: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
        ...timestamps
      }, options);
      await query.addIndex('Orders', ['userId', 'requestId'], { unique: true, ...options });
      await query.addIndex('Orders', ['userId', 'id'], options);
      await query.createTable('OrderItems', {
        id,
        orderId: reference(DataTypes.INTEGER, 'Orders', 'CASCADE'),
        productId: reference(DataTypes.INTEGER, 'Products'),
        title: { type: DataTypes.STRING, allowNull: false },
        unitPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        quantity: { type: DataTypes.INTEGER, allowNull: false }
      }, options);
      await query.addIndex('OrderItems', ['orderId'], options);
      await query.sequelize.query(`
        ALTER TABLE "CartItems" ADD CONSTRAINT "cart_quantity_check" CHECK ("quantity" BETWEEN 1 AND 99);
        ALTER TABLE "OrderItems" ADD CONSTRAINT "order_quantity_check" CHECK ("quantity" BETWEEN 1 AND 99);
        ALTER TABLE "Orders" ADD CONSTRAINT "order_status_check"
          CHECK ("status" IN ('new', 'processing', 'completed', 'cancelled'));
        ALTER TABLE "Orders" ADD CONSTRAINT "order_delivery_check" CHECK ("deliveryMethod" IN ('pickup', 'delivery'));
      `, options);
    });
  },

  async down(query, DataTypes) {
    await query.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await query.dropTable('OrderItems', options);
      await query.dropTable('Orders', options);
      await query.dropTable('CartItems', options);
      await query.removeColumn('Products', 'imageUrl', options);
      await query.removeColumn('Products', 'description', options);
      await query.removeColumn('Products', 'deletedAt', options);
      await query.changeColumn('Products', 'price', { type: DataTypes.FLOAT }, options);
    });
  }
};
