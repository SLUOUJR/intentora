import { createProject } from '../model/factory';
import type { Project } from '../model/schema';
import { createPalette } from '../studio/palette';
import type { Settings } from './schema';

export function createProjectFrom({ newProject }: Settings, name: string): Project {
  const project = createProject(name);
  project.siteLanguage = newProject.siteLanguage;
  project.siteDirection = newProject.siteDirection;
  project.tokens.fonts = { heading: newProject.headingFont, body: newProject.bodyFont };
  project.tokens.radius = newProject.radius;
  if (newProject.seedColor) project.tokens.colors = createPalette(newProject.seedColor, newProject.colorMode, 'complement');
  return project;
}
