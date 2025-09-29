import fs from 'fs';
import { Config, ConfigurationError } from '../types';
import { TerminalUI } from '../utils/terminal-ui.js';
import { ConfigurationService } from './configuration.service.js';

export class AgendaGenerationService {
  private config: Config;
  private template: string;

  private constructor(config: Config, template: string) {
    this.config = config;
    this.template = template;
  }

  static async create(config: Config): Promise<AgendaGenerationService> {
    TerminalUI.loading('Loading template...');

    try {
      const template = ConfigurationService.loadTemplate(config.template_file);
      const service = new AgendaGenerationService(config, template);

      const validation = service.validateTemplate(template);
      if (!validation.isValid) {
        TerminalUI.warning(`Template is missing required placeholders: ${validation.missingPlaceholders.join(', ')}`);
      }

      TerminalUI.success('Template loaded successfully!');
      return service;
    } catch (error) {
      throw new ConfigurationError(`Failed to initialize template: ${(error as Error).message}`);
    }
  }

  async generateAgenda(publicTickets: string[], internalTickets: string[]): Promise<string> {
    try {
      TerminalUI.loading('Generating agenda...');

      const publicSection = this.formatTicketSection(publicTickets, 'public');
      const internalSection = this.formatTicketSection(internalTickets, 'internal');

      const agenda = this.template
        .replace('{PUBLIC_TICKETS}', publicSection)
        .replace('{INTERNAL_TICKETS}', internalSection);

      TerminalUI.success('Agenda generated successfully!');
      return agenda;

    } catch (error) {
      throw new ConfigurationError(`Failed to generate agenda: ${(error as Error).message}`);
    }
  }

  private formatTicketSection(tickets: string[], sectionType: 'public' | 'internal'): string {
    if (tickets.length === 0) {
      return sectionType === 'public'
        ? '* No public tickets ready for review'
        : '* No internal tickets in progress';
    }

    return tickets.map(ticket => `* ${ticket}`).join('\n');
  }

  async saveAndOutput(agenda: string): Promise<void> {
    const tasks: Promise<void>[] = [];

    if (this.config.output.save_to_file) {
      tasks.push(this.saveToFile(agenda));
    }

    if (this.config.output.copy_to_clipboard) {
      tasks.push(this.copyToClipboard(agenda));
    }

    // Execute save operations in parallel
    await Promise.allSettled(tasks);
  }

  private async saveToFile(agenda: string): Promise<void> {
    try {
      const filename = this.config.output.filename_pattern
        .replace('{date}', new Date().toISOString().split('T')[0]);

      fs.writeFileSync(filename, agenda);
      TerminalUI.success(`Saved to file: ${filename}`);
    } catch (error) {
      TerminalUI.warning(`Could not save to file: ${(error as Error).message}`);
    }
  }

  private async copyToClipboard(agenda: string): Promise<void> {
    try {
      // Use dynamic import to handle pkg compatibility issues
      const { default: clipboardy } = await import('clipboardy');
      await clipboardy.write(agenda);
      TerminalUI.success('Copied to clipboard!');
    } catch (error) {
      // In development mode, show more specific error
      if (process.env.NODE_ENV === 'development') {
        TerminalUI.warning(`Could not copy to clipboard: ${(error as Error).message}`);
      } else {
        // In packaged executable, show user-friendly message
        TerminalUI.warning('Could not copy to clipboard. Clipboard functionality is not available in packaged executable.');
      }
    }
  }

  validateTemplate(template: string): { isValid: boolean; missingPlaceholders: string[] } {
    const requiredPlaceholders = ['{PUBLIC_TICKETS}', '{INTERNAL_TICKETS}'];
    const missingPlaceholders = requiredPlaceholders.filter(
      placeholder => !template.includes(placeholder)
    );

    return {
      isValid: missingPlaceholders.length === 0,
      missingPlaceholders
    };
  }

  previewAgenda(publicTickets: string[], internalTickets: string[]): string {
    const publicPreview = publicTickets.length > 0
      ? `${publicTickets.length} public tickets`
      : 'No public tickets';

    const internalPreview = internalTickets.length > 0
      ? `${internalTickets.length} internal tickets`
      : 'No internal tickets';

    return this.template
      .replace('{PUBLIC_TICKETS}', `[${publicPreview}]`)
      .replace('{INTERNAL_TICKETS}', `[${internalPreview}]`)
      .replace('{DATE}', '[Current Date]')
      .replace('{TIME}', '[Current Time]');
  }

  getTemplate(): string {
    return this.template;
  }
}