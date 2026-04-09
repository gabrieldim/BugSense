import * as vscode from 'vscode';
import * as http from 'http';

const COMMAND_ID = 'bugsense.explainError';
const OLLAMA_HOST = 'localhost';
const OLLAMA_PORT = 11434;
const OLLAMA_PATH = '/api/generate';
const OLLAMA_MODEL = 'llama3';
const FULL_EXPLANATION_ACTION = 'See Full Explanation';
const MAX_PREVIEW_LENGTH = 140;

export function activate(context: vscode.ExtensionContext): void {
    const disposable = vscode.commands.registerCommand(COMMAND_ID, async () => {
        try {
            const selectedText = getSelectedText();

            if (!selectedText) {
                void vscode.window.showErrorMessage('Please select an error in the editor first.');
                return;
            }

            const explanation = await explainWithOllama(selectedText);
            await showExplanation(explanation);
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : 'Unknown error.';
            void vscode.window.showErrorMessage(`BugSense failed: ${message}`);
        }
    });

    context.subscriptions.push(disposable);
}

function getSelectedText(): string {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.selection.isEmpty) {
        return '';
    }

    return editor.document.getText(editor.selection).trim();
}

async function showExplanation(explanation: string): Promise<void> {
    const preview =
        explanation.length <= MAX_PREVIEW_LENGTH
            ? explanation
            : `${explanation.slice(0, MAX_PREVIEW_LENGTH - 3)}...`;

    const result = await vscode.window.showInformationMessage(
        `BugSense: ${preview}`,
        FULL_EXPLANATION_ACTION
    );

    if (result !== FULL_EXPLANATION_ACTION) {
        return;
    }

    const document = await vscode.workspace.openTextDocument({
        content: explanation,
        language: 'markdown'
    });

    await vscode.window.showTextDocument(document, {
        preview: true,
        viewColumn: vscode.ViewColumn.Beside
    });
}

function explainWithOllama(errorText: string): Promise<string> {
    const requestBody = JSON.stringify({
        model: OLLAMA_MODEL,
        prompt: [
            'You are a senior software engineer.',
            'Explain the selected error clearly and briefly.',
            'Return plain English in this exact structure:',
            '',
            'What happened:',
            'Most likely cause:',
            'How to fix it:',
            '',
            'Keep it short, practical and concise.',
            '',
            'Error:',
            errorText
        ].join('\n'),
        stream: false
    });

    return new Promise<string>((resolve, reject) => {
        const request = http.request(
            {
                hostname: OLLAMA_HOST,
                port: OLLAMA_PORT,
                path: OLLAMA_PATH,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(requestBody)
                }
            },
            (response) => {
                let responseData = '';
                response.setEncoding('utf8');

                response.on('data', (chunk: string) => {
                    responseData += chunk;
                });

                response.on('end', () => {
                    try {
                        if (!response.statusCode || response.statusCode < 200 || response.statusCode >= 300) {
                            reject(new Error(`Ollama returned HTTP ${response.statusCode ?? 'unknown'}.`));
                            return;
                        }

                        const parsed = JSON.parse(responseData) as { response?: string };
                        const explanation = parsed.response?.trim();

                        if (!explanation) {
                            reject(new Error('Ollama returned an empty response.'));
                            return;
                        }

                        resolve(explanation);
                    } catch {
                        reject(new Error('Invalid response from Ollama.'));
                    }
                });
            }
        );

        request.on('error', () => {
            reject(new Error('Cannot connect to Ollama. Make sure Ollama is running.'));
        });

        request.write(requestBody);
        request.end();
    });
}