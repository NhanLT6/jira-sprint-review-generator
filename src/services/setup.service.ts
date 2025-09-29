import fs from 'fs';
import { Config, ConfigurationError } from '../types';
import { ValidationUtils } from '../utils/validation.js';
import { TerminalUI } from '../utils/terminal-ui.js';
import { ConfigurationService } from './configuration.service.js';

export class SetupService {
  private static readonly TEMPLATE_FILE = 'template.txt';

  // Sample values that indicate the user hasn't set up their config yet
  private static readonly SAMPLE_VALUES = {
    domain: 'your-company',
    email: 'your-email@company.com',
    api_token: 'your-api-token'
  };

  static async initializeApp(): Promise<Config> {
    TerminalUI.header('🚀 JIRA SPRINT REVIEW GENERATOR');
    TerminalUI.info('Checking your setup...\n');

    try {
      if (!ConfigurationService.exists()) {
        TerminalUI.info('First time setup needed!');
        return await this.runFirstTimeSetup();
      }

      // Config exists - check if it's properly configured
      const config = await ConfigurationService.load();

      if (this.needsConfiguration(config)) {
        TerminalUI.info('Found configuration file, but it needs your Jira details.');
        return await this.updateConfiguration(config);
      }

      // Config is good - just use it
      TerminalUI.success('Configuration looks good! Starting...\n');
      return config;

    } catch (error) {
      throw new ConfigurationError(`Setup failed: ${(error as Error).message}`);
    }
  }

  private static needsConfiguration(config: Config): boolean {
    // Check if any jira values are still sample values
    return (
      config.jira.domain === this.SAMPLE_VALUES.domain ||
      config.jira.email === this.SAMPLE_VALUES.email ||
      config.jira.api_token === this.SAMPLE_VALUES.api_token ||
      !config.jira.domain?.trim() ||
      !config.jira.email?.trim() ||
      !config.jira.api_token?.trim()
    );
  }

  private static async runFirstTimeSetup(): Promise<Config> {
    TerminalUI.info('🎯 First time setup! I need your Jira details:\n');

    let domain: string;
    do {
      domain = await TerminalUI.askQuestion(
        '1️⃣  Company name (from your Jira URL like "mycompany.atlassian.net"): '
      );
      domain = domain.trim().replace(/\.atlassian\.net.*$/i, '');
      if (!domain) {
        TerminalUI.warning('   Please enter your company name (just the part before .atlassian.net)');
      } else if (domain.includes('.')) {
        TerminalUI.warning('   Just enter the company name, not the full URL (e.g. "mycompany" not "mycompany.atlassian.net")');
        domain = '';
      }
    } while (!domain);

    let email: string;
    do {
      email = await TerminalUI.askQuestion('2️⃣  Your Jira email: ');
      email = email.trim();
      if (!email || !ValidationUtils.isValidEmail(email)) {
        TerminalUI.warning('   Please enter a valid email address');
      }
    } while (!email || !ValidationUtils.isValidEmail(email));

    TerminalUI.info('\n3️⃣  Get your API token:');
    TerminalUI.info('   🔗 Visit: https://id.atlassian.com/manage-profile/security/api-tokens');
    TerminalUI.info('   ➕ Click "Create API token", give it any name, copy the token\n');

    let apiToken: string;
    do {
      apiToken = await TerminalUI.askQuestion('    Paste your API token: ');
      apiToken = apiToken.trim();
      if (!apiToken) {
        TerminalUI.warning('   API token is required to connect to Jira');
      }
    } while (!apiToken);

    let projectKey: string;
    do {
      projectKey = await TerminalUI.askQuestion(
        '4️⃣  Project code (from ticket numbers like "ABC-123", enter "ABC"): '
      );
      projectKey = projectKey.toUpperCase().trim();
      if (!projectKey || !/^[A-Z]{1,10}$/.test(projectKey)) {
        TerminalUI.warning('   Project code must be 1-10 uppercase letters (like "ABC" or "PROJECT")');
      }
    } while (!projectKey || !/^[A-Z]{1,10}$/.test(projectKey));

    const config = this.createConfig(domain, email, apiToken, projectKey);

    ConfigurationService.save(config);
    this.createDefaultTemplate();

    TerminalUI.success('\n✅ Setup complete! Your settings are saved.\n');
    return config;
  }

  private static async updateConfiguration(existingConfig: Config): Promise<Config> {
    TerminalUI.info('🔧 Updating your Jira details:\n');

    let domain = existingConfig.jira.domain;
    if (domain === this.SAMPLE_VALUES.domain || !domain?.trim()) {
      do {
        domain = await TerminalUI.askQuestion(
          '🏢 Company name (from your Jira URL): '
        );
        domain = domain.trim().replace(/\.atlassian\.net.*$/i, '');
        if (!domain) {
          TerminalUI.warning('   Please enter your company name');
        } else if (domain.includes('.')) {
          TerminalUI.warning('   Just enter the company name, not the full URL');
          domain = '';
        }
      } while (!domain);
    }

    let email = existingConfig.jira.email;
    if (email === this.SAMPLE_VALUES.email || !email?.trim()) {
      do {
        email = await TerminalUI.askQuestion('📧 Your Jira email: ');
        email = email.trim();
        if (!email || !ValidationUtils.isValidEmail(email)) {
          TerminalUI.warning('   Please enter a valid email address');
        }
      } while (!email || !ValidationUtils.isValidEmail(email));
    }

    let apiToken = existingConfig.jira.api_token;
    if (apiToken === this.SAMPLE_VALUES.api_token || !apiToken?.trim()) {
      TerminalUI.info('\n🔑 Get your API token:');
      TerminalUI.info('   🔗 Visit: https://id.atlassian.com/manage-profile/security/api-tokens');
      do {
        apiToken = await TerminalUI.askQuestion('    Paste your API token: ');
        apiToken = apiToken.trim();
        if (!apiToken) {
          TerminalUI.warning('   API token is required');
        }
      } while (!apiToken);
    }

    let projectKey = existingConfig.jira.project_key;
    if (!projectKey?.trim()) {
      do {
        projectKey = await TerminalUI.askQuestion(
          '📋 Project code (like "ABC" from "ABC-123"): '
        );
        projectKey = projectKey.toUpperCase().trim();
        if (!projectKey || !/^[A-Z]{1,10}$/.test(projectKey)) {
          TerminalUI.warning('   Project code must be 1-10 uppercase letters');
        }
      } while (!projectKey || !/^[A-Z]{1,10}$/.test(projectKey));
    }

    const updatedConfig = {
      ...existingConfig,
      jira: {
        domain,
        email,
        api_token: apiToken,
        project_key: projectKey,
        sprint_filter: existingConfig.jira.sprint_filter || {
          enabled: true,
          current_sprint_only: true
        }
      }
    };

    ConfigurationService.save(updatedConfig);
    TerminalUI.success('\n✅ Configuration updated!\n');
    return updatedConfig;
  }

  private static createConfig(domain: string, email: string, apiToken: string, projectKey: string): Config {
    return {
      jira: {
        domain,
        email,
        api_token: apiToken,
        project_key: projectKey,
        sprint_filter: {
          enabled: true,
          current_sprint_only: true
        }
      },
      demos: {
        public: {
          statuses: ['Done']
        },
        internal: {
          bugs: {
            statuses: ['QA'],
            issue_types: ['Bug', 'bug']
          },
          documentation: {
            statuses: ['Code Review', 'Documentation'],
            keywords: [
              'research', 'document', 'documentation', 'investigate', 'analysis',
              'study', 'proposal', 'explore', 'poc', 'proof of concept', 'spike'
            ]
          }
        }
      },
      output: {
        use_short_names: true,
        show_status: true,
        save_to_file: true,
        copy_to_clipboard: true,
        filename_pattern: 'sprint-review-{date}.md'
      },
      template_file: this.TEMPLATE_FILE
    };
  }

  private static createDefaultTemplate(): void {
    if (!fs.existsSync(this.TEMPLATE_FILE)) {
      const defaultTemplate = `Hi All

Here is the suggested Agenda for tomorrow's Sprint Review - please let me know what you think.
Additionally, if there were any tickets completed in previous Sprints that I missed, please feel free to add them below.

**Public**:
{PUBLIC_TICKETS}

**Internal**:
{INTERNAL_TICKETS}

Please review the agenda and let me know if it looks correct, thanks.
`;

      fs.writeFileSync(this.TEMPLATE_FILE, defaultTemplate);
    }
  }

}