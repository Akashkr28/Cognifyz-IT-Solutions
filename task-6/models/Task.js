const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required.'], trim: true, minlength: [3, 'Title must be 3–100 characters.'], maxlength: [100, 'Title must be 3–100 characters.'] },
    description: { type: String, trim: true, maxlength: [500, 'Description must be at most 500 characters.'], default: '' },
    status: { type: String, enum: { values: ['todo', 'in-progress', 'done'], message: 'Invalid status.' }, default: 'todo' },
    priority: { type: String, enum: { values: ['low', 'medium', 'high'], message: 'Invalid priority.' }, default: 'medium' },
    priorityRank: { type: Number, select: false }, // lets us sort high > medium > low
    dueDate: { type: String, match: [/^\d{4}-\d{2}-\d{2}$/, 'dueDate must be YYYY-MM-DD.'], default: null },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

const RANK = { low: 1, medium: 2, high: 3 };
taskSchema.pre('save', function setRank(next) {
  this.priorityRank = RANK[this.priority];
  next();
});
taskSchema.pre('findOneAndUpdate', function setRankOnUpdate(next) {
  const update = this.getUpdate();
  const priority = update.priority ?? update.$set?.priority;
  if (priority) this.set({ priorityRank: RANK[priority] });
  next();
});

taskSchema.index({ title: 'text', description: 'text' });

taskSchema.set('toJSON', {
  transform(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.priorityRank;
    return ret;
  },
});

module.exports = mongoose.model('Task', taskSchema);
