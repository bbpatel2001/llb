import mongoose, { Document, Schema } from 'mongoose';

export interface IWatermarkSetting extends Document {
  key: 'content';
  enabled: boolean;
  template: string;
  opacity: number;
  angle: number;
  color: string;
  updatedAt: Date;
}

const WatermarkSettingSchema = new Schema<IWatermarkSetting>({
  key: { type: String, enum: ['content'], unique: true, default: 'content' },
  enabled: { type: Boolean, default: true },
  template: { type: String, default: 'LLB KNOWLEDGE PLATFORM · Xeevi Computer System · info@xeevi.com · {email} · DO NOT REDISTRIBUTE · {date}' },
  opacity: { type: Number, min: 0.03, max: 0.35, default: 0.12 },
  angle: { type: Number, min: -60, max: 60, default: -35 },
  color: { type: String, default: '#0f172a', match: /^#[0-9a-fA-F]{6}$/ },
}, { timestamps: true });

export const WatermarkSetting = mongoose.model<IWatermarkSetting>('WatermarkSetting', WatermarkSettingSchema);
