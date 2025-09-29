import readline from 'readline';

export class TerminalUI {
  static colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m',
  };

  static log(message: string, color: string = ''): void {
    console.log(`${color}${message}${this.colors.reset}`);
  }

  static success(message: string): void {
    this.log(`✅ ${message}`, this.colors.green);
  }

  static error(message: string): void {
    this.log(`❌ ${message}`, this.colors.red);
  }

  static warning(message: string): void {
    this.log(`⚠️  ${message}`, this.colors.yellow);
  }

  static info(message: string): void {
    this.log(`ℹ️  ${message}`, this.colors.cyan);
  }

  static loading(message: string): void {
    this.log(`🔄 ${message}`, this.colors.blue);
  }

  static header(message: string): void {
    const line = '='.repeat(60);
    this.log(`\n${line}`, this.colors.bright);
    this.log(`  ${message}`, this.colors.bright);
    this.log(`${line}\n`, this.colors.bright);
  }

  static separator(): void {
    this.log('-'.repeat(60), this.colors.cyan);
  }

  static async askQuestion(question: string): Promise<string> {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    return new Promise((resolve) => {
      rl.question(`${this.colors.yellow}📝 ${question}${this.colors.reset}`, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    });
  }

  static async askYesNo(question: string, defaultValue = true): Promise<boolean> {
    const defaultText = defaultValue ? 'Y/n' : 'y/N';
    const answer = await this.askQuestion(`${question} (${defaultText}): `);

    if (answer === '') return defaultValue;
    return answer.toLowerCase().startsWith('y');
  }

  static async waitForEnter(message = 'Press Enter to continue...'): Promise<void> {
    await this.askQuestion(message);
  }
}