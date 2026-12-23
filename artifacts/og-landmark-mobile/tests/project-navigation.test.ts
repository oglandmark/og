import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');
const explore = readFileSync(new URL('../app/(tabs)/explore.tsx', import.meta.url), 'utf8');
const publicProjects = readFileSync(new URL('../app/project/index.tsx', import.meta.url), 'utf8');
const developerProjects = readFileSync(new URL('../app/(tabs)/projects.tsx', import.meta.url), 'utf8');

test('Exceptional developments View all opens the dedicated public projects page', () => {
  assert.match(home, /title=\{homeSections\.projectsTitle \|\| 'Exceptional developments'\} onViewAll=\{\(\) => router\.push\('\/project' as any\)\}/);
  assert.match(publicProjects, /getAllPublicProjects\(\)/);
  assert.match(publicProjects, /PublicProjectCard/);
  assert.match(publicProjects, /router\.push\(`\/project\/\$\{project\.id\}`/);
});

test('The public projects page remains separate from developer project management', () => {
  assert.match(developerProjects, /DEVELOPER — My Projects/);
  assert.match(developerProjects, /getDevProjects/);
  assert.match(publicProjects, /OG LANDMARK PROJECTS/);
  assert.match(publicProjects, /Projects unavailable/);
  assert.match(publicProjects, /No projects yet/);
});

test('Explore keeps its project mode and shares the public project cards', () => {
  assert.match(explore, /params\.category === 'Projects' \|\| params\.propertyType === 'Project'/);
  assert.match(explore, /<PublicProjectCard/);
});
