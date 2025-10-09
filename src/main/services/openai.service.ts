import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';

// Polyfill for File API (required for OpenAI SDK on Node < 20)
if (typeof globalThis.File === 'undefined') {
  // @ts-ignore
  globalThis.File = require('node:buffer').File;
}

/**
 * OpenAI Service
 * Handles all interactions with OpenAI API for assistants, vector stores, and files
 */
export class OpenAIService {
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey });
  }

  /**
   * Upload a file to OpenAI for use with assistants
   */
  async uploadFile(filePath: string): Promise<string> {
    const fileName = path.basename(filePath);

    console.log(`Uploading ${fileName} to OpenAI...`);

    // Use fs.createReadStream for Node.js
    const file = await this.client.files.create({
      file: fs.createReadStream(filePath),
      purpose: 'assistants',
    });

    console.log(`File uploaded: ${file.id}`);
    return file.id;
  }

  /**
   * Create a vector store
   */
  async createVectorStore(name: string): Promise<string> {
    console.log(`Creating vector store: ${name}`);

    // Vector stores are accessed directly, not under beta
    const vectorStore = await (this.client as any).vectorStores.create({
      name,
    });

    console.log(`Vector store created: ${vectorStore.id}`);
    return vectorStore.id;
  }

  /**
   * Add files to vector store and wait for processing
   * THIS IS THE SLOW STEP - shows loading animation
   */
  async addFilesToVectorStore(
    vectorStoreId: string,
    fileIds: string[]
  ): Promise<void> {
    console.log(`Adding ${fileIds.length} file(s) to vector store...`);
    console.log(`Processing embeddings (this may take a moment)...`);

    // Vector stores are accessed directly, not under beta
    await (this.client as any).vectorStores.fileBatches.createAndPoll(
      vectorStoreId,
      { file_ids: fileIds }
    );

    console.log(`Files added and processed`);
  }

  /**
   * Create an assistant with file search capability
   */
  async createAssistant(params: {
    name: string;
    instructions: string;
    model: string;
    vectorStoreId: string;
  }): Promise<string> {
    console.log(`Creating assistant: ${params.name}`);

    const assistant = await this.client.beta.assistants.create({
      name: params.name,
      instructions: params.instructions,
      model: params.model,
      tools: [{ type: 'file_search' }],
      tool_resources: {
        file_search: {
          vector_store_ids: [params.vectorStoreId],
        },
      },
    });

    console.log(`Assistant created: ${assistant.id}`);
    return assistant.id;
  }

  /**
   * Create a thread for conversations
   */
  async createThread(): Promise<string> {
    console.log(`Creating conversation thread...`);

    const thread = await this.client.beta.threads.create();

    console.log(`Thread created: ${thread.id}`);
    return thread.id;
  }

  /**
   * Send a message and get a response
   */
  async sendMessage(params: {
    threadId: string;
    assistantId: string;
    message: string;
    currentPage?: number;
  }): Promise<string> {
    // Add user message to thread
    await this.client.beta.threads.messages.create(params.threadId, {
      role: 'user',
      content: params.message,
    });

    // Run the assistant
    const run = await this.client.beta.threads.runs.createAndPoll(
      params.threadId,
      {
        assistant_id: params.assistantId,
        // Optional: include current page in additional instructions
        additional_instructions: params.currentPage
          ? `The user is currently on page ${params.currentPage}.`
          : undefined,
      }
    );

    // Check if run completed successfully
    if (run.status !== 'completed') {
      console.error('Run status:', run.status);
      console.error('Run details:', JSON.stringify(run, null, 2));
      
      // Check for specific error details
      if (run.last_error) {
        console.error('Last error:', run.last_error);
        throw new Error(`Assistant run failed: ${run.last_error.message || run.status}`);
      }
      
      throw new Error(`Assistant run failed with status: ${run.status}`);
    }

    // Get the assistant's response
    const messages = await this.client.beta.threads.messages.list(
      params.threadId
    );

    const lastMessage = messages.data[0];
    if (lastMessage.role === 'assistant') {
      const content = lastMessage.content[0];
      if (content.type === 'text') {
        return content.text.value;
      }
    }

    throw new Error('No assistant response found');
  }

  /**
   * Get the default assistant instructions
   */
  static getDefaultInstructions(bookTitle: string): string {
    return `You are a helpful reading companion assistant. The user is reading "${bookTitle}" 
which has been uploaded to your knowledge base. Your role is to:

- Answer questions about the book's content
- Explain difficult concepts or passages
- Provide context and analysis
- Help with comprehension and deeper understanding

Always use the file_search tool to find relevant information from the book before answering.
Be concise but thorough. Use the book's actual content to support your answers. 
If you're unsure about something, say so rather than guessing.`;
  }
}

