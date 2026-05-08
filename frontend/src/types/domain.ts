/**
 * Core domain types for SkillFlow AI.
 * All UI-facing copy is keyed via i18n; data records carry only IDs and language-tagged content.
 */

export type Language = 'en' | 'ur';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type ResourceType = 'video' | 'article' | 'course' | 'interactive' | 'book' | 'project';
export type DemandLevel = 'low' | 'moderate' | 'high' | 'very-high';
export type ResourceLanguage = 'en' | 'ur' | 'hi' | 'multi';
export type Provider =
  | 'youtube'
  | 'coursera'
  | 'edx'
  | 'udemy'
  | 'digiskills'
  | 'freecodecamp'
  | 'khanacademy'
  | 'kaggle'
  | 'codecademy'
  | 'odin'
  | 'mdn'
  | 'pluralsight'
  | 'datacamp'
  | 'github'
  | 'official'
  | 'other';

export interface SkillNode {
  id: string;
  nameKey: string;            // i18n key for skill name
  descriptionKey: string;     // i18n key for description
  category: string;           // i18n key e.g. "category.programming"
  difficulty: Difficulty;
  estimatedHours: number;
  prerequisites: string[];    // skill ids
  tags: string[];             // free-form tags for filtering
}

export interface CareerPath {
  id: string;
  titleKey: string;
  descriptionKey: string;
  icon: string;
  color: string;              // tailwind gradient classes
  avgSalaryUSD: number;       // raw number, formatted at render time
  avgSalaryPKR: number;       // PKR per year, displayed when locale = ur
  demand: DemandLevel;
  growthPercent: number;      // YoY %
  requiredSkills: string[];   // skill ids in suggested order
  industryTags: string[];     // e.g. "ai", "web", "fintech"
}

export interface LearningResource {
  id: string;
  skillId: string;            // which skill this resource teaches
  title: string;              // verbatim original title (not translated)
  type: ResourceType;
  url: string;
  provider: Provider;
  language: ResourceLanguage; // medium of instruction
  qualityScore: number;       // 0-100, computed by Content Scrutinizer
  durationMinutes?: number;
  isFree: boolean;
  hasCertificate: boolean;
  views?: number;
  rating?: number;            // 0-5
  recencyYear?: number;       // year of publication
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  preferredLanguage: Language;
  targetCareerId?: string;
  knownSkillIds: string[];
  createdAt: string;          // ISO date
}

export interface LearningModule {
  id: string;
  weekNumber: number;
  skillId: string;
  status: 'locked' | 'available' | 'in-progress' | 'completed' | 'remedial';
  quizScore?: number;
  resourceIds: string[];      // top resources surfaced for this module
}

export interface SkillGapResult {
  careerId: string;
  knownSkillIds: string[];
  missingSkillIds: string[];
  totalHours: number;
  completionPercentage: number;
  modules: LearningModule[];
}

/**
 * Aggregated content the frontend loads at boot.
 * In Phase 2 this is replaced by a Flask /api/content endpoint.
 */
export interface ContentBundle {
  skills: Record<string, SkillNode>;
  careers: CareerPath[];
  resources: LearningResource[];
}
