module.exports = (sequelize, DataTypes) => {
  const CartItem = sequelize.define('CartItem', {
    userId: { type: DataTypes.INTEGER, primaryKey: true },
    productId: { type: DataTypes.INTEGER, primaryKey: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false }
  }, { tableName: 'CartItems', timestamps: false });

  CartItem.associate = ({ Product }) => CartItem.belongsTo(Product, { as: 'product', foreignKey: 'productId' });
  return CartItem;
};
