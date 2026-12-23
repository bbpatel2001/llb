import mongoose, { Schema, Document } from 'mongoose';

export interface ISourceFeed extends Document {
  name: string;
  url: string;
  category: 'case_law' | 'statute' | 'news' | 'exam_notice' | 'aibe';
  enabled: boolean;
  lastFetchedAt?: Date;
  lastStatus?: 'ok' | 'error';
  lastError?: string;
  errorCount: number;
  itemsFetchedTotal: number;
  createdAt: Date;
  updatedAt: Date;
}

const SourceFeedSchema = new Schema<ISourceFeed>(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: ['case_law', 'statute', 'news', 'exam_notice', 'aibe'],
      default: 'case_law',
      index: true,
    },
    enabled: { type: Boolean, default: true, index: true },
    lastFetchedAt: { type: Date },
    lastStatus: { type: String, enum: ['ok', 'error'] },
    lastError: { type: String },
    errorCount: { type: Number, default: 0 },
    itemsFetchedTotal: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const SourceFeed = mongoose.model<ISourceFeed>('SourceFeed', SourceFeedSchema);
