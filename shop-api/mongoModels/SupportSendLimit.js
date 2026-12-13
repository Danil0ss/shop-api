const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  _id: { type: Number, required: true },
  nextAllowedAt: { type: Date, required: true }
}, { collection: 'support_send_limits', versionKey: false, bufferCommands: false });

schema.index({ nextAllowedAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('SupportSendLimit', schema);
