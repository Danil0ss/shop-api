const mongoose = require('mongoose');


const reviewSchema = new mongoose.Schema({
  author: {
    type: String,
    required: [true, 'Имя автора отзыва обязательно'],
    trim: true
  },
  rating: {
    type: Number,
    required: [true, 'Оценка обязательна'],
    min: [1, 'Минимальная оценка — 1'],
    max: [5, 'Максимальная оценка — 5']
  },
  comment: {
    type: String,
    default: '',
    trim: true
  },
  likes: {
    type: Number,
    default: 0,
    min: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});


const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Название товара обязательно'],
      trim: true
    },
    price: {
      type: Number,
      required: [true, 'Цена обязательна'],
      min: [0.01, 'Цена должна быть положительным числом']
    },
    category: {
      type: String,
      default: 'Общее',
      trim: true
    },
    inStock: {
      type: Boolean,
      default: true
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    specs: {
      brand: { type: String, default: 'Не указан', trim: true },
      warrantyMonths: { type: Number, default: 12, min: 0 }
    },
    tags: {
      type: [String],
      default: []
    },
    reviews: {
      type: [reviewSchema],
      default: []
    }
  },
  {
    timestamps: true 
  }
);

const MongoProduct = mongoose.model('MongoProduct', productSchema);

module.exports = MongoProduct;