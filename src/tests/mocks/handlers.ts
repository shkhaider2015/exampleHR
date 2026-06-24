import { http, HttpResponse } from 'msw';

export const handlers = [
  http.get('*/api/hcm/balances', () => {
    return HttpResponse.json({
      balances: [],
      syncTimestamp: new Date().toISOString()
    });
  }),
];
