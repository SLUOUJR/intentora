import { beforeEach, describe, expect, it } from 'vitest';
import { createSampleProject } from '../model/sample';
import { serializeProject } from '../persistence/projectFile';
import { isConfigured, useAiSettings, type AiSettings } from './settings';

const base: AiSettings = { providerId: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'm', apiKey: 'sk-test-key', rememberKey: false };

describe('AI settings storage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps the key in session storage unless asked to remember it', () => {
    useAiSettings.getState().save(base);
    expect(sessionStorage.getItem('intentora.ai.key')).toBe('sk-test-key');
    expect(localStorage.getItem('intentora.ai.key')).toBeNull();
    expect(localStorage.getItem('intentora.ai.settings')).not.toContain('sk-test-key');

    useAiSettings.getState().save({ ...base, rememberKey: true });
    expect(localStorage.getItem('intentora.ai.key')).toBe('sk-test-key');
    expect(sessionStorage.getItem('intentora.ai.key')).toBeNull();
  });

  it('forgets the key everywhere', () => {
    useAiSettings.getState().save({ ...base, rememberKey: true });
    useAiSettings.getState().forgetKey();
    expect(localStorage.getItem('intentora.ai.key')).toBeNull();
    expect(useAiSettings.getState().settings.apiKey).toBe('');
  });

  it('never puts the key in exported projects', () => {
    useAiSettings.getState().save({ ...base, rememberKey: true });
    expect(serializeProject(createSampleProject())).not.toContain('sk-test-key');
  });

  it('requires a key only for providers that need one', () => {
    expect(isConfigured(base)).toBe(true);
    expect(isConfigured({ ...base, apiKey: '' })).toBe(false);
    expect(isConfigured({ ...base, providerId: 'ollama', baseUrl: 'http://localhost:11434/v1', apiKey: '' })).toBe(true);
    expect(isConfigured({ ...base, model: ' ' })).toBe(false);
  });
});
