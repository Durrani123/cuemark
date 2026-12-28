// Stands in for AI Wallet: answers each chat with the next step of a script, and keeps what the page sent it. The
// SDK, its tool loop, the approval cards and the page's own tools all run for real.

import type { Page } from '@playwright/test';

export interface Step {
  text?: string;
  calls?: { name: string; arguments: Record<string, unknown> }[];
}

interface Message { role: string; content: string | { type: string; text?: string; url?: string }[] }

export async function playWallet(page: Page, steps: Step[]) {
  await page.addInitScript((script) => {
    const chats: unknown[] = [];
    const link = {
      connected: true, providerName: 'Claude', model: 'played', reads: { image: true, pdf: true }, toolImages: true,
    };
    Object.assign(window, {
      playedChats: chats,
      aiwallet: {
        isAIWallet: true,
        host: 'extension',
        onLink: () => () => undefined,
        request: async (method: string, params: unknown, onEvent?: (event: unknown) => void) => {
          if (method !== 'chat') {
            return method === 'status' || method === 'connect' ? link : {};
          }
          const { text = '', calls = [] } = script[chats.length] ?? { text: 'The script is over.' };
          chats.push(params);
          onEvent?.({ kind: 'start', providerName: 'Claude', model: 'played' });
          if (text) {
            onEvent?.({ kind: 'text', delta: text });
          }
          const toolCalls = calls.map((call, index) => ({ id: `call-${chats.length}-${index}`, ...call }));
          return {
            message: { role: 'assistant', content: text, ...(calls.length && { toolCalls }) },
            finishReason: calls.length ? 'toolCalls' : 'stop',
            model: 'played',
          };
        },
      },
    });
  }, steps);
}

export const sentMessages = (page: Page, chat: number): Promise<Message[]> =>
  page.evaluate((index) =>
    (window as unknown as { playedChats: { messages: Message[] }[] }).playedChats[index]!.messages, chat);
