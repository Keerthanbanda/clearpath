// Optional: only offered when this server is connected to a Claude account.
export async function readWithClaude({ url, width, height }) {
  try {
    const response = await fetch('api/read-plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ data: url.split(',')[1], width, height }),
    });
    const body = await response.json();
    if (response.ok) return body.reading;
    throw new Error(body.error);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new Error('Couldn’t reach the server. Check that it’s running and try again.');
    }
    throw error;
  }
}
