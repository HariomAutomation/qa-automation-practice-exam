import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * Page Object Model for Domain 4: AI RAG Policy Assistant & MCP Tool Sandbox (panel-ai-mcp).
 */
export class AiAssistantPage extends BasePage {
  readonly panel: Locator;
  readonly ragInput: Locator;
  readonly ragSubmitBtn: Locator;
  readonly ragResult: Locator;
  readonly ragAnswer: Locator;
  readonly ragCitations: Locator;
  readonly ragError: Locator;
  readonly mcpToolSelect: Locator;
  readonly mcpArgsInput: Locator;
  readonly mcpCallBtn: Locator;
  readonly mcpResult: Locator;

  constructor(page: Page) {
    super(page);
    this.panel = page.getByTestId('panel-ai-mcp');
    this.ragInput = page.getByTestId('rag-input');
    this.ragSubmitBtn = page.getByTestId('rag-submit');
    this.ragResult = page.getByTestId('rag-result');
    this.ragAnswer = page.getByTestId('rag-answer');
    this.ragCitations = page.getByTestId('rag-citation');
    this.ragError = page.getByTestId('rag-error');
    this.mcpToolSelect = page.getByTestId('mcp-tool-select');
    this.mcpArgsInput = page.getByTestId('mcp-args-input');
    this.mcpCallBtn = page.getByTestId('mcp-call-btn');
    this.mcpResult = page.getByTestId('mcp-result');
  }

  async open(): Promise<void> {
    await this.navigateTo('/');
    await this.openTab('nav-ai-mcp');
    await expect(this.panel).toBeVisible();
    await expect(this.ragInput).toBeVisible();
  }

  async askPolicyAssistant(question: string): Promise<void> {
    await this.ragInput.fill(question);
    await this.ragSubmitBtn.click();
    await expect(this.ragAnswer).toBeVisible();
  }

  async invokeMcpTool(toolName: string, argsObj: Record<string, unknown>): Promise<void> {
    await this.mcpToolSelect.selectOption(toolName);
    await this.mcpArgsInput.fill(JSON.stringify(argsObj));
    await this.mcpCallBtn.click();
    await expect(this.mcpResult).not.toBeEmpty();
  }
}
