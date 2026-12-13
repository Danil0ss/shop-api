const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  customerId: { type: Number, required: true, immutable: true },
  authorId: { type: Number, required: true, immutable: true },
  text: { type: String, required: true, maxlength: 2000, immutable: true }
}, {
  collection: 'support_messages',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
  bufferCommands: false
});

schema.index({ customerId: 1, _id: -1 });

module.exports = mongoose.model('SupportMessage', schema);
