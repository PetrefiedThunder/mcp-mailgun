# mcp-mailgun

Send emails, track delivery events, view stats, and validate addresses via Mailgun.

## Tools

| Tool | Description |
|------|-------------|
| `send_email` | Send an email via Mailgun. |
| `get_events` | Get recent email events (delivered, bounced, etc.). |
| `get_stats` | Get email sending statistics. |
| `validate_email` | Validate an email address (requires Mailgun validation). |
| `list_domains` | List configured Mailgun domains. |

## Configuration

| Variable | Required | Description |
|----------|----------|-------------|
| `MAILGUN_API_KEY` | Yes | Mailgun API key |
| `MAILGUN_DOMAIN` | Yes | Mailgun sending domain |
| `MAILGUN_REGION` | No | Mailgun region (us or eu) |

## Installation

```bash
git clone https://github.com/PetrefiedThunder/mcp-mailgun.git
cd mcp-mailgun
npm install
npm run build
```

## Usage with Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "mailgun": {
      "command": "node",
      "args": ["/path/to/mcp-mailgun/dist/index.js"],
      "env": {
        "MAILGUN_API_KEY": "your-mailgun-api-key",
        "MAILGUN_DOMAIN": "your-mailgun-domain",
        "MAILGUN_REGION": "your-mailgun-region"
      }
    }
  }
}
```

## Usage with npx

```bash
npx mcp-mailgun
```

## License

MIT
