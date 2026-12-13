module.exports = (sequelize, DataTypes) => {
  const Comment = sequelize.define('ProductComment', {
    productId: { type: DataTypes.INTEGER, allowNull: false },
    authorId: { type: DataTypes.INTEGER, allowNull: false },
    text: { type: DataTypes.STRING(2000), allowNull: false },
    rating: { type: DataTypes.SMALLINT, allowNull: true },
    parentId: { type: DataTypes.INTEGER, allowNull: true }
  }, { tableName: 'ProductComments', updatedAt: false });

  Comment.associate = ({ User }) => Comment.belongsTo(User, { as: 'author', foreignKey: 'authorId' });
  return Comment;
};
