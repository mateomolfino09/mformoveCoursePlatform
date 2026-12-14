import mongoose from 'mongoose';

const userQuestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    questDefinitionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QuestDefinition',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'completed'],
      default: 'active',
    },
    progress: { type: Number, default: 0 },
    target: { type: Number, default: 1 },
    completedAt: { type: Date, default: null },
    /** Si ya se mostró el mensaje de Mateo al completar. */
    completionSeen: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userQuestSchema.index(
  { userId: 1, productId: 1, questDefinitionId: 1 },
  { unique: true }
);
userQuestSchema.index({ userId: 1, productId: 1, status: 1 });

const UserQuest =
  mongoose.models.UserQuest || mongoose.model('UserQuest', userQuestSchema);

export default UserQuest;
