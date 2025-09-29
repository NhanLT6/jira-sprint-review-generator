import { TerminalUI } from './utils/terminal-ui.js';
import { ErrorHandler } from './utils/error-handler.js';
import { SetupService } from './services/setup.service.js';
import { JiraApiService } from './services/jira-api.service.js';
import { TicketClassificationService } from './services/ticket-classification.service.js';
import { AgendaGenerationService } from './services/agenda-generation.service.js';

export class SprintReviewApp {
  async run(): Promise<void> {
    try {
      // 1. Setup & Configuration
      const config = await SetupService.initializeApp();

      // 2. Initialize Services
      const jiraService = new JiraApiService(config);
      const classificationService = new TicketClassificationService(config);
      const agendaService = await AgendaGenerationService.create(config);

      // 3. Test Jira Connection
      await jiraService.testConnectionWithRetry();

      // 4. Generate Sprint Review
      TerminalUI.separator();
      TerminalUI.loading('Fetching tickets from Jira...');

      const tickets = await jiraService.searchTickets();
      TerminalUI.success(`Found ${tickets.length} tickets`);

      // Debug: Show all fetched tickets in formatted form
      TerminalUI.header('🎫 ALL FETCHED TICKETS');
      tickets.forEach(ticket => {
        const formatted = classificationService.formatTicket(ticket);
        const status = ticket.fields.status.name;
        const issueType = ticket.fields.issuetype.name;
        console.log(`• ${formatted} [${status}] [${issueType}]`);
      });
      TerminalUI.separator();

      TerminalUI.loading('Categorizing tickets...');
      const stats = classificationService.getCategorizeStats(tickets);
      TerminalUI.info(`Status breakdown: ${Object.entries(stats.byStatus)
        .map(([status, count]) => `${status}: ${count}`)
        .join(', ')}`);

      const { publicTickets, internalTickets } = classificationService.categorizeTickets(tickets);
      TerminalUI.success(`Categorized: ${publicTickets.length} public, ${internalTickets.length} internal`);

      const agenda = await agendaService.generateAgenda(publicTickets, internalTickets);

      // 5. Output Results
      TerminalUI.header('📄 GENERATED AGENDA');
      console.log(agenda);
      TerminalUI.separator();

      await agendaService.saveAndOutput(agenda);

      // 6. Complete
      TerminalUI.success('All done! 🎉');
      await TerminalUI.waitForEnter('\nPress Enter to exit...');

    } catch (error) {
      ErrorHandler.handleFatalError(error as Error);
      await TerminalUI.waitForEnter('\nPress Enter to exit...');
      process.exit(1);
    }
  }

}