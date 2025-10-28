export type UserRole = 'teacher' | 'student';

export interface Profile {
  id: string;
  email: string;
  full_name?: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  teacher_id: string;
  title: string;
  description?: string;
  course_code: string;
  enrollment_mode: 'open' | 'code' | 'invite';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  course_id: string;
  student_id: string;
  enrolled_at: string;
}

export type QuestionType = 'mcq_single' | 'mcq_multiple' | 'true_false' | 'short_answer' | 'numerical';
export type NavigationMode = 'free' | 'linear';
export type AttemptStatus = 'in_progress' | 'submitted' | 'graded' | 'abandoned';

export interface Quiz {
  id: string;
  course_id: string;
  title: string;
  description?: string;
  instructions?: string;
  time_limit_minutes?: number;
  start_time?: string;
  end_time?: string;
  shuffle_questions: boolean;
  shuffle_answers: boolean;
  max_attempts: number;
  show_feedback: boolean;
  show_correct_answers: boolean;
  show_results_immediately: boolean;
  navigation_mode: NavigationMode;
  negative_marking: boolean;
  passing_score?: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  quiz_id: string;
  question_type: QuestionType;
  question_text: string;
  points: number;
  order_index: number;
  hint?: string;
  explanation?: string;
  attachment_url?: string;
  created_at: string;
  updated_at: string;
  answer_options?: AnswerOption[];
}

export interface AnswerOption {
  id: string;
  question_id: string;
  option_text: string;
  is_correct: boolean;
  order_index: number;
  created_at: string;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  student_id: string;
  attempt_number: number;
  started_at: string;
  submitted_at?: string;
  time_taken_seconds?: number;
  score?: number;
  max_score?: number;
  percentage?: number;
  status: AttemptStatus;
  focus_loss_count: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  answer_text?: string;
  selected_option_ids?: string[];
  is_correct?: boolean;
  points_awarded: number;
  graded_by?: string;
  graded_at?: string;
  feedback?: string;
  created_at: string;
  updated_at: string;
}

export interface AttemptAutosave {
  id: string;
  attempt_id: string;
  answers_data: Record<string, any>;
  saved_at: string;
}

export interface QuizWithDetails extends Quiz {
  questions?: Question[];
  course?: Course;
}

export interface AttemptWithDetails extends QuizAttempt {
  quiz?: QuizWithDetails;
  student_answers?: StudentAnswer[];
}

declare global {
  interface Window {
    electronAPI?: {
      storeGet: (key: string) => Promise<any>;
      storeSet: (key: string, value: any) => Promise<void>;
      startQuizKiosk: (quizData: { quizId: string }) => Promise<{ success: boolean }>;
      closeKiosk: () => Promise<{ success: boolean }>;
      getPlatform: () => Promise<string>;
      onWindowFocusLost: (callback: () => void) => void;
      onWindowFocusGained: (callback: () => void) => void;
      removeWindowFocusListeners: () => void;
    };
  }
}
