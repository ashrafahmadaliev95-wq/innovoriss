const MODEL = 'claude-sonnet-5';

async function callClaude(system, messages, maxTokens) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    const err = new Error('Калиди ANTHROPIC_API_KEY танзим нашудааст. Дар файли .env онро илова кунед (READ ME-ро бинед).');
    err.code = 'NO_API_KEY';
    throw err;
  }
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens || 600,
      system,
      messages,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error((data.error && data.error.message) || 'Хатогии Anthropic API');
    err.code = 'API_ERROR';
    throw err;
  }
  return (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
}

module.exports = { callClaude, MODEL };
