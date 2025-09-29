import axios, { AxiosInstance, AxiosError } from 'axios';
import { Config, JiraTicket, JiraSearchResponse, JiraUserResponse, JiraApiError } from '../types';
import { ValidationUtils } from '../utils/validation.js';
import { TerminalUI } from '../utils/terminal-ui.js';
import { ErrorHandler } from '../utils/error-handler.js';

export class JiraApiService {
  private client: AxiosInstance;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
    ValidationUtils.validateJiraConnection(
      config.jira.domain,
      config.jira.email,
      config.jira.api_token
    );

    const baseUrl = `https://${config.jira.domain}.atlassian.net/rest/api/3`;
    const auth = Buffer.from(`${config.jira.email}:${config.jira.api_token}`).toString('base64');

    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    this.client.interceptors.request.use(
      (config) => {
        console.log(`🔄 API Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      }
    );

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        return Promise.reject(this.handleApiError(error));
      }
    );
  }

  private handleApiError(error: AxiosError): JiraApiError {
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data as any;

      switch (status) {
        case 401:
          return new JiraApiError(
            'Authentication failed. Please check your email and API token.',
            status,
            data
          );
        case 403:
          return new JiraApiError(
            'Access denied. Please check your permissions for this project.',
            status,
            data
          );
        case 404:
          return new JiraApiError(
            'Project not found. Please verify your project key.',
            status,
            data
          );
        case 429:
          return new JiraApiError(
            'Rate limit exceeded. Please try again in a few minutes.',
            status,
            data
          );
        default:
          return new JiraApiError(
            `API request failed: ${data?.errorMessages?.[0] || error.message}`,
            status,
            data
          );
      }
    }

    if (error.code === 'ENOTFOUND') {
      return new JiraApiError(
        `Cannot reach Jira instance. Please check your domain: ${this.config.jira.domain}`
      );
    }

    if (error.code === 'ECONNABORTED') {
      return new JiraApiError('Request timed out. Please check your internet connection.');
    }

    return new JiraApiError(`Network error: ${error.message}`);
  }

  async testConnection(): Promise<boolean> {
    try {
      TerminalUI.loading('Testing Jira connection...');
      const response = await this.client.get<JiraUserResponse>('/myself');
      TerminalUI.success(`Connected successfully! Welcome, ${response.data.displayName}`);
      return true;
    } catch (error) {
      ErrorHandler.handleConnectionError(error as JiraApiError);
      return false;
    }
  }

  async testConnectionWithRetry(): Promise<void> {
    let connected = await this.testConnection();

    if (!connected) {
      const retry = await TerminalUI.askYesNo('Would you like to reconfigure and try again?');
      if (retry) {
        throw new JiraApiError('Connection failed - please reconfigure');
      } else {
        throw new JiraApiError('Cannot proceed without Jira connection');
      }
    }
  }

  async searchTickets(): Promise<JiraTicket[]> {
    try {
      const allStatuses = [
        ...this.config.demos.public.statuses,
        ...this.config.demos.internal.bugs.statuses,
        ...this.config.demos.internal.documentation.statuses
      ];
      const uniqueStatuses = [...new Set(allStatuses)]; // Remove duplicates

      let jql = `project = "${this.config.jira.project_key}" AND status IN (${uniqueStatuses.map(s => `"${s}"`).join(',')})`;

      // Add sprint filter if enabled
      if (this.config.jira.sprint_filter?.enabled) {
        if (this.config.jira.sprint_filter.current_sprint_only) {
          jql += ` AND sprint in openSprints()`;
        } else if (this.config.jira.sprint_filter.sprint_name) {
          jql += ` AND sprint = "${this.config.jira.sprint_filter.sprint_name}"`;
        }
      }

      jql += ` ORDER BY status ASC, created DESC`;

      const response = await this.client.get<JiraSearchResponse>('/search/jql', {
        params: {
          jql,
          fields: 'summary,assignee,status,issuetype,labels,description',
          maxResults: 100,
          startAt: 0
        }
      });

      return response.data.issues;
    } catch (error) {
      throw error;
    }
  }

}