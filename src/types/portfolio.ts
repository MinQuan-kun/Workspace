export type LocalizedText = {
  en: string;
  vi: string;
};

export type ProjectCategory = "web" | "app" | "game" | "backend";
export type ProjectStatus = "completed" | "in-development" | "prototype";

export interface ProjectChallenge {
  challenge: LocalizedText;
  solution: LocalizedText;
}

export interface ProjectItem {
  slug: string;
  code: string;
  title: string;
  subtitle: LocalizedText;
  category: ProjectCategory;
  tags: string[];
  status: ProjectStatus;
  featured: boolean;
  image: string;
  demoUrl?: string;
  githubUrl?: string;
  role: LocalizedText;
  overview: LocalizedText;
  objectives: LocalizedText[];
  features: LocalizedText[];
  architecture: LocalizedText;
  challenges: ProjectChallenge[];
}

export type SkillCategory =
  | "frontend"
  | "backend"
  | "game"
  | "database"
  | "devops";

export interface SkillItem {
  id: string;
  name: string;
  category: SkillCategory;
  level: LocalizedText;
  usage: LocalizedText;
  projects: string[];
  highlight?: boolean;
}

export interface GamePrototype {
  id: string;
  title: string;
  status: ProjectStatus;
  engine: string;
  language: string;
  role: LocalizedText;
  description: LocalizedText;
  mechanics: LocalizedText[];
  image: string;
  demoUrl?: string;
  githubUrl?: string;
  slug: string;
}

export interface JourneyEntry {
  id: string;
  period: string;
  type: "education" | "research" | "project";
  title: LocalizedText;
  organization: LocalizedText;
  role: LocalizedText;
  summary: LocalizedText;
  highlights: LocalizedText[];
  technologies: string[];
}

export interface AchievementItem {
  id: string;
  title: LocalizedText;
  organization: LocalizedText;
  date: string;
  description: LocalizedText;
  badge: string;
  link?: string;
  linkType?: "doi" | "external";
  image?: string;
}

export interface CertificateItem {
  id: string;
  name: string;
  issuer: string;
  image: string;
  url: string;
}
