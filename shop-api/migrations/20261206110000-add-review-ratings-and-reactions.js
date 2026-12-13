'use strict';

module.exports = {
  async up(query, DataTypes) {
    await query.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await query.addColumn('ProductComments', 'rating', { type: DataTypes.SMALLINT, allowNull: true }, options);
      await query.addColumn('ProductComments', 'parentId', {
        type: DataTypes.INTEGER, allowNull: true,
        references: { model: 'ProductComments', key: 'id' }, onDelete: 'CASCADE'
      }, options);
      await query.addConstraint('ProductComments', {
        name: 'review_rating_range', type: 'check', fields: ['rating'],
        where: { rating: { [DataTypes.Op.between]: [1, 5] } }, transaction
      });
      await query.sequelize.query(`
        ALTER TABLE "ProductComments" ADD CONSTRAINT "reply_cannot_rate"
          CHECK ("parentId" IS NULL OR "rating" IS NULL);
        CREATE UNIQUE INDEX "one_rated_review_per_product"
          ON "ProductComments" ("productId", "authorId") WHERE "rating" IS NOT NULL;
      `, options);
      await query.addIndex('ProductComments', ['parentId', 'id'], options);
      await query.createTable('ProductCommentLikes', {
        commentId: {
          type: DataTypes.INTEGER, primaryKey: true,
          references: { model: 'ProductComments', key: 'id' }, onDelete: 'CASCADE'
        },
        userId: {
          type: DataTypes.INTEGER, primaryKey: true,
          references: { model: 'Users', key: 'id' }, onDelete: 'CASCADE'
        }
      }, options);
    });
  },

  async down(query) {
    await query.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await query.dropTable('ProductCommentLikes', options);
      await query.removeConstraint('ProductComments', 'reply_cannot_rate', options);
      await query.removeConstraint('ProductComments', 'review_rating_range', options);
      await query.removeIndex('ProductComments', 'one_rated_review_per_product', options);
      await query.removeColumn('ProductComments', 'parentId', options);
      await query.removeColumn('ProductComments', 'rating', options);
    });
  }
};
