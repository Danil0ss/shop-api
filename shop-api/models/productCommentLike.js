module.exports = (sequelize, DataTypes) => sequelize.define('ProductCommentLike', {
  commentId: { type: DataTypes.INTEGER, primaryKey: true },
  userId: { type: DataTypes.INTEGER, primaryKey: true }
}, { tableName: 'ProductCommentLikes', timestamps: false });
