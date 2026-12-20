export type Role = "learner" | "admin";
export type ChapterStatus = "locked" | "coming_soon" | "available" | "in_progress" | "validated";
export type ModuleStatus = "locked" | "available" | "in_progress" | "completed";
export type LessonKind =
  | "objectifs"
  | "theorie"
  | "explications"
  | "videos"
  | "code"
  | "demo"
  | "exercices"
  | "quiz"
  | "tp"
  | "correction"
  | "projet"
  | "evaluation";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface ChapterState {
  status: ChapterStatus;
  lessons_total: number;
  lessons_done: number;
  progress_pct: number;
  best_score?: number | null;
  validation_score?: number | null;
  validated_at?: string | null;
  attempts?: number;
  manually_unlocked?: boolean;
  time_spent_seconds?: number;
}

export interface ChapterNav extends ChapterState {
  id: number;
  slug: string;
  order: number;
  module_id: number;
  title: string;
  duration_minutes: number;
  summary?: string;
  objectives?: string[];
  publication?: string;
}

export interface Submission {
  id: number;
  repo_url: string | null;
  demo_url: string | null;
  notes: string;
  status: "soumis" | "a_revoir" | "valide";
  grade: number | null;
  feedback: string;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface Assignment {
  id: number;
  kind: "tp" | "projet" | "projet_module";
  title: string;
  chapter_id: number | null;
  module_id: number | null;
  context_md: string;
  objectives: string[];
  steps: { title: string; instructions: string }[];
  deliverables: string[];
  criteria: { label: string; points: number }[];
  dataset_url: string | null;
  dataset_name: string | null;
  estimated_hours: number;
  has_solution: boolean;
  submission: Submission | null;
  module_title?: string;
  module_order?: number;
  chapter_title?: string;
  available?: boolean;
}

export interface ModuleSummary {
  id: number;
  slug: string;
  order: number;
  week: number;
  title: string;
  icon: string;
  color: string;
  duration_hours: number;
  description_md: string;
  objectives: string[];
  skills: string[];
  chapters_total: number;
  chapters_validated: number;
  progress_pct: number;
  status: ModuleStatus;
  chapters: ChapterNav[];
  projects?: Assignment[];
}

export interface Lesson {
  id: number;
  key: string | null;
  kind: LessonKind;
  order: number;
  title: string;
  body_md: string;
  duration_minutes: number;
  is_required: boolean;
  completed: boolean;
}

export interface Video {
  id: number;
  title: string;
  source: "youtube" | "upload" | "placeholder";
  url: string | null;
  youtube_id: string | null;
  channel: string | null;
  duration_label: string | null;
  language: string;
  description: string;
  verified_at: string | null;
  order?: number;
}

export interface Exercise {
  id: number;
  key: string | null;
  order: number;
  title: string;
  difficulty: "facile" | "intermediaire" | "avance";
  objective: string;
  statement_md: string;
  starter_code: string;
  hints: string[];
  check_code: string | null;
  dataset_url: string | null;
  dataset_name: string | null;
  attempts: number;
  passed: boolean;
}

export interface QuizSummary {
  id: number;
  kind: "validation" | "final";
  title: string;
  description: string;
  questions_count: number;
  attempts: number;
  best_score: number | null;
  passed: boolean;
}

export interface ChapterDetail {
  id: number;
  slug: string;
  order: number;
  title: string;
  summary: string;
  objectives: string[];
  duration_minutes: number;
  publication: string;
  module: { id: number; title: string; order: number; week: number; color: string; icon: string };
  access: "full" | "locked" | "coming_soon";
  state: ChapterState;
  threshold: number;
  has_final_quiz: boolean;
  prev: ChapterNav | null;
  next: ChapterNav | null;
  unlock_hint?: string;
  /** Chapitre où reprendre le parcours (chapitre verrouillé uniquement). */
  resume?: ChapterNav | null;
  lessons?: Lesson[];
  videos?: Video[];
  exercises?: Exercise[];
  quizzes?: QuizSummary[];
  assignments?: Assignment[];
}

export interface QuizQuestion {
  id: number;
  type: "single" | "multiple" | "truefalse";
  prompt_md: string;
  code: string | null;
  choices: { id: number; text: string }[];
}

export interface AttemptSummary {
  id: number;
  score: number;
  passed: boolean;
  correct_count: number;
  total_count: number;
  submitted_at: string;
}

export interface QuizPlay {
  id: number;
  kind: "validation" | "final";
  title: string;
  description: string;
  chapter_id: number;
  chapter_title: string;
  threshold: number;
  questions: QuizQuestion[];
  chapter_validated: boolean;
  rules: { require_all_lessons: boolean; max_attempts: number; cooldown_minutes: number; reveal_answers_on_fail: boolean };
  attempts: AttemptSummary[];
  best_score: number | null;
  can_attempt: boolean;
  reason: string | null;
  attempts_remaining: number | null;
  attempts_used: number;
}

export interface Correction {
  question_id: number;
  type: QuizQuestion["type"];
  prompt_md: string;
  code: string | null;
  choices: { id: number; text: string }[];
  selected: number[];
  is_correct: boolean;
  correct_choice_ids: number[] | null;
  explanation_md: string | null;
  review_lesson: { id: number; title: string } | null;
}

export interface Badge {
  code: string;
  title: string;
  description: string;
  icon: string;
  earned?: boolean;
  awarded_at?: string | null;
}

export interface AttemptResult {
  attempt_id: number;
  quiz_kind: "validation" | "final";
  score: number;
  passed: boolean;
  threshold: number;
  correct_count: number;
  total_count: number;
  revealed: boolean;
  corrections: Correction[];
  chapter_validated?: boolean;
  next_chapter?: { id: number; title: string; status: ChapterStatus } | null;
  new_badges?: Badge[];
  message?: string;
  submitted_at: string;
}

export interface Dashboard {
  user: { id: number; full_name: string; role: Role };
  global_progress_pct: number;
  chapters_validated: number;
  chapters_total: number;
  modules_completed: number;
  modules_total: number;
  total_time_seconds: number;
  streak_days: number;
  next_chapter:
    | (ChapterNav & { summary: string; module_title: string; module_order: number; module_color: string })
    | null;
  recent_attempts: {
    id: number;
    quiz_id: number;
    chapter_id: number;
    chapter_title: string;
    label: string;
    kind: "validation" | "final";
    score: number;
    passed: boolean;
    threshold: number;
    submitted_at: string;
  }[];
  score_trend: { label: string; score: number; date: string }[];
  module_progress: {
    id: number;
    order: number;
    title: string;
    color: string;
    validated: number;
    total: number;
    status: ModuleStatus;
  }[];
  activity: { date: string; minutes: number }[];
  projects: {
    submitted: number;
    validated: number;
    items: (Submission & { assignment_title: string; assignment_kind: string })[];
  };
  badges: Badge[];
  certificate: { eligible: boolean; issued: boolean; code: string | null; remaining_chapters: number };
}

export interface Corrections {
  exercises: {
    id: number;
    title: string;
    difficulty: Exercise["difficulty"];
    solution_code: string;
    explanations: Record<string, string>;
  }[];
  assignments: { id: number; kind: string; title: string; solution_md: string }[];
}

export interface ValidationRules {
  pass_threshold: number;
  require_all_lessons: boolean;
  max_attempts: number;
  cooldown_minutes: number;
  reveal_answers_on_fail: boolean;
  shuffle_questions: boolean;
  sequential_unlock: boolean;
}

export interface LearnerRow {
  id: number;
  full_name: string;
  email: string;
  is_active: boolean;
  created_at: string;
  last_seen_at: string | null;
  progress_pct: number;
  chapters_validated: number;
  chapters_total: number;
  modules_completed: number;
  time_spent_seconds: number;
  current_chapter: string | null;
  last_score: number | null;
}

export interface AdminStats {
  learners: number;
  active_7d: number;
  avg_progress_pct: number;
  chapters_validated: number;
  final_attempts: number;
  pass_rate: number | null;
  total_hours: number;
  chapters: {
    chapter_id: number;
    label: string;
    title: string;
    validated: number;
    attempts: number;
    pass_rate: number | null;
    avg_score: number | null;
  }[];
  score_distribution: { range: string; count: number }[];
  activity: { date: string; minutes: number }[];
}
