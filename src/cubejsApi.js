import cubejs from '@cubejs-client/core';

// Development JWT Token for RM 1 signed with the backend's API secret.
// This allows direct frontend -> Cube queries without a complex login system.
const API_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3NzgxMDI3NzIsImV4cCI6MTc4MDY5NDc3Mn0.H8YoSQQwUOhCOFMvP7WLP_lF8EcD68tn8bxwaHwxpu4';

const cubejsFn = typeof cubejs === 'function' ? cubejs : cubejs.default;

export const cubejsApi = cubejsFn(API_TOKEN, {
  apiUrl: 'http://localhost:3001/cubejs-api/v1'
});
