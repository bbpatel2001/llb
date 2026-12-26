import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IStagedCaseLaw extends Document {
  feedId?: Types.ObjectId;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt?: Date;
  summary: string;
  category: 'case_law' | 'statute' | 'news' | 'exam_notice' | 'aibe';
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  promotedCaseLawId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StagedCaseLawSchema = new Schema<IStagedCaseLaw>(
  {
    feedId: { type: Schema.Types.ObjectId, ref: 'SourceFeed', index: true },
    title: { type: String, required: true, trim: true },
    sourceName: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, unique: true, trim: true },
    publishedAt: { type: Date, index: true },
    summary: { type: String, default: '' },
    category: {
      type: String,
      enum: ['case_law', 'statute', 'news', 'exam_notice', 'aibe'],
      default: 'case_law',
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    reviewNote: { type: String },
    promotedCaseLawId: { type: Schema.Types.ObjectId, ref: 'CaseLaw' },
  },
  { timestamps: true }
);

export const StagedCaseLaw = mongoose.model<IStagedCaseLaw>('StagedCaseLaw', StagedCaseLawSchema);
