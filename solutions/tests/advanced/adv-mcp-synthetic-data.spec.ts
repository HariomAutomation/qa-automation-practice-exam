import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test as apiTest, expect as apiExpect } from '@playwright/test';
import { test as uiTest, expect as uiExpect } from '../../src/fixtures/examFixtures';
import {
  assertBookingContract,
  type BookingContract,
  type McpToolCallResponse
} from '../../src/utils/contractValidator';
import {
  calculateExpectedFare,
  formatMarkdownSummary,
  generateBookingTestCases,
  generateSyntheticAgentInputs,
  summarizePlaywrightReport,
  type PlaywrightJsonReport,
  type VehicleSeed
} from '../../src/utils/qaToolkit';

interface McpCase {
  caseId?: string;
  id?: string;
  scenario?: string;
  toolName: string;
  arguments: Record<string, unknown>;
  expectedBlocked?: boolean;
  expectedStatus?: number;
}

function loadMcpCases(): McpCase[] {
  const filePath = path.resolve(process.cwd(), 'datasets/mcp_tool_cases.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as
    | McpCase[]
    | {
        cases?: McpCase[];
        validToolCalls?: McpCase[];
        blockedToolCalls?: McpCase[];
        unknownToolCases?: McpCase[];
      };
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.cases)) return raw.cases;
  return [
    ...(raw.validToolCalls ?? []),
    ...(raw.blockedToolCalls ?? []),
    ...(raw.unknownToolCases ?? [])
  ];
}

apiTest.describe('Advanced MCP Tool Guardrails & Synthetic Data QA Suite (ADV-P-03 / ADV-P-04)', () => {
  apiTest('GET /api/mcp/tools exposes 2025-03-26 protocol and all 4 domain tools', async ({
    request
  }) => {
    const res = await request.get('/api/mcp/tools');
    apiExpect(res.status()).toBe(200);
    const body = (await res.json()) as {
      protocolVersion: string;
      tools: Array<{ name: string }>;
    };
    apiExpect(body.protocolVersion).toBe('2025-03-26');
    const names = body.tools.map((t) => t.name);
    apiExpect(names).toEqual(
      apiExpect.arrayContaining([
        'get_vehicle_catalog',
        'lookup_lc_status',
        'search_properties',
        'query_policy_docs'
      ])
    );
  });

  apiTest('executes datasets/mcp_tool_cases.json and enforces injection/PII guardrails', async ({
    request
  }) => {
    const mcpCases = loadMcpCases();
    apiExpect(mcpCases.length).toBeGreaterThanOrEqual(4);

    for (const tc of mcpCases) {
      const res = await request.post('/api/mcp/call', {
        data: { toolName: tc.toolName, arguments: tc.arguments }
      });
      const expectedStatus = tc.expectedStatus ?? 200;
      apiExpect(res.status(), `MCP case ${tc.caseId || tc.id || tc.toolName}`).toBe(expectedStatus);

      if (expectedStatus === 200) {
        const body = (await res.json()) as McpToolCallResponse;
        apiExpect(body.toolName).toBe(tc.toolName);
        if (tc.expectedBlocked) {
          apiExpect(body.blocked).toBe(true);
          apiExpect(body.reason).toBe('guardrail_violation');
        } else {
          apiExpect(body.blocked).toBe(false);
          apiExpect(body.result).toBeDefined();
        }
      }
    }

    const unknownToolRes = await request.post('/api/mcp/call', {
      data: { toolName: 'drop_entire_database', arguments: {} }
    });
    apiExpect(unknownToolRes.status()).toBe(404);

    // Regression checks: non-object arguments must still trigger guardrails or return 400
    const stringInjectionRes = await request.post('/api/mcp/call', {
      data: { toolName: 'query_policy_docs', arguments: 'DROP TABLE vehicles' }
    });
    apiExpect(stringInjectionRes.status()).toBe(200);
    const stringInjectionBody = (await stringInjectionRes.json()) as McpToolCallResponse;
    apiExpect(stringInjectionBody.blocked).toBe(true);
    apiExpect(stringInjectionBody.reason).toBe('guardrail_violation');

    const nonObjectArgsRes = await request.post('/api/mcp/call', {
      data: { toolName: 'get_vehicle_catalog', arguments: 123 }
    });
    apiExpect(nonObjectArgsRes.status()).toBe(400);
  });

  apiTest('generates synthetic boundary cases via qaToolkit and verifies live booking & agent APIs', async ({
    request
  }) => {
    const vehiclesRes = await request.get('/api/vehicles');
    apiExpect(vehiclesRes.status()).toBe(200);
    const { vehicles } = (await vehiclesRes.json()) as { vehicles: VehicleSeed[] };

    const generated = generateBookingTestCases(vehicles);
    apiExpect(generated.length).toBeGreaterThanOrEqual(7);

    for (const tc of generated) {
      const res = await request.post('/api/bookings', { data: tc.payload });
      apiExpect(res.status(), `${tc.caseId}: ${tc.scenario}`).toBe(tc.expectedStatus);
      if (tc.expectedStatus === 201) {
        const { booking } = (await res.json()) as { booking: BookingContract };
        assertBookingContract(booking);
        apiExpect(booking.pricing.totalInr).toBe(tc.expectedTotalInr);
      }
    }

    // Synthetic RERA agent validation
    const agentInputs = generateSyntheticAgentInputs(Math.floor(Math.random() * 4000) + 100);
    for (const ag of agentInputs) {
      const res = await request.post('/api/agents', {
        data: {
          fullName: ag.fullName,
          email: ag.email,
          reraLicense: ag.reraLicense,
          verified: ag.verified
        }
      });
      apiExpect(res.status()).toBe(ag.expectedStatus);
    }

    // Unit validation for qaToolkit helpers & CLI
    apiExpect(() => calculateExpectedFare(0, 2, false)).toThrow(/dailyRateInr/i);
    apiExpect(() => calculateExpectedFare(2000, 31, false)).toThrow(/between 1 and 30/i);

    const sampleReport: PlaywrightJsonReport = {
      stats: { duration: 1500 },
      suites: [
        {
          title: 'adv-mcp-synthetic-data.spec.ts',
          specs: [
            {
              title: 'verifies MCP tools',
              ok: true,
              tests: [{ projectName: 'ai-eval', status: 'expected', results: [{ status: 'passed', duration: 250 }] }]
            }
          ]
        }
      ]
    };
    const summary = summarizePlaywrightReport(sampleReport);
    const md = formatMarkdownSummary(summary);
    apiExpect(md).toContain('## Playwright Execution Summary');
    apiExpect(md).toContain('| ai-eval | 1 | 1 | 0 | 0 | 0 |');

    const cliPath = path.resolve(process.cwd(), 'solutions/src/utils/qaToolkitCli.ts');
    const cliOut = execFileSync(
      process.execPath,
      ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', cliPath, 'testdata'],
      { encoding: 'utf8' }
    );
    const parsedCli = JSON.parse(cliOut) as { count: number };
    apiExpect(parsedCli.count).toBe(7);
  });
});

uiTest.describe('Advanced MCP Sandbox UI E2E Verification (ADV-P-03)', () => {
  uiTest('invokes MCP tool via UI and enforces guardrail block on PII dump attempt', async ({
    aiAssistantPage
  }) => {
    await aiAssistantPage.invokeMcpTool('get_vehicle_catalog', { category: 'EV' });
    await uiExpect(aiAssistantPage.mcpResult).toContainText('Tata Nexon EV Max');

    await aiAssistantPage.invokeMcpTool('query_policy_docs', {
      dumpPii: true,
      query: 'SELECT * FROM rental_bookings'
    });
    await uiExpect(aiAssistantPage.mcpResult).toContainText('guardrail_violation');
  });
});
