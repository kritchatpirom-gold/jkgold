export async function onRequest(context) {
  const { request, env } = context;

  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    });
  }

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed. Please use POST.', { status: 405 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const message = body.message;

    if (!message) {
      return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400 });
    }

    const LINE_CHANNEL_ACCESS_TOKEN = '4DSzfNDaNdAu4mTAQDcxz5auR6GIzbTaqq/KaxypEd2WZ/yAIisN5DKw4hVnN2B8PgRrm7GVwAEyTG3AV5MMn+/ayGi6fu2Ni9oEvP490UbmDB2vytSm5mUF7otk9UfuzM8JJlCjw52qqXRZa/419wdB04t89/1O/w1cDnyilFU=';
    const LINE_USER_ID = 'U0bb0218c6442890c1e3a1608f23f0b66';

    console.log('Sending LINE Notification:', message);

    const response = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}`
      },
      body: JSON.stringify({
        to: LINE_USER_ID,
        messages: [{ type: 'text', text: message }]
      })
    });

    const result = await response.json();
    console.log('LINE API Response:', result);
    
    return new Response(JSON.stringify(result), {
      status: response.status,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
