// testLogin.js
// Node.js has native global fetch since v18.

async function test() {
  try {
    // 1. Login to get token
    console.log('Sending login request for admin...');
    const loginRes = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    
    const loginResult = await loginRes.json();
    if (!loginResult.success) {
      console.error('Login failed:', loginResult.error.message);
      return;
    }
    
    const token = loginResult.data.token;
    console.log('Login successful! Token acquired.');
    
    // 2. Fetch dashboard metrics using the token
    console.log('Fetching financial metrics from protected API...');
    const metricsRes = await fetch('http://localhost:3000/api/v1/dashboard/metrics', {
      headers: { 
        'Authorization': `Bearer ${token}` 
      }
    });
    
    const metricsResult = await metricsRes.json();
    console.log('Metrics Response:', JSON.stringify(metricsResult, null, 2));

  } catch (err) {
    console.error('Test failed:', err);
  }
}

test();
