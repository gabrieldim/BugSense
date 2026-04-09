# BugSense

BugSense is a VS Code extension that explains errors instantly using a local AI model.

Select code, press `Ctrl + Alt + B`, and get an explanation directly in VS Code (toast + output panel).

**How it works**
- Uses Ollama locally
- Model: llama3
- Sends selected code as context
- Returns a short explanation with fixes

**Setup**
- ollama pull llama3
- ollama run llama3

**Notes**
- No API key
- Fully local
