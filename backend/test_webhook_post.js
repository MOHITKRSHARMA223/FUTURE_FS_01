(async () => {
  const fetch = global.fetch || (await import('node-fetch')).default;
  const payload = {
    fromName: 'Test Sender',
    fromEmail: 'test@example.com',
    subject: 'Hello from test',
    body: 'This is a test webhook message',
    receivedAt: new Date().toISOString(),
    phone: '+1-555-0100',
    company: 'TestCo',
  };

  try {
    const res = await fetch('http://127.0.0.1:5000/api/inbox/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    console.log('Status:', res.status);
    console.log(text);
  } catch (err) {
    console.error('Error posting webhook:', err.message || err);
  }
})();
