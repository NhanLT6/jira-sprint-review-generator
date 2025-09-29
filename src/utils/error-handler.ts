import { JiraApiError, ConfigurationError, ValidationError } from '../types';
import { TerminalUI } from './terminal-ui.js';

export class ErrorHandler {
  static handle(error: Error, context: string): void {
    if (error instanceof JiraApiError) {
      this.handleJiraApiError(error, context);
    } else if (error instanceof ConfigurationError) {
      this.handleConfigurationError(error, context);
    } else if (error instanceof ValidationError) {
      this.handleValidationError(error, context);
    } else {
      this.handleGenericError(error, context);
    }
  }

  private static handleJiraApiError(error: JiraApiError, context: string): void {
    TerminalUI.error(`Jira API error during ${context}: ${error.message}`);

    if (error.statusCode) {
      TerminalUI.error(`Status code: ${error.statusCode}`);

      switch (error.statusCode) {
        case 401:
          TerminalUI.info('💡 Get a new API token at: https://id.atlassian.com/manage-profile/security/api-tokens');
          break;
        case 403:
          TerminalUI.info('💡 Check your project permissions in Jira');
          break;
        case 404:
          TerminalUI.info('💡 Verify your project key and domain are correct');
          break;
        case 429:
          TerminalUI.info('💡 Please wait a few minutes before trying again');
          break;
      }
    }
  }

  private static handleConfigurationError(error: ConfigurationError, context: string): void {
    TerminalUI.error(`Configuration error during ${context}: ${error.message}`);

    if (error.field) {
      TerminalUI.error(`Field: ${error.field}`);
    }

    TerminalUI.info('💡 Try running the setup wizard to fix configuration issues');
  }

  private static handleValidationError(error: ValidationError, context: string): void {
    TerminalUI.error(`Validation error during ${context}: ${error.message}`);

    if (error.field) {
      TerminalUI.error(`Field: ${error.field}`);
    }

    TerminalUI.info('💡 Please check your input and try again');
  }

  private static handleGenericError(error: Error, context: string): void {
    TerminalUI.error(`Unexpected error during ${context}: ${error.message}`);

    if (error.stack && process.env.NODE_ENV !== 'production') {
      console.error('Stack trace:', error.stack);
    }

    TerminalUI.info('💡 This looks like a bug. Please report it if the issue persists');
  }

  // Handle specific connection errors with detailed messages
  static handleConnectionError(error: JiraApiError): void {
    TerminalUI.error('Connection failed. Please check your credentials.');

    if (error.statusCode === 401) {
      TerminalUI.error('Authentication failed - check your email and API token');
      TerminalUI.info('💡 Get a new API token at: https://id.atlassian.com/manage-profile/security/api-tokens');
    } else if (error.statusCode === 403) {
      TerminalUI.error('Access denied - check your permissions');
    } else if (error.statusCode === 404) {
      TerminalUI.error('Project not found - check your project key');
    } else {
      TerminalUI.error(`Connection error: ${error.message}`);
    }
  }

  // Wrap async functions with error handling
  static async withErrorHandling<T>(
    operation: () => Promise<T>,
    context: string
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      this.handle(error as Error, context);
      throw error;
    }
  }

  // Handle application shutdown with graceful error display
  static handleFatalError(error: Error): void {
    TerminalUI.error(`Fatal error: ${error.message}`);

    if (process.env.NODE_ENV !== 'production' && error.stack) {
      console.error('Stack trace:', error.stack);
    }

    TerminalUI.info('The application will now exit.');
  }
}