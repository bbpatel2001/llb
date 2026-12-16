import mongoose, { Schema, Document } from 'mongoose';
import { AnswerLanguage } from '../config/languages';

export interface ICaseReference {
  caseName: string;
  citation: string;
  year: number;
  court: string;
  relevantPrinciple: string;
  relevantSections?: string[];
}

export interface IActReference {
  actName: string;
  sections: Array<{
    number: string;
    title: string;
    summary: string;
  }>;
}

export interface IMCQOption {
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface IAnswerWritingGuide {
  answerType: 'short' | 'long';
  marks: number;
  targetPages: string;
  targetWords: string;
  sections: string[];
  include: string[];
  statutoryProvisions: string[];
  caseExamples: string[];
  modelAnswer: string;
}

export interface IFormattedAnswerBlock {
  type: 'heading' | 'paragraph' | 'bold' | 'line' | 'table';
  text?: string;
  rows?: string[][];
}

export interface IAnswerContentStorage {
  provider: 'r2';
  key: string;
  contentType: 'application/json';
  bytes: number;
  sha256: string;
}

export interface IAnswer extends Document {
  questionId: mongoose.Types.ObjectId;
  paperId: mongoose.Types.ObjectId;
  type: 'short' | 'long' | 'standard' | 'mcq' | 'case_study';
  targetMarks?: 5 | 15 | 20 | 25;
  language?: AnswerLanguage;
  sourceAnswerId?: mongoose.Types.ObjectId;
  sourceLanguage?: AnswerLanguage;
  sourceVersion?: number;
  translationStatus?: 'source' | 'ai_draft' | 'review_required' | 'approved' | 'published' | 'rejected' | 'outdated';
  text: string;
  formattedContent?: IFormattedAnswerBlock[];
  contentStorage?: IAnswerContentStorage;
  wordCount: number;
  keyPoints: string[];
  casesReferred: ICaseReference[];
  actsReferred: IActReference[];
  studyTips: string[];
  writingGuide?: IAnswerWritingGuide;
  difficulty: 'easy' | 'medium' | 'hard';
  generatedBy: 'ai' | 'manual' | 'both';
  qualityScore: number;
  verified: boolean;
  reviewStatus?: 'approved' | 'review_required';
  reviewNotes?: string;
  legalStatus?: 'current' | 'review_required' | 'outdated';
  legalReviewNote?: string;
  lastVerifiedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  ratingAverage?: number;
  ratingCount?: number;
  
  // MCQ specific fields
  mcqOptions?: IMCQOption[];
  mcqExplanation?: string;
  
  // Case Study specific fields
  caseScenario?: string;
  questions?: Array<{
    subQuestion: string;
    expectedAnswer: string;
    marks: number;
  }>;
  
  // Meta fields
  sources: Array<{
    type: 'textbook' | 'case_law' | 'statute' | 'article';
    title: string;
    author?: string;
    year?: number;
  }>;
  
  createdAt: Date;
  updatedAt: Date;
}

const CaseReferenceSchema = new Schema<ICaseReference>({
  caseName: { type: String, required: true },
  citation: { type: String, required: true },
  year: { type: Number },
  court: { type: String },
  relevantPrinciple: { type: String, required: true },
  relevantSections: [String],
}, { _id: false });

const ActReferenceSchema = new Schema<IActReference>({
  actName: { type: String, required: true },
  sections: [{
    number: String,
    title: String,
    summary: String,
  }],
}, { _id: false });

const MCQOptionSchema = new Schema<IMCQOption>({
  label: { type: String, enum: ['A', 'B', 'C', 'D'], required: true },
  text: { type: String, required: true },
  isCorrect: { type: Boolean, required: true },
  explanation: String,
}, { _id: false });

const AnswerSchema = new Schema<IAnswer>(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
      index: true,
    },
    paperId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Paper',
      index: true,
    },
    type: {
      type: String,
      enum: ['short', 'long', 'standard', 'mcq', 'case_study'],
      default: 'standard',
      index: true,
    },
    targetMarks: { type: Number, enum: [5, 15, 20, 25], index: true },
    language: {
      type: String,
      enum: ['en', 'gu', 'mr', 'hi', 'ta', 'te', 'or', 'kn'],
      default: 'en',
      index: true,
    },
    sourceAnswerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Answer', index: true },
    sourceLanguage: { type: String, enum: ['en', 'gu', 'mr', 'hi', 'ta', 'te', 'or', 'kn'] },
    sourceVersion: { type: Number, default: 1 },
    translationStatus: { type: String, enum: ['source', 'ai_draft', 'review_required', 'approved', 'published', 'rejected', 'outdated'], default: 'source', index: true },
    text: {
      type: String,
    },
    formattedContent: { type: Schema.Types.Mixed },
    contentStorage: {
      provider: { type: String, enum: ['r2'] },
      key: String,
      contentType: String,
      bytes: Number,
      sha256: String,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    keyPoints: [String],
    casesReferred: [CaseReferenceSchema],
    actsReferred: [ActReferenceSchema],
    studyTips: [String],
    writingGuide: {
      answerType: { type: String, enum: ['short', 'long'] },
      marks: Number,
      targetPages: String,
      targetWords: String,
      sections: [String],
      include: [String],
      statutoryProvisions: [String],
      caseExamples: [String],
      modelAnswer: String,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      index: true,
    },
    generatedBy: {
      type: String,
      enum: ['ai', 'manual', 'both'],
      default: 'ai',
    },
    qualityScore: {
      type: Number,
      min: 0,
      max: 10,
      default: 7,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    reviewStatus: {
      type: String,
      enum: ['approved', 'review_required'],
      default: 'approved',
      index: true,
    },
    reviewNotes: String,
    legalStatus: { type: String, enum: ['current', 'review_required', 'outdated'], default: 'review_required', index: true },
    legalReviewNote: String,
    lastVerifiedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    ratingAverage: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    // MCQ specific
    mcqOptions: [MCQOptionSchema],
    mcqExplanation: String,
    
    // Case Study specific
    caseScenario: String,
    questions: [{
      subQuestion: String,
      expectedAnswer: String,
      marks: Number,
    }],
    
    // Sources
    sources: [{
      type: { type: String, enum: ['textbook', 'case_law', 'statute', 'article'] },
      title: String,
      author: String,
      year: Number,
    }],
  },
  { timestamps: true }
);

// Text index for searching
// The answer language is stored in `language`, but MongoDB reserves that field
// name as the default text-index language override. Disable that interpretation
// so valid application values such as `gu` can be indexed safely.
AnswerSchema.index({ text: 'text', keyPoints: 'text' }, { language_override: 'languageCode' });
AnswerSchema.index({ type: 1, difficulty: 1 });
AnswerSchema.index({ questionId: 1, type: 1, language: 1 });

export const Answer = mongoose.model<IAnswer>('Answer', AnswerSchema);
