"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type {
  AdminStats,
  ChapterDetail,
  Corrections,
  Dashboard,
  LearnerRow,
  ModuleSummary,
  QuizPlay,
  User,
  ValidationRules,
} from "@/lib/types";

export const keys = {
  me: ["me"] as const,
  modules: ["modules"] as const,
  module: (id: number) => ["module", id] as const,
  chapter: (id: number) => ["chapter", id] as const,
  corrections: (id: number) => ["corrections", id] as const,
  quiz: (id: number) => ["quiz", id] as const,
  dashboard: ["dashboard"] as const,
  projects: ["projects"] as const,
  certificate: ["certificate"] as const,
  admin: {
    stats: ["admin", "stats"] as const,
    learners: ["admin", "learners"] as const,
    learner: (id: number) => ["admin", "learner", id] as const,
    rules: ["admin", "rules"] as const,
    tree: ["admin", "tree"] as const,
    chapter: (id: number) => ["admin", "chapter", id] as const,
    submissions: ["admin", "submissions"] as const,
    audit: ["admin", "audit"] as const,
  },
};

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: () => api.get<User>("/auth/me"), retry: false });
export const useModules = () => useQuery({ queryKey: keys.modules, queryFn: () => api.get<ModuleSummary[]>("/modules") });
export const useModule = (id: number) =>
  useQuery({ queryKey: keys.module(id), queryFn: () => api.get<ModuleSummary>(`/modules/${id}`) });
export const useChapter = (id: number) =>
  useQuery({ queryKey: keys.chapter(id), queryFn: () => api.get<ChapterDetail>(`/chapters/${id}`) });
export const useCorrections = (id: number, enabled = true) =>
  useQuery({ queryKey: keys.corrections(id), queryFn: () => api.get<Corrections>(`/chapters/${id}/corrections`), enabled });
export const useQuiz = (id: number) =>
  useQuery({ queryKey: keys.quiz(id), queryFn: () => api.get<QuizPlay>(`/quizzes/${id}`), refetchOnWindowFocus: false });
export const useDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>("/me/dashboard") });

export const useAdminStats = () => useQuery({ queryKey: keys.admin.stats, queryFn: () => api.get<AdminStats>("/admin/stats") });
export const useAdminLearners = () =>
  useQuery({ queryKey: keys.admin.learners, queryFn: () => api.get<LearnerRow[]>("/admin/learners") });
export const useRules = () =>
  useQuery({ queryKey: keys.admin.rules, queryFn: () => api.get<ValidationRules>("/admin/rules") });
