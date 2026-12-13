module.exports = (sequelize, DataTypes) => {
  const Order = sequelize.define('Order', {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    requestId: { type: DataTypes.UUID, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'new' },
    completedAt: { type: DataTypes.DATE, allowNull: true },
    customerName: { type: DataTypes.STRING, allowNull: false },
    phone: { type: DataTypes.STRING, allowNull: false },
    deliveryMethod: { type: DataTypes.STRING, allowNull: false },
    address: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    deliveryFee: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
    total: { type: DataTypes.DECIMAL(15, 2), allowNull: false }
  }, { tableName: 'Orders' });

  Order.associate = ({ OrderItem, User }) => {
    Order.hasMany(OrderItem, { as: 'items', foreignKey: 'orderId' });
    Order.belongsTo(User, { as: 'customer', foreignKey: 'userId' });
  };
  return Order;
};
