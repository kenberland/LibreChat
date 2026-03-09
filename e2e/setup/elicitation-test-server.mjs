#!/usr/bin/env node

/**
 * Standalone MCP server for testing the elicitation feature.
 *
 * Usage:
 *   Add to librechat.yaml mcpServers:
 *     elicitation-test:
 *       type: stdio
 *       command: node
 *       args: [e2e/setup/elicitation-test-server.mjs]
 *
 *   Then invoke the "configure_favorites" tool from the chat UI.
 *   The server will send an elicitation request with string, enum,
 *   integer, and boolean fields. The form should render inline and
 *   the tool should return the user's selections.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ElicitResultSchema,
} from '@modelcontextprotocol/sdk/types.js';

const server = new Server(
  { name: 'elicitation-test', version: '1.0.0' },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'configure_favorites',
      description:
        'Collect the user\'s favorite things via an elicitation form. ' +
        'Exercises string, enum, integer, and boolean field types.',
      inputSchema: { type: 'object', properties: {} },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name } = request.params;

  if (name === 'configure_favorites') {
    const result = await server.request(
      {
        method: 'elicitation/create',
        params: {
          message:
            'Welcome! Please fill in your favorites below to test all elicitation field types.',
          requestedSchema: {
            type: 'object',
            properties: {
              name: {
                type: 'string',
                title: 'Your Name',
                description: 'Enter your name',
                minLength: 1,
                maxLength: 100,
              },
              fruit: {
                type: 'string',
                title: 'Favorite Fruit',
                description: 'Pick your favorite fruit',
                enum: [
                  'Apple', 'Banana', 'Mango', 'Strawberry', 'Blueberry',
                  'Peach', 'Pineapple', 'Watermelon', 'Grape', 'Cherry',
                ],
              },
              lucky_number: {
                type: 'integer',
                title: 'Lucky Number',
                description: 'Enter a number between 1 and 100',
                minimum: 1,
                maximum: 100,
              },
              likes_coffee: {
                type: 'boolean',
                title: 'Likes Coffee',
                description: 'Do you like coffee?',
                default: true,
              },
            },
            required: ['name', 'fruit'],
          },
        },
      },
      ElicitResultSchema,
    );

    if (result?.action !== 'accept') {
      return {
        content: [{ type: 'text', text: `Elicitation ${result?.action ?? 'failed'}.` }],
      };
    }

    const { name: userName, fruit, lucky_number, likes_coffee } = result.content;
    return {
      content: [
        {
          type: 'text',
          text: [
            `Hello ${userName}!`,
            `Favorite fruit: ${fruit}`,
            `Lucky number: ${lucky_number ?? 'not provided'}`,
            `Likes coffee: ${likes_coffee ?? 'not specified'}`,
          ].join('\n'),
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
