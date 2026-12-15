import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PERSONA_FILE = path.resolve(__dirname, '..', 'persona.json');

/**
 * Mengelola konfigurasi personalisasi bot dari persona.json.
 * Mendukung penggantian preset per channel secara dinamis.
 */
export class PersonaManager {
  constructor() {
    this.config = this.loadConfig();
    /** @type {Map<string, string>} Override preset per channelId */
    this.channelPresets = new Map();
    /** @type {Map<string, string>} Custom prompt langsung per channelId */
    this.customPrompts = new Map();
  }

  loadConfig() {
    const raw = fs.readFileSync(PERSONA_FILE, 'utf-8');
    return JSON.parse(raw);
  }

  reload() {
    this.config = this.loadConfig();
  }

  listPresets() {
    return Object.entries(this.config.presets).map(([id, data]) => ({
      id,
      name: data.name,
      description: data.description,
      isDefault: id === this.config.activePreset,
    }));
  }

  getPersonaForChannel(channelId) {
    if (this.customPrompts.has(channelId)) {
      return {
        id: 'custom',
        name: 'Custom',
        systemPrompt: this.customPrompts.get(channelId),
      };
    }

    const presetId = this.channelPresets.get(channelId) || this.config.activePreset;
    const preset = this.config.presets[presetId] || Object.values(this.config.presets)[0];
    return {
      id: presetId,
      name: preset.name,
      description: preset.description,
      systemPrompt: preset.systemPrompt,
    };
  }

  setPresetForChannel(channelId, presetId) {
    if (!this.config.presets[presetId]) {
      return false;
    }
    this.customPrompts.delete(channelId);
    this.channelPresets.set(channelId, presetId);
    return true;
  }

  setCustomPromptForChannel(channelId, prompt) {
    this.customPrompts.set(channelId, prompt);
  }
}
