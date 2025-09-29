import { Config, JiraTicket, CategorizationResult } from '../types';

export class TicketClassificationService {
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  categorizeTickets(tickets: JiraTicket[]): CategorizationResult {
    const publicTickets: JiraTicket[] = [];
    const internalTickets: JiraTicket[] = [];

    // Get all tickets that should be included in demos
    const allDemoStatuses = [
      ...this.config.demos.public.statuses,
      ...this.config.demos.internal.bugs.statuses,
      ...this.config.demos.internal.documentation.statuses
    ];

    const demoTickets = tickets.filter(ticket =>
      allDemoStatuses.includes(ticket.fields.status.name) &&
      !this.isDeletedUserTicket(ticket) &&
      !this.isIgnoredTicket(ticket)
    );

    demoTickets.forEach(ticket => {
      const status = ticket.fields.status.name;

      // Simple logic: if status is in public list AND it's not internal work, it's public
      if (this.config.demos.public.statuses.includes(status) && !this.isInternalWork(ticket)) {
        publicTickets.push(ticket);
      } else {
        internalTickets.push(ticket);
      }
    });

    // Sort tickets by assignee name
    const sortByAssignee = (a: JiraTicket, b: JiraTicket) => {
      const nameA = a.fields.assignee?.displayName || 'Unassigned';
      const nameB = b.fields.assignee?.displayName || 'Unassigned';
      return nameA.localeCompare(nameB);
    };

    publicTickets.sort(sortByAssignee);
    internalTickets.sort(sortByAssignee);

    // Format tickets after sorting
    const formattedPublicTickets = publicTickets.map(ticket => this.formatTicket(ticket));
    const formattedInternalTickets = internalTickets.map(ticket => this.formatTicket(ticket));

    return {
      publicTickets: formattedPublicTickets,
      internalTickets: formattedInternalTickets
    };
  }


  private isDeletedUserTicket(ticket: JiraTicket): boolean {
    const assigneeName = ticket.fields.assignee?.displayName;

    // Check if assignee is null (deleted account) or has "Former" in the name
    if (!assigneeName || assigneeName.toLowerCase().includes('former')) {
      return true;
    }

    return false;
  }

  private isIgnoredTicket(ticket: JiraTicket): boolean {
    const ignoreConfig = this.config.ignore;
    if (!ignoreConfig) return false;

    // Check if ticket key is in ignore list
    if (ignoreConfig.ticket_keys?.includes(ticket.key)) {
      return true;
    }

    // Check if assignee is in ignore list
    const assigneeName = ticket.fields.assignee?.displayName;
    if (assigneeName && ignoreConfig.assignees?.some(ignoredAssignee =>
      assigneeName.toLowerCase().includes(ignoredAssignee.toLowerCase())
    )) {
      return true;
    }

    // Check if summary or description contains ignored keywords
    const summary = ticket.fields.summary.toLowerCase();
    const description = (ticket.fields.description || '').toString().toLowerCase();

    if (ignoreConfig.keywords?.some(keyword => {
      const lowerKeyword = keyword.toLowerCase();
      return summary.includes(lowerKeyword) || description.includes(lowerKeyword);
    })) {
      return true;
    }

    return false;
  }

  private isInternalWork(ticket: JiraTicket): boolean {
    const status = ticket.fields.status.name;
    const summary = ticket.fields.summary.toLowerCase();
    const description = (ticket.fields.description || '').toString().toLowerCase();
    const issueType = ticket.fields.issuetype.name;

    // Bug workflow: Only show bugs when they're in QA status (fixed and ready to demo)
    if (this.config.demos.internal.bugs.issue_types.some(type =>
      issueType.toLowerCase() === type.toLowerCase()
    )) {
      return this.config.demos.internal.bugs.statuses.includes(status);
    }

    // Documentation/Research workflow: Show when in Code Review or later statuses
    if (this.config.demos.internal.documentation.statuses.includes(status)) {
      const hasDocumentationKeywords = this.config.demos.internal.documentation.keywords
        .some(keyword => {
          const lowerKeyword = keyword.toLowerCase();
          return summary.includes(lowerKeyword) || description.includes(lowerKeyword);
        });

      return hasDocumentationKeywords;
    }

    return false;
  }

  formatTicket(ticket: JiraTicket): string {
    const fullName = ticket.fields.assignee?.displayName || 'Unassigned';
    const assigneeName = this.config.output.use_short_names
      ? this.getFirstName(fullName)
      : fullName;
    const ticketKey = ticket.key;
    const title = ticket.fields.summary;
    const status = this.config.output.show_status
      ? ` (${ticket.fields.status.name})`
      : '';

    return `${assigneeName} - ${ticketKey} ${title}${status}`;
  }

  private getFirstName(fullName: string): string {
    const parts = fullName.trim().split(' ');
    return parts[0] || fullName;
  }

  getCategorizeStats(tickets: JiraTicket[]): {
    total: number;
    public: number;
    internal: number;
    byStatus: Record<string, number>;
  } {
    const stats = {
      total: tickets.length,
      public: 0,
      internal: 0,
      byStatus: {} as Record<string, number>
    };

    tickets.forEach(ticket => {
      const status = ticket.fields.status.name;
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;

      // Skip deleted user tickets and ignored tickets for categorization stats
      if (!this.isDeletedUserTicket(ticket) && !this.isIgnoredTicket(ticket)) {
        // Use same logic as categorizeTickets
        if (this.config.demos.public.statuses.includes(status) && !this.isInternalWork(ticket)) {
          stats.public++;
        } else {
          stats.internal++;
        }
      }
    });

    return stats;
  }

  // Helper method to suggest if a ticket might be internal work
  suggestInternalWork(ticket: JiraTicket): {
    isLikelyInternal: boolean;
    reasons: string[];
  } {
    const reasons: string[] = [];
    const summary = ticket.fields.summary.toLowerCase();
    const description = (ticket.fields.description || '').toString().toLowerCase();
    const issueType = ticket.fields.issuetype.name.toLowerCase();

    if (issueType.includes('bug')) {
      reasons.push('Issue type contains "bug"');
    }

    if (['task', 'technical task', 'spike', 'sub-task'].some(type =>
        issueType.includes(type.toLowerCase()))) {
      reasons.push(`Issue type is "${ticket.fields.issuetype.name}"`);
    }

    const matchedKeywords = this.config.demos.internal.documentation.keywords.filter(keyword => {
      const lowerKeyword = keyword.toLowerCase();
      return summary.includes(lowerKeyword) || description.includes(lowerKeyword);
    });

    if (matchedKeywords.length > 0) {
      reasons.push(`Contains keywords: ${matchedKeywords.join(', ')}`);
    }

    return {
      isLikelyInternal: reasons.length > 0,
      reasons
    };
  }
}