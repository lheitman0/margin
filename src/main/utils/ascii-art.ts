/**
 * ASCII Art for loading animation
 */

const MARGIN_LOGO = `
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║     ███╗   ███╗ █████╗ ██████╗  ██████╗ ██╗███╗   ██╗     ║
║     ████╗ ████║██╔══██╗██╔══██╗██╔════╝ ██║████╗  ██║     ║
║     ██╔████╔██║███████║██████╔╝██║  ███╗██║██╔██╗ ██║     ║
║     ██║╚██╔╝██║██╔══██║██╔══██╗██║   ██║██║██║╚██╗██║     ║
║     ██║ ╚═╝ ██║██║  ██║██║  ██║╚██████╔╝██║██║ ╚████║     ║
║     ╚═╝     ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝ ╚═╝╚═╝  ╚═══╝     ║
║                                                           ║
║            The Terminal Native Reading Companion          ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
`;

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export class LoadingAnimation {
  private frameIndex = 0;
  private interval: NodeJS.Timeout | null = null;
  private currentMessage = '';

  /**
   * Show the margin logo
   */
  showLogo(): void {
    console.log(MARGIN_LOGO);
  }

  /**
   * Start the loading animation
   */
  start(message: string): void {
    this.currentMessage = message;
    this.frameIndex = 0;

    // Clear console and show logo
    console.clear();
    this.showLogo();

    // Start spinner
    this.interval = setInterval(() => {
      const frame = SPINNER_FRAMES[this.frameIndex];
      process.stdout.write(`\r${frame} ${this.currentMessage}...`);
      this.frameIndex = (this.frameIndex + 1) % SPINNER_FRAMES.length;
    }, 80);
  }

  /**
   * Update the loading message
   */
  updateMessage(message: string): void {
    this.currentMessage = message;
  }

  /**
   * Stop the loading animation
   */
  stop(finalMessage?: string): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }

    if (finalMessage) {
      process.stdout.write(`\r${finalMessage}\n`);
    } else {
      process.stdout.write('\n');
    }
  }

  /**
   * Show a success message
   */
  success(message: string): void {
    console.log(`${message}`);
  }

  /**
   * Show an error message
   */
  error(message: string): void {
    console.error(`ERROR: ${message}`);
  }

  /**
   * Show an info message
   */
  info(message: string): void {
    console.log(`INFO: ${message}`);
  }
}

/**
 * Simple console output for steps
 */
export function logStep(step: string, details?: string): void {
  console.log(`\nSTEP: ${step}`);
  if (details) {
    console.log(`   ${details}`);
  }
}

