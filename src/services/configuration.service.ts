import fs from 'fs';
import yaml from 'js-yaml';
import { Config, ConfigurationError } from '../types';
import { ValidationUtils } from '../utils/validation.js';
import { TerminalUI } from '../utils/terminal-ui.js';

export class ConfigurationService {
  private static readonly CONFIG_FILE = 'config.yaml';

  static exists(): boolean {
    return fs.existsSync(this.CONFIG_FILE);
  }

  static async load(): Promise<Config> {
    try {
      if (!this.exists()) {
        throw new ConfigurationError(`Configuration file '${this.CONFIG_FILE}' not found`);
      }

      TerminalUI.loading('Loading configuration...');
      const configFile = fs.readFileSync(this.CONFIG_FILE, 'utf8');
      const config = yaml.load(configFile) as Config;

      if (!config) {
        throw new ConfigurationError('Configuration file is empty or invalid');
      }

      ValidationUtils.validateConfig(config);
      TerminalUI.success('Configuration loaded and validated successfully!');
      return config;

    } catch (error) {
      if (error instanceof ConfigurationError) {
        throw error;
      }
      throw new ConfigurationError(`Failed to load configuration: ${(error as Error).message}`);
    }
  }

  static save(config: Config): void {
    try {
      ValidationUtils.validateConfig(config);
      const yamlContent = yaml.dump(config, {
        indent: 2,
        lineWidth: 120,
        quotingType: '"'
      });

      fs.writeFileSync(this.CONFIG_FILE, yamlContent);
      TerminalUI.success('Configuration saved successfully!');

    } catch (error) {
      throw new ConfigurationError(`Failed to save configuration: ${(error as Error).message}`);
    }
  }

  static loadTemplate(templatePath: string): string {
    try {
      if (!fs.existsSync(templatePath)) {
        TerminalUI.warning(`Template file '${templatePath}' not found, using default template`);
        return `**Public**:\n{PUBLIC_TICKETS}\n\n**Internal**:\n{INTERNAL_TICKETS}\n\nGenerated on: {DATE} at {TIME}`;
      }

      const template = fs.readFileSync(templatePath, 'utf8');
      return template;

    } catch (error) {
      throw new ConfigurationError(`Failed to load template: ${(error as Error).message}`);
    }
  }
}