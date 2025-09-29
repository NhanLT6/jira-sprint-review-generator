import { Config, ValidationError } from '../types';

export class ValidationUtils {
  static validateConfig(config: Config): void {
    // Validate jira settings
    if (!config.jira) {
      throw new ValidationError('Jira configuration is missing', 'jira');
    }

    if (!config.jira.domain?.trim()) {
      throw new ValidationError('Jira domain is required', 'jira.domain');
    }

    if (!config.jira.email?.trim()) {
      throw new ValidationError('Jira email is required', 'jira.email');
    }

    if (!this.isValidEmail(config.jira.email)) {
      throw new ValidationError('Invalid email format', 'jira.email');
    }

    if (!config.jira.api_token?.trim()) {
      throw new ValidationError('Jira API token is required', 'jira.api_token');
    }

    if (!config.jira.project_key?.trim()) {
      throw new ValidationError('Jira project key is required', 'jira.project_key');
    }

    if (!/^[A-Z]{1,10}$/.test(config.jira.project_key)) {
      throw new ValidationError(
        'Project key must be 1-10 uppercase letters',
        'jira.project_key'
      );
    }

    // Validate demo settings
    if (!config.demos?.public?.statuses?.length) {
      throw new ValidationError(
        'Public demo statuses are required',
        'demos.public.statuses'
      );
    }

    if (!config.demos?.internal?.bugs?.statuses?.length && !config.demos?.internal?.documentation?.statuses?.length) {
      throw new ValidationError(
        'Internal demo statuses are required (bugs or documentation)',
        'demos.internal'
      );
    }

    // Validate output settings
    if (!config.output) {
      throw new ValidationError('Output configuration is missing', 'output');
    }

    if (config.output.filename_pattern && !config.output.filename_pattern.includes('{date}')) {
      throw new ValidationError(
        'Filename pattern should include {date} placeholder',
        'output.filename_pattern'
      );
    }

    // Validate template file
    if (!config.template_file) {
      throw new ValidationError('Template file path is required', 'template_file');
    }
  }

  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static sanitizeInput(input: string): string {
    return input.trim().replace(/[<>\"'&]/g, '');
  }

  static validateJiraConnection(domain: string, email: string, token: string): void {
    if (!domain || !email || !token) {
      throw new ValidationError('All Jira connection parameters are required');
    }

    if (domain.includes('.')) {
      throw new ValidationError(
        'Domain should not include .atlassian.net - just the company name',
        'jira.domain'
      );
    }
  }
}