module.exports = (sequelize, DataTypes) => sequelize.define('Product', {
  title: { type: DataTypes.STRING, allowNull: false },
  price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  category: { type: DataTypes.STRING, defaultValue: 'Общее' },
  inStock: { type: DataTypes.BOOLEAN, defaultValue: true },
  stockQuantity: { type: DataTypes.INTEGER, defaultValue: 0 },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  imageUrl: { type: DataTypes.STRING(2048), allowNull: false, defaultValue: '' }
}, { tableName: 'Products', paranoid: true });
