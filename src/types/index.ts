export interface Config {
  jira: {
    domain: string;
    email: string;
    api_token: string;
    project_key: string;
    sprint_filter?: {
      enabled: boolean;
      sprint_name?: string;
      current_sprint_only?: boolean;
    };
  };
  demos: {
    public: {
      statuses: string[];
    };
    internal: {
      bugs: {
        statuses: string[];
        issue_types: string[];
      };
      documentation: {
        statuses: string[];
        keywords: string[];
      };
    };
  };
  ignore?: {
    ticket_keys?: string[];
    keywords?: string[];
    assignees?: string[];
  };
  output: {
    use_short_names: boolean;
    show_status: boolean;
    save_to_file: boolean;
    copy_to_clipboard: boolean;
    filename_pattern: string;
  };
  template_file: string;
}

export interface JiraTicket {
  key: string;
  fields: {
    summary: string;
    assignee: { displayName: string; } | null;
    status: { name: string; };
    issuetype: { name: string; };
    labels?: string[];
    description?: string;
  };
}

export interface JiraSearchResponse {
  issues: JiraTicket[];
  total: number;
  startAt: number;
  maxResults: number;
}

export interface JiraUserResponse {
  displayName: string;
  accountId: string;
  emailAddress: string;
}

export interface CategorizationResult {
  publicTickets: string[];
  internalTickets: string[];
}


export class JiraApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: unknown
  ) {
    super(message);
    this.name = 'JiraApiError';
  }
}

export class ConfigurationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export class ValidationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}